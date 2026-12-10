"""Routes d'administration des paiements et remboursements (/api/v1/admin/etablissements/{id_etablissement}/paiements)."""

from uuid import UUID

from fastapi import APIRouter, Depends, Header, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.base_donnees.modeles.organisation import Etablissement
from app.base_donnees.modeles.paiements import Paiement
from app.commun.contexte import ContexteUtilisateur
from app.commun.permissions import exiger_permission_etablissement
from app.configuration.base_donnees import obtenir_session_bd
from app.domaines.paiements import service
from app.domaines.paiements.schemas import (
    PaiementCreation,
    PaiementLecture,
    RecuPaiementLecture,
    RemboursementCreation,
    RemboursementLecture,
)

routeur = APIRouter(
    prefix="/admin/etablissements/{id_etablissement}/paiements",
    tags=["Administration — Paiements"],
)


@routeur.get("", response_model=list[PaiementLecture])
def lister_paiements(
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("paiement.lire")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    _, etab = acces
    return list(
        db.scalars(
            select(Paiement)
            .where(Paiement.id_etablissement == etab.id)
            .order_by(Paiement.date_paiement.desc())
        ).all()
    )


@routeur.post("", response_model=PaiementLecture, status_code=status.HTTP_201_CREATED)
def encaisser(
    donnees: PaiementCreation,
    response: Response,
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("paiement.encaisser")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    resultat, rejeu = service.enregistrer_paiement(
        db,
        etab=etab,
        donnees=donnees,
        ctx=ctx,
        cle_idempotence_header=idempotency_key,
    )
    if rejeu:
        response.status_code = status.HTTP_200_OK
    return resultat


@routeur.get("/{id_paiement}/recu", response_model=RecuPaiementLecture)
def obtenir_recu(
    id_paiement: UUID,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("paiement.lire")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    _, etab = acces
    return service.obtenir_recu_paiement(db, etab=etab, id_paiement=id_paiement)


@routeur.post(
    "/remboursements",
    response_model=RemboursementLecture,
    status_code=status.HTTP_201_CREATED,
)
def rembourser(
    donnees: RemboursementCreation,
    response: Response,
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("paiement.rembourser")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    resultat, rejeu = service.enregistrer_remboursement(
        db,
        etab=etab,
        donnees=donnees,
        ctx=ctx,
        cle_idempotence_header=idempotency_key,
    )
    if rejeu:
        response.status_code = status.HTTP_200_OK
    return resultat
