"""Routes d'administration des réservations (/api/v1/admin/etablissements/{id_etablissement}/reservations)."""

from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.base_donnees.modeles.clients import Occupant
from app.base_donnees.modeles.organisation import Etablissement
from app.base_donnees.modeles.reservations import Reservation
from app.commun.contexte import ContexteUtilisateur
from app.commun.exceptions import ErreurRessourceIntrouvable, ErreurValidation
from app.commun.pagination import ParametresPagination, ReponsePaginee, construire_reponse_paginee
from app.commun.permissions import exiger_permission_etablissement
from app.configuration.base_donnees import obtenir_session_bd
from app.domaines.reservations import service
from app.domaines.reservations.schemas import (
    OccupantLecture,
    OccupantSaisie,
    OccupantVerification,
    ReservationCreation,
    ReservationLecture,
    ReservationModification,
    TransitionStatutRequete,
)

routeur = APIRouter(
    prefix="/admin/etablissements/{id_etablissement}/reservations",
    tags=["Administration — Réservations"],
)


@routeur.get("", response_model=ReponsePaginee[ReservationLecture])
def lister(
    statut: str | None = None,
    date_debut: date | None = None,
    date_fin: date | None = None,
    pagination: ParametresPagination = Depends(),
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("reservation.lire")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    _, etab = acces
    statuts_autorises = {
        "BROUILLON",
        "EN_ATTENTE",
        "CONFIRMEE",
        "EN_COURS",
        "TERMINEE",
        "ANNULEE",
        "EXPIREE",
        "NON_PRESENTE",
    }
    if statut is not None and statut not in statuts_autorises:
        raise ErreurValidation("Le statut de réservation demandé n'est pas reconnu.")
    if date_debut is not None and date_fin is not None and date_fin < date_debut:
        raise ErreurValidation("La date de fin du filtre doit être postérieure ou égale à la date de début.")
    elements, total = service.lister_reservations(
        db,
        id_etablissement=etab.id,
        statut=statut,
        date_debut=date_debut,
        date_fin=date_fin,
        decalage=pagination.decalage,
        limite=pagination.taille,
    )
    return construire_reponse_paginee(
        [ReservationLecture.model_validate(r) for r in elements],
        total,
        pagination.page,
        pagination.taille,
    )


@routeur.post("", response_model=ReservationLecture, status_code=status.HTTP_201_CREATED)
def creer(
    donnees: ReservationCreation,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("reservation.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service.creer_reservation(db, etab=etab, donnees=donnees, ctx=ctx)


@routeur.get("/{id_reservation}", response_model=ReservationLecture)
def obtenir_detail(
    id_reservation: UUID,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("reservation.lire")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    _, etab = acces
    res = db.scalar(
        select(Reservation)
        .options(joinedload(Reservation.chambres_reservees))
        .where(Reservation.id == id_reservation, Reservation.id_etablissement == etab.id)
    )
    if not res:
        raise ErreurRessourceIntrouvable("Réservation introuvable.")
    return res


@routeur.get("/{id_reservation}/occupants", response_model=list[OccupantLecture])
def lister_occupants(
    id_reservation: UUID,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("reservation.lire")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    _, etab = acces
    return list(
        db.scalars(
            select(Occupant).where(
                Occupant.id_etablissement == etab.id,
                Occupant.id_reservation == id_reservation,
            )
        ).all()
    )


@routeur.patch("/{id_reservation}", response_model=ReservationLecture)
def modifier(
    id_reservation: UUID,
    donnees: ReservationModification,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("reservation.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service.modifier_reservation(
        db, etab=etab, id_reservation=id_reservation, donnees=donnees, ctx=ctx
    )


@routeur.post("/{id_reservation}/statut", response_model=ReservationLecture)
def changer_statut(
    id_reservation: UUID,
    donnees: TransitionStatutRequete,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("reservation.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service.transitionner_statut_reservation(
        db,
        etab=etab,
        id_reservation=id_reservation,
        nouveau_statut=donnees.nouveau_statut,
        motif=donnees.motif,
        ctx=ctx,
    )


@routeur.post(
    "/{id_reservation}/occupants",
    response_model=list[OccupantLecture],
    status_code=status.HTTP_201_CREATED,
)
def ajouter_occupants(
    id_reservation: UUID,
    occupants: list[OccupantSaisie],
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("reservation.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    _, etab = acces
    return service.ajouter_occupants_reservation(
        db, id_etablissement=etab.id, id_reservation=id_reservation, occupants=occupants
    )


@routeur.patch(
    "/{id_reservation}/occupants/{id_occupant}",
    response_model=OccupantLecture,
)
def verifier_occupant(
    id_reservation: UUID,
    id_occupant: UUID,
    donnees: OccupantVerification,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("reservation.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    _, etab = acces
    return service.verifier_identite_occupant(
        db,
        id_etablissement=etab.id,
        id_reservation=id_reservation,
        id_occupant=id_occupant,
        donnees=donnees,
    )
