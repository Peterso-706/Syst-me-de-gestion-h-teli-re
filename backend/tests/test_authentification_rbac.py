"""Tests d'authentification, sessions, MFA, récupération et RBAC (EF-AUT-001 à 007)."""

import pyotp
from fastapi.testclient import TestClient

from tests.conftest import connecter


def test_connexion_renouvellement_deconnexion_et_revocation(client: TestClient, donnees_base: dict) -> None:
    """EF-AUT-002, EF-AUT-007 : Connexion, renouvellement et révocation de session."""
    r = client.post(
        "/api/v1/auth/connexion",
        json={"email": "recep.a@test.ht", "mot_de_passe": "MotDePasseRobuste123!"},
    )
    assert r.status_code == 200
    jeton_acces = r.json()["jeton_acces"]
    jeton_renouv = r.json()["jeton_renouvellement"]
    headers = {"Authorization": f"Bearer {jeton_acces}"}

    assert client.get("/api/v1/auth/moi", headers=headers).status_code == 200

    # Renouvellement
    r_renouv = client.post("/api/v1/auth/renouvellement", json={"jeton_renouvellement": jeton_renouv})
    assert r_renouv.status_code == 200
    nouveau_acces = r_renouv.json()["jeton_acces"]

    # Déconnexion révoque la session immédiatement
    r_deco = client.post("/api/v1/auth/deconnexion", headers={"Authorization": f"Bearer {nouveau_acces}"})
    assert r_deco.status_code == 200
    assert client.get("/api/v1/auth/moi", headers={"Authorization": f"Bearer {nouveau_acces}"}).status_code == 401


def test_desactivation_utilisateur_revoque_sessions(client: TestClient, donnees_base: dict) -> None:
    """EF-AUT-001, EF-AUT-007 : La désactivation d'un utilisateur révoque ses sessions actives."""
    headers_recep = connecter(client, "recep.a@test.ht")
    headers_prop = connecter(client, "proprio@test.ht")
    recep = donnees_base["recep_a"]

    r = client.patch(
        f"/api/v1/admin/utilisateurs/{recep.id}/statut",
        json={"statut": "DESACTIVE", "motif": "Fin de contrat"},
        headers=headers_prop,
    )
    assert r.status_code == 200
    assert client.get("/api/v1/auth/moi", headers=headers_recep).status_code == 401


def test_cinq_connexions_echouees_bloquent_utilisateur(client: TestClient, donnees_base: dict) -> None:
    """Un compte ordinaire est verrouillé dès sa cinquième tentative échouée."""
    for _ in range(5):
        response = client.post(
            "/api/v1/auth/connexion",
            json={"email": "recep.a@test.ht", "mot_de_passe": "mauvais-mot-de-passe"},
        )
        assert response.status_code == 401

    response = client.post(
        "/api/v1/auth/connexion",
        json={"email": "recep.a@test.ht", "mot_de_passe": "MotDePasseRobuste123!"},
    )
    assert response.status_code == 401
    assert "verrouillé" in response.json()["message"]


def test_super_admin_n_est_jamais_verrouille(client: TestClient, donnees_base: dict) -> None:
    """Les échecs de connexion ne verrouillent pas le compte super-administrateur."""
    super_admin = donnees_base["proprio"]
    super_admin.est_super_admin = True
    for _ in range(5):
        response = client.post(
            "/api/v1/auth/connexion",
            json={"email": super_admin.email, "mot_de_passe": "mauvais-mot-de-passe"},
        )
        assert response.status_code == 401

    assert super_admin.bloque_jusqu_a is None
    response = client.post(
        "/api/v1/auth/connexion",
        json={"email": super_admin.email, "mot_de_passe": "MotDePasseRobuste123!"},
    )
    assert response.status_code == 200


def test_utilisateur_ne_peut_pas_desactiver_son_propre_compte(
    client: TestClient, donnees_base: dict
) -> None:
    proprietaire = donnees_base["proprio"]
    headers = connecter(client, proprietaire.email)
    response = client.patch(
        f"/api/v1/admin/utilisateurs/{proprietaire.id}/statut",
        json={"statut": "DESACTIVE"},
        headers=headers,
    )
    assert response.status_code == 403
    assert proprietaire.statut == "ACTIF"


def test_profil_expose_permissions_effectives(client: TestClient, donnees_base: dict) -> None:
    headers = connecter(client, "recep.a@test.ht")
    response = client.get("/api/v1/auth/moi", headers=headers)
    assert response.status_code == 200
    profil = response.json()
    id_etablissement = str(donnees_base["etab_a"].id)
    assert "reservation.gerer" in profil["permissions_par_etablissement"][id_etablissement]
    assert "chambre.gerer" not in profil["permissions_par_etablissement"][id_etablissement]


def test_mfa_totp(client: TestClient, donnees_base: dict) -> None:
    """EF-AUT-006 : Activation MFA TOTP et connexion avec code."""
    headers = connecter(client, "proprio@test.ht")
    r_prep = client.post("/api/v1/auth/mfa/preparer", headers=headers)
    assert r_prep.status_code == 200
    secret = r_prep.json()["secret"]

    code = pyotp.TOTP(secret).now()
    r_act = client.post("/api/v1/auth/mfa/activer", json={"code": code}, headers=headers)
    assert r_act.status_code == 200

    # Sans code MFA -> refusé
    r_sans = client.post(
        "/api/v1/auth/connexion",
        json={"email": "proprio@test.ht", "mot_de_passe": "MotDePasseRobuste123!"},
    )
    assert r_sans.status_code == 401

    # Avec code MFA -> accepté
    r_avec = client.post(
        "/api/v1/auth/connexion",
        json={
            "email": "proprio@test.ht",
            "mot_de_passe": "MotDePasseRobuste123!",
            "code_mfa": pyotp.TOTP(secret).now(),
        },
    )
    assert r_avec.status_code == 200


def test_rbac_receptionniste_ne_peut_pas_creer_chambre(client: TestClient, donnees_base: dict) -> None:
    """EF-AUT-004 : Le réceptionniste ne peut pas gérer les chambres (403)."""
    headers_recep = connecter(client, "recep.a@test.ht")
    etab_a = donnees_base["etab_a"]
    r = client.post(
        f"/api/v1/admin/etablissements/{etab_a.id}/hebergement/categories",
        json={"nom": "Standard", "tarif_base_htg": "5000.00"},
        headers=headers_recep,
    )
    assert r.status_code == 403


def test_caissier_lit_reservations_sans_acces_aux_chambres(
    client: TestClient, donnees_base: dict
) -> None:
    """La lecture des réservations ne doit pas accorder la lecture des chambres."""
    headers = connecter(client, "caissier.a@test.ht")
    etab_a = donnees_base["etab_a"]

    reservations = client.get(
        f"/api/v1/admin/etablissements/{etab_a.id}/reservations",
        headers=headers,
    )
    chambres = client.get(
        f"/api/v1/admin/etablissements/{etab_a.id}/hebergement/chambres",
        headers=headers,
    )

    assert reservations.status_code == 200
    assert chambres.status_code == 403


def test_receptionniste_ne_peut_modifier_que_etat_operationnel_chambre(
    client: TestClient, donnees_base: dict
) -> None:
    """La permission opérationnelle ne permet pas de modifier le statut commercial."""
    etab_a = donnees_base["etab_a"]
    headers_directeur = connecter(client, "dir.a@test.ht")
    headers_receptionniste = connecter(client, "recep.a@test.ht")
    categorie = client.post(
        f"/api/v1/admin/etablissements/{etab_a.id}/hebergement/categories",
        json={"nom": "Standard", "tarif_base_htg": "5000.00"},
        headers=headers_directeur,
    )
    assert categorie.status_code == 201
    chambre = client.post(
        f"/api/v1/admin/etablissements/{etab_a.id}/hebergement/chambres",
        json={"id_categorie": categorie.json()["id"]},
        headers=headers_directeur,
    )
    assert chambre.status_code == 201
    url_statut = (
        f"/api/v1/admin/etablissements/{etab_a.id}/hebergement/chambres/"
        f"{chambre.json()['id']}/statut"
    )

    refus = client.patch(
        url_statut,
        json={"statut_commercial": "HORS_SERVICE", "etat_operationnel": "MAINTENANCE"},
        headers=headers_receptionniste,
    )
    assert refus.status_code == 403

    autorise = client.patch(
        url_statut,
        json={"etat_operationnel": "A_NETTOYER"},
        headers=headers_receptionniste,
    )
    assert autorise.status_code == 200
    assert autorise.json()["statut_commercial"] == "DISPONIBLE"
    assert autorise.json()["etat_operationnel"] == "A_NETTOYER"


def test_directeur_hotel_gere_utilisateurs_locaux_uniquement(
    client: TestClient, donnees_base: dict
) -> None:
    """SEL §13 : Le directeur d'hôtel gère les comptes/rôles locaux de son hôtel, sans rôle central."""
    headers_dir = connecter(client, "dir.a@test.ht")
    etab_a = donnees_base["etab_a"]
    etab_b = donnees_base["etab_b"]

    r_create = client.post(
        f"/api/v1/admin/etablissements/{etab_a.id}/utilisateurs",
        json={
            "email": "nouveau.stock@test.ht",
            "nom": "Baptiste",
            "prenom": "Jean",
            "mot_de_passe": "MotDePasseRobuste123!",
        },
        headers=headers_dir,
    )
    assert r_create.status_code == 201
    id_user = r_create.json()["id"]

    # Rôle local sur hôtel A -> autorisé
    r_aff_ok = client.post(
        f"/api/v1/admin/etablissements/{etab_a.id}/utilisateurs/{id_user}/affectations",
        json={"code_role": "RESPONSABLE_STOCK"},
        headers=headers_dir,
    )
    assert r_aff_ok.status_code == 201

    # Rôle central -> refusé (403)
    r_aff_central = client.post(
        f"/api/v1/admin/etablissements/{etab_a.id}/utilisateurs/{id_user}/affectations",
        json={"code_role": "PROPRIETAIRE"},
        headers=headers_dir,
    )
    assert r_aff_central.status_code == 403

    # Hôtel B -> refusé (403)
    r_autre_hotel = client.get(
        f"/api/v1/admin/etablissements/{etab_b.id}/utilisateurs",
        headers=headers_dir,
    )
    assert r_autre_hotel.status_code == 403
