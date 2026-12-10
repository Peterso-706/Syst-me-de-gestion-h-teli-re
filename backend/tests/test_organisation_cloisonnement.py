"""Tests d'organisation et de cloisonnement multi-établissements (TA-001, EF-ORG-001 à 006)."""

from fastapi.testclient import TestClient

from tests.conftest import connecter


def test_ta001_cloisonnement_inter_etablissements(client: TestClient, donnees_base: dict) -> None:
    """TA-001 : Un utilisateur affecté à l'hôtel A ne peut pas accéder à l'hôtel B."""
    headers_a = connecter(client, "dir.a@test.ht")
    etab_a = donnees_base["etab_a"]
    etab_b = donnees_base["etab_b"]

    # Accès autorisé à l'hôtel A
    r_ok = client.get(f"/api/v1/admin/etablissements/{etab_a.id}/hebergement/chambres", headers=headers_a)
    assert r_ok.status_code == 200

    # Accès refusé à l'hôtel B (sans fuite d'information)
    r_refus = client.get(f"/api/v1/admin/etablissements/{etab_b.id}/hebergement/chambres", headers=headers_a)
    assert r_refus.status_code == 403
    assert r_refus.json()["code"] == "PERMISSION_REFUSEE"

    # Le propriétaire central accède bien aux deux
    headers_prop = connecter(client, "proprio@test.ht")
    assert client.get(f"/api/v1/admin/etablissements/{etab_b.id}/hebergement/chambres", headers=headers_prop).status_code == 200

    # L'événement de refus est journalisé dans l'audit
    r_audit = client.get("/api/v1/admin/audit?action=ACCES_INTER_HOTEL_REFUSE", headers=headers_prop)
    assert r_audit.status_code == 200
    assert r_audit.json()["total"] >= 1


def test_parametres_et_desactivation_etablissement(client: TestClient, donnees_base: dict) -> None:
    """EF-ORG-004, EF-ORG-005 : Paramètres isolés par hôtel et désactivation conservant l'historique."""
    headers_prop = connecter(client, "proprio@test.ht")
    etab_a = donnees_base["etab_a"]
    etab_b = donnees_base["etab_b"]

    r_param = client.put(
        f"/api/v1/admin/etablissements/{etab_a.id}/parametres",
        json={"cle": "delai_annulation_heures", "valeur": "48", "type_valeur": "ENTIER"},
        headers=headers_prop,
    )
    assert r_param.status_code == 200

    # Hôtel B n'est pas affecté
    r_params_b = client.get(f"/api/v1/admin/etablissements/{etab_b.id}/parametres", headers=headers_prop)
    assert r_params_b.status_code == 200
    assert r_params_b.json() == []

    # Désactivation de l'hôtel B
    r_desact = client.post(f"/api/v1/admin/etablissements/{etab_b.id}/statut/INACTIF", headers=headers_prop)
    assert r_desact.status_code == 200
    assert r_desact.json()["statut"] == "INACTIF"
