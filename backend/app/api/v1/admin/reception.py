"""Routes d'administration de la réception (/api/v1/admin/etablissements/{id_etablissement}/reception)."""

from datetime import date, datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.base_donnees.modeles.organisation import Etablissement
from app.base_donnees.modeles.reception import Sejour
from app.commun.contexte import ContexteUtilisateur
from app.commun.permissions import exiger_permission_etablissement
from app.configuration.base_donnees import obtenir_session_bd
from app.domaines.reception import service
from app.domaines.reception.schemas import (
    ArriveeRequete,
    ChangementChambreRequete,
    DepartReponse,
    DepartRequete,
    PrestationSejourCreation,
    PrestationSejourLecture,
    SejourLecture,
)
from app.domaines.reservations.schemas import ReservationLecture

routeur = APIRouter(
    prefix="/admin/etablissements/{id_etablissement}/reception",
    tags=["Administration — Réception"],
)


@routeur.get("/arrivees-attendues", response_model=list[ReservationLecture])
def arrivees_attendues(
    date_cible: date = Query(default_factory=lambda: datetime.now(timezone.utc).date()),
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("reception.lire")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    _, etab = acces
    return service.lister_arrivees_attendues(db, id_etablissement=etab.id, date_cible=date_cible)


@routeur.get("/sejours", response_model=list[SejourLecture])
def lister_sejours(
    statut: str | None = None,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("reception.lire")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    _, etab = acces
    req = select(Sejour).where(Sejour.id_etablissement == etab.id)
    if statut:
        req = req.where(Sejour.statut == statut)
    return list(db.scalars(req.order_by(Sejour.date_arrivee_reelle.desc())).all())


@routeur.post("/arrivees", response_model=SejourLecture, status_code=status.HTTP_201_CREATED)
def enregistrer_arrivee(
    donnees: ArriveeRequete,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("reception.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service.enregistrer_arrivee(db, etab=etab, donnees=donnees, ctx=ctx)


@routeur.post("/sejours/{id_sejour}/changement-chambre", response_model=SejourLecture)
def changer_chambre(
    id_sejour: UUID,
    donnees: ChangementChambreRequete,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("reception.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service.changer_chambre_sejour(
        db, etab=etab, id_sejour=id_sejour, donnees=donnees, ctx=ctx
    )


@routeur.post(
    "/sejours/{id_sejour}/prestations",
    response_model=PrestationSejourLecture,
    status_code=status.HTTP_201_CREATED,
)
def ajouter_prestation(
    id_sejour: UUID,
    donnees: PrestationSejourCreation,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("reception.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service.ajouter_prestation_sejour(
        db, etab=etab, id_sejour=id_sejour, donnees=donnees, ctx=ctx
    )


@routeur.post("/sejours/{id_sejour}/depart", response_model=DepartReponse)
def enregistrer_depart(
    id_sejour: UUID,
    donnees: DepartRequete,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("reception.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service.enregistrer_depart(
        db, etab=etab, id_sejour=id_sejour, donnees=donnees, ctx=ctx
    )
