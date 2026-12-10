"""Routes de consultation des journaux d'audit (/api/v1/admin/audit, EF-RAP-006)."""

from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.base_donnees.modeles.organisation import Etablissement
from app.commun.contexte import ContexteUtilisateur
from app.commun.exceptions import ErreurPermission
from app.commun.pagination import ParametresPagination, ReponsePaginee, construire_reponse_paginee
from app.commun.permissions import (
    exiger_permission_centrale,
    exiger_permission_etablissement,
)
from app.configuration.base_donnees import obtenir_session_bd
from app.domaines.audit import service
from app.domaines.audit.schemas import JournalAuditLecture

routeur = APIRouter(prefix="/admin/audit", tags=["Administration — Audit"])
routeur_etablissement = APIRouter(
    prefix="/admin/etablissements/{id_etablissement}/audit",
    tags=["Administration — Audit par établissement"],
)


@routeur.get("", response_model=ReponsePaginee[JournalAuditLecture])
def consulter_journaux(
    id_etablissement: UUID | None = None,
    action: str | None = None,
    ressource: str | None = None,
    resultat: str | None = None,
    pagination: ParametresPagination = Depends(),
    ctx: ContexteUtilisateur = Depends(exiger_permission_centrale("audit.lire")),
    db: Session = Depends(obtenir_session_bd),
):
    if id_etablissement is not None and not ctx.a_acces_etablissement(id_etablissement):
        raise ErreurPermission("Accès refusé aux journaux de cet établissement.")

    elements, total = service.lister_journaux_audit(
        db,
        id_entreprise=None if ctx.utilisateur.est_super_admin else ctx.id_entreprise,
        id_etablissement=id_etablissement,
        action=action,
        ressource=ressource,
        resultat=resultat,
        decalage=pagination.decalage,
        limite=pagination.taille,
    )
    return construire_reponse_paginee(
        [JournalAuditLecture.model_validate(e) for e in elements],
        total,
        pagination.page,
        pagination.taille,
    )


@routeur_etablissement.get("", response_model=ReponsePaginee[JournalAuditLecture])
def consulter_journaux_etablissement(
    action: str | None = None,
    ressource: str | None = None,
    resultat: str | None = None,
    pagination: ParametresPagination = Depends(),
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("audit.lire")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    _, etab = acces
    elements, total = service.lister_journaux_audit(
        db,
        id_entreprise=etab.id_entreprise,
        id_etablissement=etab.id,
        action=action,
        ressource=ressource,
        resultat=resultat,
        decalage=pagination.decalage,
        limite=pagination.taille,
    )
    return construire_reponse_paginee(
        [JournalAuditLecture.model_validate(e) for e in elements],
        total,
        pagination.page,
        pagination.taille,
    )
