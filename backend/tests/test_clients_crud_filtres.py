"""Tests de cycle de vie des clients et des filtres de recherche."""

from fastapi.testclient import TestClient

from tests.conftest import connecter


def test_cycle_client_creation_recherche_modification_et_suppression_protegee(
    client: TestClient, donnees_base: dict
) -> None:
    headers = connecter(client, "proprio@test.ht")
    etablissement = donnees_base["etab_a"]
    chemin = f"/api/v1/admin/etablissements/{etablissement.id}/clients"

    creation = client.post(
        chemin,
        json={
            "nom": "Dorsainvil",
            "prenom": "Alexandre",
            "email": "alexandre.dorsainvil@test.ht",
            "telephone": "+50937000042",
            "nationalite": "Haïtienne",
            "adresse": "Rue de test 42",
        },
        headers=headers,
    )
    assert creation.status_code == 201
    resultat_creation = creation.json()
    id_client = resultat_creation["client"]["id"]
    assert resultat_creation["client"]["email"] == "alexandre.dorsainvil@test.ht"
    assert resultat_creation["doublons_potentiels"] == []

    recherche_initiale = client.get(
        chemin,
        params={"recherche": "alexandre.dorsainvil@test.ht"},
        headers=headers,
    )
    assert recherche_initiale.status_code == 200
    assert recherche_initiale.json()["total"] == 1
    assert recherche_initiale.json()["elements"][0]["id"] == id_client

    modification = client.patch(
        f"{chemin}/{id_client}",
        json={"nom": "Jean-Baptiste", "adresse": "Nouvelle adresse"},
        headers=headers,
    )
    assert modification.status_code == 200
    assert modification.json()["nom"] == "Jean-Baptiste"
    assert modification.json()["adresse"] == "Nouvelle adresse"

    recherche_apres_modification = client.get(
        chemin,
        params={"recherche": "Jean-Baptiste"},
        headers=headers,
    )
    assert recherche_apres_modification.status_code == 200
    assert recherche_apres_modification.json()["total"] == 1
    assert recherche_apres_modification.json()["elements"][0]["id"] == id_client

    detail = client.get(f"{chemin}/{id_client}", headers=headers)
    assert detail.status_code == 200
    assert detail.json()["prenom"] == "Alexandre"

    suppression = client.delete(f"{chemin}/{id_client}", headers=headers)
    assert suppression.status_code == 405
    assert client.get(f"{chemin}/{id_client}", headers=headers).status_code == 200
