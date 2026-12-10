"""Routes d'administration des entreprises (/api/v1/admin/entreprises)."""

from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.commun.contexte import ContexteUtilisateur
from app.commun.permissions import exiger_permission_centrale
from app.configuration.base_donnees import obtenir_session_bd
from app.domaines.entreprises import service
from app.domaines.entreprises.schemas import (
    EntrepriseCreation,
    EntrepriseLecture,
    EntrepriseMiseAJour,
)

routeur = APIRouter(prefix="/admin/entreprises", tags=["Administration — Entreprises"])


@routeur.get("", response_model=list[EntrepriseLecture])
def lister(
    ctx: ContexteUtilisateur = Depends(exiger_permission_centrale("entreprise.lire")),
    db: Session = Depends(obtenir_session_bd),
):
    return service.lister_entreprises(db, ctx)


@routeur.post("", response_model=EntrepriseLecture, status_code=status.HTTP_201_CREATED)
def creer(
    donnees: EntrepriseCreation,
    ctx: ContexteUtilisateur = Depends(exiger_permission_centrale("entreprise.gerer")),
    db: Session = Depends(obtenir_session_bd),
):
    return service.creer_entreprise(db, donnees=donnees, ctx=ctx)


@routeur.patch("/{id_entreprise}", response_model=EntrepriseLecture)
def modifier(
    id_entreprise: UUID,
    donnees: EntrepriseMiseAJour,
    ctx: ContexteUtilisateur = Depends(exiger_permission_centrale("entreprise.gerer")),
    db: Session = Depends(obtenir_session_bd),
):
    return service.modifier_entreprise(db, id_entreprise=id_entreprise, donnees=donnees, ctx=ctx)
