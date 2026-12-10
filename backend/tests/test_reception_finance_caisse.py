"""Tests de réception, facturation, paiements, idempotence et caisses (TA-003, TA-004, TA-005, CU-03 à CU-05)."""

from decimal import Decimal

from fastapi.testclient import TestClient

from tests.conftest import connecter
from tests.test_reservations_concurrence import _preparer_chambre_et_client


def test_ta003_ta004_ta005_cycle_reception_finance_caisse(
    client: TestClient, donnees_base: dict
) -> None:
    """Couvre CU-03, CU-04, CU-05, TA-003, TA-004 et TA-005."""
    headers_dir = connecter(client, "dir.a@test.ht")
    headers_recep = connecter(client, "recep.a@test.ht")
    headers_caisse = connecter(client, "caissier.a@test.ht")
    etab_a = donnees_base["etab_a"]

    id_ch, id_cl = _preparer_chambre_et_client(client, etab_a.id, headers_dir)

    # Créer et confirmer réservation
    r_res = client.post(
        f"/api/v1/admin/etablissements/{etab_a.id}/reservations",
        json={
            "id_client": id_cl,
            "ids_chambres": [id_ch],
            "date_arrivee": "2026-12-10",
            "date_depart": "2026-12-12",
            "statut_initial": "CONFIRMEE",
        },
        headers=headers_recep,
    )
    assert r_res.status_code == 201
    id_res = r_res.json()["id"]

    # Chaque voyageur doit être enregistré et sa pièce vérifiée avant l'arrivée.
    r_occupants = client.get(
        f"/api/v1/admin/etablissements/{etab_a.id}/reservations/{id_res}/occupants",
        headers=headers_dir,
    )
    assert r_occupants.status_code == 200
    for occupant in r_occupants.json():
        r_verification = client.patch(
            f"/api/v1/admin/etablissements/{etab_a.id}/reservations/{id_res}/occupants/{occupant['id']}",
            json={
                "type_piece": "PASSEPORT",
                "numero_piece": f"PASS-{occupant['id']}",
                "identite_verifiee": True,
            },
            headers=headers_dir,
        )
        assert r_verification.status_code == 200

    # CU-03 : Enregistrer arrivée
    r_arr = client.post(
        f"/api/v1/admin/etablissements/{etab_a.id}/reception/arrivees",
        json={"id_reservation": id_res},
        headers=headers_recep,
    )
    assert r_arr.status_code == 201
    id_sejour = r_arr.json()["id"]

    # Créer et ouvrir une caisse
    r_caisse = client.post(
        f"/api/v1/admin/etablissements/{etab_a.id}/finances/caisses",
        json={"nom": "Caisse Réception"},
        headers=headers_caisse,
    )
    assert r_caisse.status_code == 201
    id_caisse = r_caisse.json()["id"]

    r_ouv = client.post(
        f"/api/v1/admin/etablissements/{etab_a.id}/finances/caisses/{id_caisse}/ouvrir",
        json={"solde_ouverture_htg": "1000.00"},
        headers=headers_caisse,
    )
    assert r_ouv.status_code == 200

    # TA-003 : Facture de 10 000 HTG
    r_fac = client.post(
        f"/api/v1/admin/etablissements/{etab_a.id}/factures",
        json={
            "id_client": id_cl,
            "id_reservation": id_res,
            "id_sejour": id_sejour,
            "lignes": [{"description": "Séjour 2 nuits", "quantite": "2.00", "prix_unitaire_htg": "5000.00"}],
        },
        headers=headers_caisse,
    )
    assert r_fac.status_code == 201
    id_facture = r_fac.json()["id"]
    assert Decimal(r_fac.json()["montant_total_htg"]) == Decimal("10000.00")

    # Paiement EN_ATTENTE ne doit pas réduire le solde (RG-013)
    r_attente = client.post(
        f"/api/v1/admin/etablissements/{etab_a.id}/paiements",
        json={
            "id_facture": id_facture,
            "moyen": "CARTE",
            "montant_htg": "2000.00",
            "statut": "EN_ATTENTE",
        },
        headers=headers_caisse,
    )
    assert r_attente.status_code == 201
    r_det0 = client.get(f"/api/v1/admin/etablissements/{etab_a.id}/factures/{id_facture}", headers=headers_caisse)
    assert Decimal(r_det0.json()["solde_restant_htg"]) == Decimal("10000.00")

    # TA-003 & TA-004 : Paiement confirmé de 4 000 HTG avec clé d'idempotence
    headers_idem = {**headers_caisse, "Idempotency-Key": "PAY-KEY-001"}
    r_pay1 = client.post(
        f"/api/v1/admin/etablissements/{etab_a.id}/paiements",
        json={
            "id_facture": id_facture,
            "id_caisse": id_caisse,
            "moyen": "ESPECES",
            "montant_htg": "4000.00",
            "statut": "CONFIRME",
        },
        headers=headers_idem,
    )
    assert r_pay1.status_code == 201
    id_paiement = r_pay1.json()["id"]

    # Répétition avec la même clé idempotente -> pas de second encaissement
    r_pay2 = client.post(
        f"/api/v1/admin/etablissements/{etab_a.id}/paiements",
        json={
            "id_facture": id_facture,
            "id_caisse": id_caisse,
            "moyen": "ESPECES",
            "montant_htg": "4000.00",
            "statut": "CONFIRME",
        },
        headers=headers_idem,
    )
    assert r_pay2.status_code == 200
    assert r_pay2.json()["id"] == id_paiement

    # Vérifier solde = 6 000 HTG (TA-003)
    r_det1 = client.get(f"/api/v1/admin/etablissements/{etab_a.id}/factures/{id_facture}", headers=headers_caisse)
    assert Decimal(r_det1.json()["solde_restant_htg"]) == Decimal("6000.00")

    # Reçu disponible
    r_recu = client.get(
        f"/api/v1/admin/etablissements/{etab_a.id}/paiements/{id_paiement}/recu",
        headers=headers_caisse,
    )
    assert r_recu.status_code == 200
    assert r_recu.json()["devise"] == "HTG"

    # TA-005 : Clôture de caisse avec écart (solde théorique = 1000 + 4000 = 5000, compté = 4900 -> écart -100)
    r_clot_sans_motif = client.post(
        f"/api/v1/admin/etablissements/{etab_a.id}/finances/caisses/{id_caisse}/cloturer",
        json={"montant_compte_htg": "4900.00"},
        headers=headers_caisse,
    )
    assert r_clot_sans_motif.status_code == 422

    r_clot_ok = client.post(
        f"/api/v1/admin/etablissements/{etab_a.id}/finances/caisses/{id_caisse}/cloturer",
        json={"montant_compte_htg": "4900.00", "commentaire_ecart": "Billet manquant"},
        headers=headers_caisse,
    )
    assert r_clot_ok.status_code == 200
    assert Decimal(r_clot_ok.json()["solde_theorique_htg"]) == Decimal("5000.00")
    assert Decimal(r_clot_ok.json()["ecart_htg"]) == Decimal("-100.00")

    # Départ autorisé avec solde ouvert ou après solde
    r_dep = client.post(
        f"/api/v1/admin/etablissements/{etab_a.id}/reception/sejours/{id_sejour}/depart",
        json={"autoriser_solde_ouvert": True},
        headers=headers_recep,
    )
    assert r_dep.status_code == 200
    assert r_dep.json()["id_tache_entretien"] is not None
