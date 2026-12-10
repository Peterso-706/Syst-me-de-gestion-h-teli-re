"""Tests de disponibilité, réservations, concurrence et transitions d'état (TA-002, EF-RES-003 à 011)."""

from datetime import date, datetime, timedelta, timezone
from decimal import Decimal

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.base_donnees.modeles.reservations import Reservation
from app.domaines.reservations.service import expirer_reservations_echues
from tests.conftest import connecter


def _preparer_chambre_et_client(
    client: TestClient,
    etab_id,
    headers: dict,
    *,
    tarif_heure: str | None = None,
) -> tuple[str, str]:
    r_cat = client.post(
        f"/api/v1/admin/etablissements/{etab_id}/hebergement/categories",
        json={
            "nom": "Deluxe",
            "capacite_max": 2,
            "tarif_base_htg": "5000.00",
            "tarif_base_heure_htg": tarif_heure,
        },
        headers=headers,
    )
    assert r_cat.status_code == 201
    id_cat = r_cat.json()["id"]

    r_ch = client.post(
        f"/api/v1/admin/etablissements/{etab_id}/hebergement/chambres",
        json={"id_categorie": id_cat},
        headers=headers,
    )
    assert r_ch.status_code == 201
    id_ch = r_ch.json()["id"]

    r_cl = client.post(
        f"/api/v1/admin/etablissements/{etab_id}/clients",
        json={"nom": "Jean", "prenom": "Luc", "email": "jean.luc@test.ht", "telephone": "+50934000001"},
        headers=headers,
    )
    assert r_cl.status_code == 201
    id_cl = r_cl.json()["client"]["id"]
    return id_ch, id_cl


def test_sejours_horaires_factures_par_heure_et_verifient_les_chevauchements(
    client: TestClient, donnees_base: dict
) -> None:
    headers = connecter(client, "dir.a@test.ht")
    etab_id = donnees_base["etab_a"].id
    id_ch, id_cl = _preparer_chambre_et_client(
        client, etab_id, headers, tarif_heure="1250.00"
    )
    route = f"/api/v1/admin/etablissements/{etab_id}/reservations"

    def reserver(debut: str, fin: str):
        return client.post(
            route,
            json={
                "id_client": id_cl,
                "ids_chambres": [id_ch],
                "date_arrivee": "2026-12-10",
                "date_depart": "2026-12-10",
                "mode_sejour": "HEURE",
                "date_heure_arrivee": debut,
                "date_heure_depart": fin,
                "statut_initial": "CONFIRMEE",
            },
            headers=headers,
        )

    premier = reserver(
        "2026-12-10T10:00:00-05:00",
        "2026-12-10T13:30:00-05:00",
    )
    assert premier.status_code == 201
    assert Decimal(premier.json()["montant_total_htg"]) == Decimal("5000.00")
    assert premier.json()["mode_sejour"] == "HEURE"
    assert premier.json()["chambres_reservees"][0]["nb_heures"] == 4

    non_chevauche = reserver(
        "2026-12-10T14:00:00-05:00",
        "2026-12-10T16:00:00-05:00",
    )
    assert non_chevauche.status_code == 201

    chevauche = reserver(
        "2026-12-10T12:00:00-05:00",
        "2026-12-10T15:00:00-05:00",
    )
    assert chevauche.status_code == 409
    assert chevauche.json()["code"] == "CONFLIT_DISPONIBILITE"


def test_capacite_chambre_limite_nombre_de_voyageurs(
    client: TestClient, donnees_base: dict
) -> None:
    headers = connecter(client, "dir.a@test.ht")
    etab_id = donnees_base["etab_a"].id
    id_ch, id_cl = _preparer_chambre_et_client(client, etab_id, headers)
    response = client.post(
        f"/api/v1/admin/etablissements/{etab_id}/reservations",
        json={
            "id_client": id_cl,
            "ids_chambres": [id_ch],
            "date_arrivee": "2026-12-10",
            "date_depart": "2026-12-11",
            "nb_adultes": 3,
            "statut_initial": "CONFIRMEE",
        },
        headers=headers,
    )
    assert response.status_code == 422
    assert "capacité" in response.json()["message"].lower()


def test_checkin_exige_identite_verifiee_pour_chaque_voyageur(
    client: TestClient, donnees_base: dict
) -> None:
    headers = connecter(client, "dir.a@test.ht")
    etab_id = donnees_base["etab_a"].id
    id_ch, id_cl = _preparer_chambre_et_client(client, etab_id, headers)
    reservation = client.post(
        f"/api/v1/admin/etablissements/{etab_id}/reservations",
        json={
            "id_client": id_cl,
            "ids_chambres": [id_ch],
            "date_arrivee": "2026-12-10",
            "date_depart": "2026-12-11",
            "nb_adultes": 2,
            "statut_initial": "CONFIRMEE",
            "occupants": [
                {"nom": "Jean", "prenom": "Luc", "est_principal": True},
                {"nom": "Pierre", "prenom": "Marie", "est_principal": False},
            ],
        },
        headers=headers,
    )
    assert reservation.status_code == 201
    reservation_id = reservation.json()["id"]
    occupants_route = (
        f"/api/v1/admin/etablissements/{etab_id}/reservations/"
        f"{reservation_id}/occupants"
    )
    occupants = client.get(occupants_route, headers=headers).json()
    reception_route = f"/api/v1/admin/etablissements/{etab_id}/reception/arrivees"
    checkin = client.post(
        reception_route,
        json={"id_reservation": reservation_id},
        headers=headers,
    )
    assert checkin.status_code == 422

    for index, occupant in enumerate(occupants, start=1):
        verified = client.patch(
            f"{occupants_route}/{occupant['id']}",
            json={
                "type_piece": "PASSEPORT",
                "numero_piece": f"HT-2026-{index}",
                "identite_verifiee": True,
            },
            headers=headers,
        )
        assert verified.status_code == 200

    checkin = client.post(
        reception_route,
        json={"id_reservation": reservation_id},
        headers=headers,
    )
    assert checkin.status_code == 201


def test_ta002_double_reservation_refusee_et_convention_semi_ouverte(
    client: TestClient, donnees_base: dict
) -> None:
    """TA-002 & RG-006/007 : Deux réservations qui se chevauchent sont refusées ; départ == arrivée autorisé."""
    headers = connecter(client, "dir.a@test.ht")
    etab_a = donnees_base["etab_a"]
    id_ch, id_cl = _preparer_chambre_et_client(client, etab_a.id, headers)

    # 1ère réservation confirmée : [10, 12) -> 2 nuits * 5000 = 10 000 HTG
    r1 = client.post(
        f"/api/v1/admin/etablissements/{etab_a.id}/reservations",
        json={
            "id_client": id_cl,
            "ids_chambres": [id_ch],
            "date_arrivee": "2026-12-10",
            "date_depart": "2026-12-12",
            "statut_initial": "CONFIRMEE",
        },
        headers=headers,
    )
    assert r1.status_code == 201
    assert Decimal(r1.json()["montant_total_htg"]) == Decimal("10000.00")

    # Chevauchement [11, 13) -> doit être refusé (409 CONFLIT_DISPONIBILITE)
    r_conflit = client.post(
        f"/api/v1/admin/etablissements/{etab_a.id}/reservations",
        json={
            "id_client": id_cl,
            "ids_chambres": [id_ch],
            "date_arrivee": "2026-12-11",
            "date_depart": "2026-12-13",
            "statut_initial": "CONFIRMEE",
        },
        headers=headers,
    )
    assert r_conflit.status_code == 409
    assert r_conflit.json()["code"] == "CONFLIT_DISPONIBILITE"

    # Convention [arrivee, depart) : [12, 14) autorisée le même jour que le départ
    r_ok = client.post(
        f"/api/v1/admin/etablissements/{etab_a.id}/reservations",
        json={
            "id_client": id_cl,
            "ids_chambres": [id_ch],
            "date_arrivee": "2026-12-12",
            "date_depart": "2026-12-14",
            "statut_initial": "CONFIRMEE",
        },
        headers=headers,
    )
    assert r_ok.status_code == 201


def test_expiration_reservation_provisoire_libere_chambre(
    client: TestClient, db: Session, donnees_base: dict
) -> None:
    """EF-RES-010, RG-012 : Une réservation provisoire expirée libère la disponibilité."""
    headers = connecter(client, "dir.a@test.ht")
    etab_a = donnees_base["etab_a"]
    id_ch, id_cl = _preparer_chambre_et_client(client, etab_a.id, headers)

    r_prov = client.post(
        f"/api/v1/admin/etablissements/{etab_a.id}/reservations",
        json={
            "id_client": id_cl,
            "ids_chambres": [id_ch],
            "date_arrivee": "2026-12-20",
            "date_depart": "2026-12-22",
            "statut_initial": "EN_ATTENTE",
        },
        headers=headers,
    )
    assert r_prov.status_code == 201
    res_id = r_prov.json()["id"]

    # Forcer l'expiration dans le passé
    res = db.get(Reservation, res_id)
    res.expire_le = datetime.now(timezone.utc) - timedelta(minutes=5)
    db.commit()

    nb = expirer_reservations_echues(db)
    assert nb == 1

    # La chambre est de nouveau disponible
    r_dispo = client.get(
        f"/api/v1/admin/etablissements/{etab_a.id}/hebergement/disponibilites?date_arrivee=2026-12-20&date_depart=2026-12-22",
        headers=headers,
    )
    assert r_dispo.status_code == 200
    assert len(r_dispo.json()) == 1
