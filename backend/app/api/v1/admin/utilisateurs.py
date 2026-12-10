"""Routes d'administration des utilisateurs, rôles et affectations (/api/v1/admin/utilisateurs)."""

from uuid import UUID

from fastapi import APIRouter, Depends, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.base_donnees.modeles.acces import Role
from app.base_donnees.modeles.organisation import Etablissement
from app.commun.contexte import ContexteUtilisateur
from app.commun.pagination import ParametresPagination, ReponsePaginee, construire_reponse_paginee
from app.commun.permissions import (
    exiger_permission_centrale,
    exiger_permission_etablissement,
)
from app.commun.reponses import ReponseMessage
from app.commun.schemas import SchemaEntree
from app.configuration.base_donnees import obtenir_session_bd
from app.domaines.utilisateurs import service
from app.domaines.utilisateurs.schemas import (
    AffectationCreation,
    AffectationLecture,
    RoleLecture,
    UtilisateurCreation,
    UtilisateurDetailLecture,
    UtilisateurLecture,
    UtilisateurMiseAJour,
    UtilisateurStatutRequete,
)

routeur = APIRouter(prefix="/admin/utilisateurs", tags=["Administration — Utilisateurs"])
routeur_etablissement = APIRouter(
    prefix="/admin/etablissements/{id_etablissement}/utilisateurs",
    tags=["Administration — Utilisateurs par établissement"],
)


class AffectationLocaleRequete(SchemaEntree):
    code_role: str = Field(..., min_length=2, max_length=50)


@routeur.get("/roles", response_model=list[RoleLecture])
def lister_roles(
    _: ContexteUtilisateur = Depends(exiger_permission_centrale("utilisateur.lire")),
    db: Session = Depends(obtenir_session_bd),
):
    return list(db.scalars(select(Role).order_by(Role.nom)).all())


@routeur.get("", response_model=ReponsePaginee[UtilisateurLecture])
def lister(
    pagination: ParametresPagination = Depends(),
    ctx: ContexteUtilisateur = Depends(exiger_permission_centrale("utilisateur.lire")),
    db: Session = Depends(obtenir_session_bd),
):
    elements, total = service.lister_utilisateurs(
        db, ctx=ctx, decalage=pagination.decalage, limite=pagination.taille
    )
    return construire_reponse_paginee(
        [UtilisateurLecture.model_validate(u) for u in elements],
        total,
        pagination.page,
        pagination.taille,
    )


@routeur.post("", response_model=UtilisateurLecture, status_code=status.HTTP_201_CREATED)
def creer(
    donnees: UtilisateurCreation,
    ctx: ContexteUtilisateur = Depends(exiger_permission_centrale("utilisateur.gerer")),
    db: Session = Depends(obtenir_session_bd),
):
    return service.creer_utilisateur(db, donnees=donnees, ctx=ctx)


@routeur.get("/{id_utilisateur}", response_model=UtilisateurDetailLecture)
def obtenir_detail(
    id_utilisateur: UUID,
    ctx: ContexteUtilisateur = Depends(exiger_permission_centrale("utilisateur.lire")),
    db: Session = Depends(obtenir_session_bd),
):
    return service.obtenir_utilisateur(db, id_utilisateur=id_utilisateur, ctx=ctx)


@routeur.patch("/{id_utilisateur}", response_model=UtilisateurLecture)
def modifier(
    id_utilisateur: UUID,
    donnees: UtilisateurMiseAJour,
    ctx: ContexteUtilisateur = Depends(exiger_permission_centrale("utilisateur.gerer")),
    db: Session = Depends(obtenir_session_bd),
):
    return service.modifier_utilisateur(
        db, id_utilisateur=id_utilisateur, donnees=donnees, ctx=ctx
    )


@routeur.patch("/{id_utilisateur}/statut", response_model=UtilisateurLecture)
def changer_statut(
    id_utilisateur: UUID,
    donnees: UtilisateurStatutRequete,
    ctx: ContexteUtilisateur = Depends(exiger_permission_centrale("utilisateur.gerer")),
    db: Session = Depends(obtenir_session_bd),
):
    return service.changer_statut_utilisateur(
        db,
        id_utilisateur=id_utilisateur,
        statut=donnees.statut,
        motif=donnees.motif,
        ctx=ctx,
    )


@routeur.post(
    "/{id_utilisateur}/affectations",
    response_model=AffectationLecture,
    status_code=status.HTTP_201_CREATED,
)
def affecter(
    id_utilisateur: UUID,
    donnees: AffectationCreation,
    ctx: ContexteUtilisateur = Depends(exiger_permission_centrale("utilisateur.gerer")),
    db: Session = Depends(obtenir_session_bd),
):
    return service.affecter_utilisateur(db, id_utilisateur=id_utilisateur, donnees=donnees, ctx=ctx)


@routeur.delete("/{id_utilisateur}/affectations/{id_affectation}", response_model=ReponseMessage)
def revoquer_affectation(
    id_utilisateur: UUID,
    id_affectation: UUID,
    ctx: ContexteUtilisateur = Depends(exiger_permission_centrale("utilisateur.gerer")),
    db: Session = Depends(obtenir_session_bd),
) -> ReponseMessage:
    service.revoquer_affectation(
        db, id_utilisateur=id_utilisateur, id_affectation=id_affectation, ctx=ctx
    )
    return ReponseMessage(message="Affectation révoquée avec succès.")


# --- Routes locales par établissement (ex. DIRECTEUR_HOTEL limité à son hôtel, SEL §13) ---
@routeur_etablissement.get("", response_model=list[UtilisateurLecture])
def lister_utilisateurs_etablissement(
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("utilisateur.lire")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    _, etab = acces
    return service.lister_utilisateurs_etablissement(db, id_etablissement=etab.id)


@routeur_etablissement.post("", response_model=UtilisateurLecture, status_code=status.HTTP_201_CREATED)
def creer_utilisateur_etablissement(
    donnees: UtilisateurCreation,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("utilisateur.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, _ = acces
    return service.creer_utilisateur(db, donnees=donnees, ctx=ctx)


@routeur_etablissement.post(
    "/{id_utilisateur}/affectations",
    response_model=AffectationLecture,
    status_code=status.HTTP_201_CREATED,
)
def affecter_utilisateur_etablissement(
    id_utilisateur: UUID,
    donnees: AffectationLocaleRequete,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("utilisateur.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service.affecter_utilisateur_etablissement(
        db,
        id_utilisateur=id_utilisateur,
        id_etablissement=etab.id,
        code_role=donnees.code_role,
        ctx=ctx,
    )


@routeur_etablissement.delete(
    "/{id_utilisateur}/affectations/{id_affectation}",
    response_model=ReponseMessage,
)
def revoquer_affectation_etablissement(
    id_utilisateur: UUID,
    id_affectation: UUID,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("utilisateur.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
) -> ReponseMessage:
    ctx, etab = acces
    service.revoquer_affectation(
        db,
        id_utilisateur=id_utilisateur,
        id_affectation=id_affectation,
        ctx=ctx,
        id_etablissement_limite=etab.id,
    )
    return ReponseMessage(message="Affectation locale révoquée avec succès.")
