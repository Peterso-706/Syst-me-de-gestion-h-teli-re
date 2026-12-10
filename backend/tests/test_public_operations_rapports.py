"""Tests API publique (TA-006, CU-02), opérations (stocks, entretien, resto) et rapports consolidés (CU-06)."""

from decimal import Decimal

from fastapi.testclient import TestClient

from tests.conftest import connecter
from tests.test_reservations_concurrence import _preparer_chambre_et_client


def test_ta006_et_parcours_public_complet(client: TestClient, donnees_base: dict) -> None:
    """CU-02 & TA-006 : Catalogue public, disponibilité, réservation publique, suivi et refus sur hôtel désactivé."""
    headers_prop = connecter(client, "proprio@test.ht")
    etab_a = donnees_base["etab_a"]
    etab_b = donnees_base["etab_b"]
    id_ch, _ = _preparer_chambre_et_client(client, etab_a.id, headers_prop)

    # Liste publique
    r_pub = client.get("/api/v1/public/etablissements")
    assert r_pub.status_code == 200
    assert len(r_pub.json()) == 1

    # Disponibilités publiques
    r_dispo = client.get(
        f"/api/v1/public/disponibilites?id_etablissement={etab_a.id}&date_arrivee=2026-12-15&date_depart=2026-12-17&nb_occupants=2"
    )
    assert r_dispo.status_code == 200
    assert len(r_dispo.json()) == 1

    # Réservation publique
    r_res = client.post(
        "/api/v1/public/reservations",
        json={
            "id_etablissement": str(etab_a.id),
            "ids_chambres": [id_ch],
            "date_arrivee": "2026-12-15",
            "date_depart": "2026-12-17",
            "nb_adultes": 2,
            "nom": "Moïse",
            "prenom": "Jean",
            "email": "jean.moise@client.ht",
            "telephone": "+50937000001",
            "conditions_acceptees": True,
        },
    )
    assert r_res.status_code == 201
    ref = r_res.json()["reference"]
    assert r_res.json()["statut"] == "EN_ATTENTE"

    # Suivi sécurisé
    assert client.get(f"/api/v1/public/reservations/{ref}?email=jean.moise@client.ht").status_code == 200
    assert client.get(f"/api/v1/public/reservations/{ref}?email=intrus@client.ht").status_code == 404

    # TA-006 : Hôtel B désactivé -> réservation publique refusée
    client.post(f"/api/v1/admin/etablissements/{etab_b.id}/statut/INACTIF", headers=headers_prop)
    r_refus = client.post(
        "/api/v1/public/reservations",
        json={
            "id_etablissement": str(etab_b.id),
            "ids_chambres": [id_ch],
            "date_arrivee": "2026-12-15",
            "date_depart": "2026-12-17",
            "nb_adultes": 1,
            "nom": "Test",
            "prenom": "Test",
            "email": "test@client.ht",
            "telephone": "+50937000002",
            "conditions_acceptees": True,
        },
    )
    assert r_refus.status_code == 422


def test_stocks_alertes_et_rapport_consolide(client: TestClient, donnees_base: dict) -> None:
    """EF-OPS-002, 003, 007 & CU-06 : Mouvements de stock, alertes et rapport consolidé multi-hôtels."""
    headers_prop = connecter(client, "proprio@test.ht")
    headers_dir = connecter(client, "dir.a@test.ht")
    etab_a = donnees_base["etab_a"]

    # Article de stock et sortie sous seuil
    r_art = client.post(
        f"/api/v1/admin/etablissements/{etab_a.id}/operations/stocks/articles",
        json={
            "nom": "Savon d'accueil",
            "categorie": "Hygiène",
            "unite": "unité",
            "quantite_actuelle": "15.00",
            "seuil_alerte": "10.00",
            "cout_unitaire_htg": "50.00",
        },
        headers=headers_dir,
    )
    assert r_art.status_code == 201
    id_art = r_art.json()["id"]

    r_sortie = client.post(
        f"/api/v1/admin/etablissements/{etab_a.id}/operations/stocks/articles/{id_art}/mouvements",
        json={"type_mouvement": "SORTIE", "quantite": "8.00", "motif": "Dotation étages"},
        headers=headers_dir,
    )
    assert r_sortie.status_code == 200
    assert Decimal(r_sortie.json()["quantite_actuelle"]) == Decimal("7.00")

    r_alertes = client.get(
        f"/api/v1/admin/etablissements/{etab_a.id}/operations/stocks/alertes",
        headers=headers_dir,
    )
    assert r_alertes.status_code == 200
    assert len(r_alertes.json()) == 1

    # CU-06 : Rapport consolidé réservé aux profils centraux
    assert client.get("/api/v1/admin/rapports/consolide", headers=headers_dir).status_code == 403
    r_cons = client.get("/api/v1/admin/rapports/consolide", headers=headers_prop)
    assert r_cons.status_code == 200
    assert len(r_cons.json()["etablissements_inclus"]) == 2
    assert r_cons.json()["devise"] == "HTG"
