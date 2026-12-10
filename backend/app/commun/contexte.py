"""Contexte utilisateur authentifié et vérification d'isolation multi-établissements (RG-003, RG-004, ENF-005)."""

from dataclasses import dataclass, field
from datetime import datetime, timezone
from uuid import UUID

import jwt
from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.base_donnees.modeles.acces import (
    Affectation,
    Role,
    RolePermission,
    SessionUtilisateur,
    Utilisateur,
)
from app.base_donnees.modeles.organisation import Etablissement
from app.commun.exceptions import ErreurAuthentification, ErreurPermission, ErreurRessourceIntrouvable
from app.configuration.base_donnees import obtenir_session_bd
from app.configuration.securite import decoder_jeton_acces
from app.domaines.audit.service import enregistrer_audit

schema_bearer = HTTPBearer(auto_error=False)


@dataclass
class ContexteUtilisateur:
    """Représente l'utilisateur authentifié et son périmètre exact calculé côté serveur."""

    utilisateur: Utilisateur
    session: SessionUtilisateur
    id_entreprise: UUID | None
    roles: set[str] = field(default_factory=set)
    permissions_centrales: set[str] = field(default_factory=set)
    permissions_par_etablissement: dict[UUID, set[str]] = field(default_factory=dict)
    etablissements_autorises: set[UUID] = field(default_factory=set)
    est_central: bool = False
    adresse_ip: str | None = None

    def a_permission_centrale(self, permission: str) -> bool:
        if self.utilisateur.est_super_admin:
            return True
        return permission in self.permissions_centrales

    def a_permission_etablissement(self, id_etablissement: UUID, permission: str) -> bool:
        if self.utilisateur.est_super_admin:
            return True
        if permission in self.permissions_centrales:
            return True
        perms = self.permissions_par_etablissement.get(id_etablissement, set())
        return permission in perms

    def a_acces_etablissement(self, id_etablissement: UUID) -> bool:
        if self.utilisateur.est_super_admin or self.est_central:
            return True
        return id_etablissement in self.etablissements_autorises


def obtenir_contexte_utilisateur(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(schema_bearer),
    db: Session = Depends(obtenir_session_bd),
) -> ContexteUtilisateur:
    """Authentifie le porteur du jeton JWT et charge ses affectations actives côté serveur."""
    if not credentials or not credentials.credentials:
        raise ErreurAuthentification("Jeton d'authentification manquant.")

    try:
        charge = decoder_jeton_acces(credentials.credentials)
        id_utilisateur = UUID(charge["sub"])
        id_session = UUID(charge["sid"])
    except (jwt.PyJWTError, KeyError, ValueError):
        raise ErreurAuthentification("Jeton d'authentification invalide ou expiré.")

    utilisateur = db.get(Utilisateur, id_utilisateur)
    if not utilisateur or utilisateur.statut != "ACTIF":
        raise ErreurAuthentification("Compte utilisateur inactif ou introuvable.")

    session = db.get(SessionUtilisateur, id_session)
    maintenant = datetime.now(timezone.utc)
    if (
        not session
        or session.id_utilisateur != utilisateur.id
        or session.revoquee
        or session.expire_le <= maintenant
    ):
        raise ErreurAuthentification("Session expirée ou révoquée. Veuillez vous reconnecter.")

    affectations = db.scalars(
        select(Affectation)
        .options(
            joinedload(Affectation.role)
            .joinedload(Role.permissions)
            .joinedload(RolePermission.permission)
        )
        .where(
            Affectation.id_utilisateur == utilisateur.id,
            Affectation.actif.is_(True),
        )
    ).unique().all()

    roles: set[str] = set()
    permissions_centrales: set[str] = set()
    permissions_par_etablissement: dict[UUID, set[str]] = {}
    etablissements_autorises: set[UUID] = set()
    est_central = utilisateur.est_super_admin

    for aff in affectations:
        role = aff.role
        roles.add(role.code)
        codes_perm = {rp.permission.code for rp in role.permissions}
        if role.niveau_central and aff.id_etablissement is None:
            est_central = True
            permissions_centrales.update(codes_perm)
        elif aff.id_etablissement is not None:
            etablissements_autorises.add(aff.id_etablissement)
            perms_etab = permissions_par_etablissement.setdefault(aff.id_etablissement, set())
            perms_etab.update(codes_perm)

    ip = request.client.host if request.client else None
    return ContexteUtilisateur(
        utilisateur=utilisateur,
        session=session,
        id_entreprise=utilisateur.id_entreprise,
        roles=roles,
        permissions_centrales=permissions_centrales,
        permissions_par_etablissement=permissions_par_etablissement,
        etablissements_autorises=etablissements_autorises,
        est_central=est_central,
        adresse_ip=ip,
    )


def verifier_etablissement_autorise(
    db: Session,
    ctx: ContexteUtilisateur,
    id_etablissement: UUID,
    permission: str | None = None,
) -> Etablissement:
    """Vérifie le cloisonnement multi-établissements et les permissions (TA-001, RG-003, RG-004)."""
    if not ctx.a_acces_etablissement(id_etablissement):
        enregistrer_audit(
            db,
            action="ACCES_INTER_HOTEL_REFUSE",
            ressource="etablissement",
            id_ressource=id_etablissement,
            resultat="REFUS",
            id_entreprise=ctx.id_entreprise,
            id_etablissement=id_etablissement,
            id_utilisateur=ctx.utilisateur.id,
            auteur_email=ctx.utilisateur.email,
            adresse_ip=ctx.adresse_ip,
        )
        db.commit()
        raise ErreurPermission("Accès refusé à cet établissement.")

    if permission and not ctx.a_permission_etablissement(id_etablissement, permission):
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
            details={"permission_requise": permission},
        )
        db.commit()
        raise ErreurPermission("Vous n'avez pas la permission requise pour cette opération.")

    etab = db.get(Etablissement, id_etablissement)
    if not etab:
        raise ErreurRessourceIntrouvable("Établissement introuvable.")

    if (
        not ctx.utilisateur.est_super_admin
        and ctx.id_entreprise is not None
        and etab.id_entreprise != ctx.id_entreprise
    ):
        raise ErreurPermission("Accès refusé à cet établissement.")

    return etab
