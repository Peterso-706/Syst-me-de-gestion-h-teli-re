"""Service d'authentification, sessions, MFA et récupération sécurisée (EF-AUT-002, 003, 006, 007)."""

from datetime import datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.base_donnees.modeles.acces import (
    Affectation,
    JetonRecuperation,
    Role,
    SessionUtilisateur,
    Utilisateur,
)
from app.commun.exceptions import ErreurAuthentification, ErreurValidation
from app.configuration.parametres import obtenir_parametres
from app.configuration.securite import (
    besoin_rehachage,
    creer_jeton_acces,
    generer_jeton_aleatoire,
    generer_secret_mfa,
    hacher_jeton,
    hacher_mot_de_passe,
    obtenir_uri_mfa,
    verifier_code_mfa,
    verifier_mot_de_passe,
)
from app.domaines.audit.service import enregistrer_audit
from app.domaines.authentification.schemas import (
    ActivationMfaReponse,
    JetonReponse,
)


def authentifier_utilisateur(
    db: Session,
    *,
    email: str,
    mot_de_passe: str,
    code_mfa: str | None,
    adresse_ip: str | None,
    user_agent: str | None,
) -> JetonReponse:
    params = obtenir_parametres()
    maintenant = datetime.now(timezone.utc)
    email_normalise = email.strip().lower()

    utilisateur = db.scalar(select(Utilisateur).where(Utilisateur.email == email_normalise))
    if not utilisateur:
        enregistrer_audit(
            db,
            action="CONNEXION_ECHOUEE",
            ressource="authentification",
            resultat="REFUS",
            auteur_email=email_normalise,
            adresse_ip=adresse_ip,
            details={"raison": "identifiants_invalides"},
        )
        db.commit()
        raise ErreurAuthentification("Identifiants invalides.")

    if utilisateur.statut != "ACTIF":
        enregistrer_audit(
            db,
            action="CONNEXION_COMPTE_INACTIF",
            ressource="authentification",
            resultat="REFUS",
            id_entreprise=utilisateur.id_entreprise,
            id_utilisateur=utilisateur.id,
            auteur_email=utilisateur.email,
            adresse_ip=adresse_ip,
        )
        db.commit()
        raise ErreurAuthentification("Compte suspendu ou désactivé.")

    if (
        not utilisateur.est_super_admin
        and utilisateur.bloque_jusqu_a
        and utilisateur.bloque_jusqu_a > maintenant
    ):
        raise ErreurAuthentification(
            "Trop de tentatives échouées. Compte temporairement verrouillé."
        )

    if not verifier_mot_de_passe(mot_de_passe, utilisateur.mot_de_passe_hache):
        if utilisateur.est_super_admin:
            utilisateur.tentatives_echouees = 0
            utilisateur.bloque_jusqu_a = None
        else:
            utilisateur.tentatives_echouees += 1
            if utilisateur.tentatives_echouees >= params.MAX_TENTATIVES_CONNEXION:
                utilisateur.bloque_jusqu_a = maintenant + timedelta(
                    minutes=params.DUREE_BLOCAGE_CONNEXION_MINUTES
                )
        enregistrer_audit(
            db,
            action="CONNEXION_ECHOUEE",
            ressource="authentification",
            resultat="REFUS",
            id_entreprise=utilisateur.id_entreprise,
            id_utilisateur=utilisateur.id,
            auteur_email=utilisateur.email,
            adresse_ip=adresse_ip,
            details={"tentatives_echouees": utilisateur.tentatives_echouees},
        )
        db.commit()
        raise ErreurAuthentification("Identifiants invalides.")

    if utilisateur.mfa_active:
        if not code_mfa or not verifier_code_mfa(utilisateur.mfa_secret or "", code_mfa):
            enregistrer_audit(
                db,
                action="CONNEXION_MFA_ECHOUEE",
                ressource="authentification",
                resultat="REFUS",
                id_entreprise=utilisateur.id_entreprise,
                id_utilisateur=utilisateur.id,
                auteur_email=utilisateur.email,
                adresse_ip=adresse_ip,
            )
            db.commit()
            raise ErreurAuthentification("Code d'authentification multifacteur requis ou invalide.")

    if besoin_rehachage(utilisateur.mot_de_passe_hache):
        utilisateur.mot_de_passe_hache = hacher_mot_de_passe(mot_de_passe)

    utilisateur.tentatives_echouees = 0
    utilisateur.bloque_jusqu_a = None
    utilisateur.derniere_connexion = maintenant

    jeton_renouvellement = generer_jeton_aleatoire(48)
    session = SessionUtilisateur(
        id_utilisateur=utilisateur.id,
        jeton_renouvellement_hache=hacher_jeton(jeton_renouvellement),
        adresse_ip=adresse_ip,
        user_agent=user_agent[:500] if user_agent else None,
        expire_le=maintenant + timedelta(days=params.DUREE_JETON_RENOUVELLEMENT_JOURS),
    )
    db.add(session)
    db.flush()

    roles_codes = list(
        db.scalars(
            select(Role.code)
            .join(Affectation, Affectation.id_role == Role.id)
            .where(Affectation.id_utilisateur == utilisateur.id, Affectation.actif.is_(True))
        ).all()
    )

    jeton_acces = creer_jeton_acces(
        id_utilisateur=utilisateur.id,
        id_session=session.id,
        id_entreprise=utilisateur.id_entreprise,
        roles=roles_codes,
        mfa_verifie=utilisateur.mfa_active,
    )

    enregistrer_audit(
        db,
        action="CONNEXION_REUSSIE",
        ressource="authentification",
        id_entreprise=utilisateur.id_entreprise,
        id_utilisateur=utilisateur.id,
        auteur_email=utilisateur.email,
        id_ressource=session.id,
        adresse_ip=adresse_ip,
    )
    db.commit()

    return JetonReponse(
        jeton_acces=jeton_acces,
        jeton_renouvellement=jeton_renouvellement,
        expire_dans_secondes=params.DUREE_JETON_ACCES_MINUTES * 60,
        mfa_requis=False,
    )


def renouveler_session(
    db: Session,
    *,
    jeton_renouvellement: str,
    adresse_ip: str | None,
) -> JetonReponse:
    params = obtenir_parametres()
    maintenant = datetime.now(timezone.utc)
    empreinte = hacher_jeton(jeton_renouvellement)

    session = db.scalar(
        select(SessionUtilisateur).where(
            SessionUtilisateur.jeton_renouvellement_hache == empreinte
        )
    )
    if not session or session.revoquee or session.expire_le <= maintenant:
        raise ErreurAuthentification("Jeton de renouvellement invalide ou expiré.")

    utilisateur = db.get(Utilisateur, session.id_utilisateur)
    if not utilisateur or utilisateur.statut != "ACTIF":
        raise ErreurAuthentification("Compte utilisateur inactif.")

    nouveau_renouvellement = generer_jeton_aleatoire(48)
    session.jeton_renouvellement_hache = hacher_jeton(nouveau_renouvellement)
    session.expire_le = maintenant + timedelta(days=params.DUREE_JETON_RENOUVELLEMENT_JOURS)
    session.adresse_ip = adresse_ip

    roles_codes = list(
        db.scalars(
            select(Role.code)
            .join(Affectation, Affectation.id_role == Role.id)
            .where(Affectation.id_utilisateur == utilisateur.id, Affectation.actif.is_(True))
        ).all()
    )

    jeton_acces = creer_jeton_acces(
        id_utilisateur=utilisateur.id,
        id_session=session.id,
        id_entreprise=utilisateur.id_entreprise,
        roles=roles_codes,
        mfa_verifie=utilisateur.mfa_active,
    )
    db.commit()

    return JetonReponse(
        jeton_acces=jeton_acces,
        jeton_renouvellement=nouveau_renouvellement,
        expire_dans_secondes=params.DUREE_JETON_ACCES_MINUTES * 60,
        mfa_requis=False,
    )


def revoquer_session(
    db: Session,
    *,
    session: SessionUtilisateur,
    utilisateur: Utilisateur,
    motif: str = "Déconnexion utilisateur",
    adresse_ip: str | None = None,
) -> None:
    session.revoquee = True
    session.revoquee_le = datetime.now(timezone.utc)
    session.motif_revocation = motif
    enregistrer_audit(
        db,
        action="DECONNEXION",
        ressource="session",
        id_entreprise=utilisateur.id_entreprise,
        id_utilisateur=utilisateur.id,
        auteur_email=utilisateur.email,
        id_ressource=session.id,
        adresse_ip=adresse_ip,
    )
    db.commit()


def revoquer_toutes_sessions_utilisateur(
    db: Session,
    *,
    id_utilisateur: UUID,
    motif: str,
) -> int:
    """Révoque toutes les sessions actives d'un utilisateur (EF-AUT-007)."""
    maintenant = datetime.now(timezone.utc)
    sessions = db.scalars(
        select(SessionUtilisateur).where(
            SessionUtilisateur.id_utilisateur == id_utilisateur,
            SessionUtilisateur.revoquee.is_(False),
        )
    ).all()
    for s in sessions:
        s.revoquee = True
        s.revoquee_le = maintenant
        s.motif_revocation = motif
    return len(sessions)


def demander_recuperation_mot_de_passe(
    db: Session,
    *,
    email: str,
    adresse_ip: str | None,
) -> str | None:
    """Crée un jeton de récupération expirant sans révéler si l'email existe (EF-AUT-003)."""
    params = obtenir_parametres()
    email_normalise = email.strip().lower()
    utilisateur = db.scalar(select(Utilisateur).where(Utilisateur.email == email_normalise))
    if not utilisateur or utilisateur.statut != "ACTIF":
        return None

    jeton_clair = generer_jeton_aleatoire(32)
    jeton = JetonRecuperation(
        id_utilisateur=utilisateur.id,
        jeton_hache=hacher_jeton(jeton_clair),
        expire_le=datetime.now(timezone.utc)
        + timedelta(minutes=params.DUREE_JETON_RECUPERATION_MINUTES),
    )
    db.add(jeton)
    enregistrer_audit(
        db,
        action="DEMANDE_RECUPERATION_MDP",
        ressource="authentification",
        id_entreprise=utilisateur.id_entreprise,
        id_utilisateur=utilisateur.id,
        auteur_email=utilisateur.email,
        adresse_ip=adresse_ip,
    )
    db.commit()
    return jeton_clair


def reinitialiser_mot_de_passe(
    db: Session,
    *,
    jeton_clair: str,
    nouveau_mot_de_passe: str,
    adresse_ip: str | None,
) -> None:
    maintenant = datetime.now(timezone.utc)
    empreinte = hacher_jeton(jeton_clair)
    jeton = db.scalar(select(JetonRecuperation).where(JetonRecuperation.jeton_hache == empreinte))
    if not jeton or jeton.utilise or jeton.expire_le <= maintenant:
        raise ErreurValidation("Le jeton de récupération est invalide ou expiré.")

    utilisateur = db.get(Utilisateur, jeton.id_utilisateur)
    if not utilisateur or utilisateur.statut != "ACTIF":
        raise ErreurValidation("Compte utilisateur invalide.")

    utilisateur.mot_de_passe_hache = hacher_mot_de_passe(nouveau_mot_de_passe)
    utilisateur.tentatives_echouees = 0
    utilisateur.bloque_jusqu_a = None
    jeton.utilise = True
    jeton.utilise_le = maintenant

    revoquer_toutes_sessions_utilisateur(
        db, id_utilisateur=utilisateur.id, motif="Réinitialisation du mot de passe"
    )
    enregistrer_audit(
        db,
        action="REINITIALISATION_MDP",
        ressource="authentification",
        id_entreprise=utilisateur.id_entreprise,
        id_utilisateur=utilisateur.id,
        auteur_email=utilisateur.email,
        adresse_ip=adresse_ip,
    )
    db.commit()


def preparer_mfa(db: Session, *, utilisateur: Utilisateur) -> ActivationMfaReponse:
    secret = generer_secret_mfa()
    utilisateur.mfa_secret = secret
    db.commit()
    return ActivationMfaReponse(
        secret=secret,
        uri_otpauth=obtenir_uri_mfa(secret, utilisateur.email),
    )


def activer_mfa(db: Session, *, utilisateur: Utilisateur, code: str) -> None:
    if not utilisateur.mfa_secret or not verifier_code_mfa(utilisateur.mfa_secret, code):
        raise ErreurValidation("Code MFA invalide.")
    utilisateur.mfa_active = True
    enregistrer_audit(
        db,
        action="MFA_ACTIVEE",
        ressource="utilisateur",
        id_entreprise=utilisateur.id_entreprise,
        id_utilisateur=utilisateur.id,
        auteur_email=utilisateur.email,
        id_ressource=utilisateur.id,
    )
    db.commit()
