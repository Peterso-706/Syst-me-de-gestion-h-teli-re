"""Routes d'authentification, sessions, récupération et MFA (/api/v1/auth)."""

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.commun.contexte import ContexteUtilisateur, obtenir_contexte_utilisateur
from app.commun.reponses import ReponseMessage
from app.commun.taux_limite import limiteur_debit
from app.configuration.base_donnees import obtenir_session_bd
from app.domaines.authentification import service
from app.domaines.authentification.schemas import (
    ActivationMfaReponse,
    ConnexionRequete,
    DemandeRecuperationRequete,
    JetonReponse,
    ProfilUtilisateurReponse,
    ReinitialisationMotDePasseRequete,
    RenouvellementRequete,
    VerificationMfaRequete,
)

routeur = APIRouter(prefix="/auth", tags=["Authentification"])


@routeur.post("/connexion", response_model=JetonReponse)
def connexion(
    donnees: ConnexionRequete,
    request: Request,
    db: Session = Depends(obtenir_session_bd),
) -> JetonReponse:
    ip = request.client.host if request.client else "inconnu"
    limiteur_debit.verifier(f"auth:login:{ip}", limite=20, fenetre_secondes=60)
    return service.authentifier_utilisateur(
        db,
        email=donnees.email,
        mot_de_passe=donnees.mot_de_passe,
        code_mfa=donnees.code_mfa,
        adresse_ip=ip,
        user_agent=request.headers.get("user-agent"),
    )


@routeur.post("/renouvellement", response_model=JetonReponse)
def renouveler(
    donnees: RenouvellementRequete,
    request: Request,
    db: Session = Depends(obtenir_session_bd),
) -> JetonReponse:
    ip = request.client.host if request.client else None
    return service.renouveler_session(
        db,
        jeton_renouvellement=donnees.jeton_renouvellement,
        adresse_ip=ip,
    )


@routeur.post("/deconnexion", response_model=ReponseMessage)
def deconnexion(
    ctx: ContexteUtilisateur = Depends(obtenir_contexte_utilisateur),
    db: Session = Depends(obtenir_session_bd),
) -> ReponseMessage:
    service.revoquer_session(
        db,
        session=ctx.session,
        utilisateur=ctx.utilisateur,
        adresse_ip=ctx.adresse_ip,
    )
    return ReponseMessage(message="Déconnexion effectuée avec succès.")


@routeur.post("/recuperation-mot-de-passe", response_model=ReponseMessage)
def demander_recuperation(
    donnees: DemandeRecuperationRequete,
    request: Request,
    db: Session = Depends(obtenir_session_bd),
) -> ReponseMessage:
    ip = request.client.host if request.client else "inconnu"
    limiteur_debit.verifier(f"auth:recup:{ip}", limite=10, fenetre_secondes=60)
    service.demander_recuperation_mot_de_passe(db, email=donnees.email, adresse_ip=ip)
    return ReponseMessage(
        message="Si un compte actif correspond à cette adresse, un lien de réinitialisation a été généré."
    )


@routeur.post("/reinitialisation-mot-de-passe", response_model=ReponseMessage)
def reinitialiser_mot_de_passe(
    donnees: ReinitialisationMotDePasseRequete,
    request: Request,
    db: Session = Depends(obtenir_session_bd),
) -> ReponseMessage:
    ip = request.client.host if request.client else None
    service.reinitialiser_mot_de_passe(
        db,
        jeton_clair=donnees.jeton,
        nouveau_mot_de_passe=donnees.nouveau_mot_de_passe,
        adresse_ip=ip,
    )
    return ReponseMessage(message="Mot de passe réinitialisé avec succès.")


@routeur.get("/moi", response_model=ProfilUtilisateurReponse)
def obtenir_profil(
    ctx: ContexteUtilisateur = Depends(obtenir_contexte_utilisateur),
) -> ProfilUtilisateurReponse:
    return ProfilUtilisateurReponse(
        id=ctx.utilisateur.id,
        email=ctx.utilisateur.email,
        nom=ctx.utilisateur.nom,
        prenom=ctx.utilisateur.prenom,
        id_entreprise=ctx.id_entreprise,
        est_super_admin=ctx.utilisateur.est_super_admin,
        mfa_active=ctx.utilisateur.mfa_active,
        roles=sorted(ctx.roles),
        etablissements_autorises=sorted(ctx.etablissements_autorises),
        permissions_centrales=sorted(ctx.permissions_centrales),
        permissions_par_etablissement={
            id_etablissement: sorted(permissions)
            for id_etablissement, permissions in ctx.permissions_par_etablissement.items()
        },
    )


@routeur.post("/mfa/preparer", response_model=ActivationMfaReponse)
def preparer_mfa(
    ctx: ContexteUtilisateur = Depends(obtenir_contexte_utilisateur),
    db: Session = Depends(obtenir_session_bd),
) -> ActivationMfaReponse:
    return service.preparer_mfa(db, utilisateur=ctx.utilisateur)


@routeur.post("/mfa/activer", response_model=ReponseMessage)
def activer_mfa(
    donnees: VerificationMfaRequete,
    ctx: ContexteUtilisateur = Depends(obtenir_contexte_utilisateur),
    db: Session = Depends(obtenir_session_bd),
) -> ReponseMessage:
    service.activer_mfa(db, utilisateur=ctx.utilisateur, code=donnees.code)
    return ReponseMessage(message="Authentification multifacteur activée avec succès.")
