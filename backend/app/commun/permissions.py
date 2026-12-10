"""Dépendances FastAPI de contrôle d'accès RBAC (EF-AUT-004, EF-AUT-005)."""

from uuid import UUID

from fastapi import Depends, Header, Path
from sqlalchemy.orm import Session

from app.base_donnees.modeles.organisation import Etablissement
from app.commun.contexte import (
    ContexteUtilisateur,
    obtenir_contexte_utilisateur,
    verifier_etablissement_autorise,
)
from app.commun.exceptions import ErreurPermission
from app.configuration.base_donnees import obtenir_session_bd
from app.domaines.audit.service import enregistrer_audit


def exiger_permission_centrale(permission: str):
    """Vérifie qu'un utilisateur dispose d'une permission au niveau central."""

    def _dependance(
        ctx: ContexteUtilisateur = Depends(obtenir_contexte_utilisateur),
        db: Session = Depends(obtenir_session_bd),
    ) -> ContexteUtilisateur:
        if not ctx.a_permission_centrale(permission):
            enregistrer_audit(
                db,
                action="PERMISSION_CENTRALE_REFUSEE",
                ressource="systeme",
                resultat="REFUS",
                id_entreprise=ctx.id_entreprise,
                id_utilisateur=ctx.utilisateur.id,
                auteur_email=ctx.utilisateur.email,
                adresse_ip=ctx.adresse_ip,
                details={"permission_requise": permission},
            )
            db.commit()
            raise ErreurPermission("Vous n'avez pas les droits centraux requis.")
        return ctx

    return _dependance


def exiger_permission_etablissement(permission: str):
    """Vérifie l'accès et la permission sur l'établissement ciblé dans le chemin."""

    def _dependance(
        id_etablissement: UUID = Path(..., description="Identifiant de l'établissement"),
        ctx: ContexteUtilisateur = Depends(obtenir_contexte_utilisateur),
        db: Session = Depends(obtenir_session_bd),
    ) -> tuple[ContexteUtilisateur, Etablissement]:
        etab = verifier_etablissement_autorise(db, ctx, id_etablissement, permission=permission)
        return ctx, etab

    return _dependance


def exiger_une_permission_etablissement(*permissions: str):
    """Vérifie l'accès à l'établissement et exige au moins une permission listée."""
    if not permissions:
        raise ValueError("Au moins une permission est requise.")

    def _dependance(
        id_etablissement: UUID = Path(..., description="Identifiant de l'établissement"),
        ctx: ContexteUtilisateur = Depends(obtenir_contexte_utilisateur),
        db: Session = Depends(obtenir_session_bd),
    ) -> tuple[ContexteUtilisateur, Etablissement]:
        etab = verifier_etablissement_autorise(db, ctx, id_etablissement)
        if not any(
            ctx.a_permission_etablissement(id_etablissement, permission)
            for permission in permissions
        ):
            enregistrer_audit(
                db,
                action="PERMISSION_REFUSEE",
                ressource="etablissement",
                id_ressource=id_etablissement,
                resultat="REFUS",
                id_entreprise=ctx.id_entreprise,
                id_etablissement=id_etablissement,
                id_utilisateur=ctx.utilisateur.id,
                auteur_email=ctx.utilisateur.email,
                adresse_ip=ctx.adresse_ip,
                details={"permissions_requises": list(permissions)},
            )
            db.commit()
            raise ErreurPermission("Vous n'avez pas la permission requise pour cette opération.")
        return ctx, etab

    return _dependance


def exiger_etablissement_header(permission: str):
    """Variante lisant X-Etablissement-Id si l'identifiant n'est pas dans le chemin."""

    def _dependance(
        x_etablissement_id: UUID = Header(..., alias="X-Etablissement-Id"),
        ctx: ContexteUtilisateur = Depends(obtenir_contexte_utilisateur),
        db: Session = Depends(obtenir_session_bd),
    ) -> tuple[ContexteUtilisateur, Etablissement]:
        etab = verifier_etablissement_autorise(db, ctx, x_etablissement_id, permission=permission)
        return ctx, etab

    return _dependance
