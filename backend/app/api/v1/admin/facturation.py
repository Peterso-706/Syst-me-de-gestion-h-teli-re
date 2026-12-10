"""Routes d'administration de la facturation et fiscalité (/api/v1/admin/etablissements/{id_etablissement}/factures)."""

from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.base_donnees.modeles.facturation import ConfigurationFiscale, Facture
from app.base_donnees.modeles.organisation import Etablissement
from app.commun.contexte import ContexteUtilisateur
from app.commun.permissions import exiger_permission_etablissement
from app.configuration.base_donnees import obtenir_session_bd
from app.domaines.facturation import service
from app.domaines.facturation.schemas import (
    ConfigurationFiscaleCreation,
    ConfigurationFiscaleLecture,
    ConfigurationFiscaleMiseAJour,
    FactureCreation,
    FactureDetailReponse,
    FactureLecture,
    NoteCreditCreation,
    NoteCreditLecture,
)

routeur = APIRouter(
    prefix="/admin/etablissements/{id_etablissement}/factures",
    tags=["Administration — Facturation"],
)


@routeur.post(
    "/taxes",
    response_model=ConfigurationFiscaleLecture,
    status_code=status.HTTP_201_CREATED,
)
def creer_taxe(
    donnees: ConfigurationFiscaleCreation,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("fiscalite.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service.creer_configuration_fiscale(db, etab=etab, donnees=donnees, ctx=ctx)


@routeur.get("/taxes", response_model=list[ConfigurationFiscaleLecture])
def lister_taxes(
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("facture.lire")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    _, etab = acces
    return list(
        db.scalars(
            select(ConfigurationFiscale).where(ConfigurationFiscale.id_etablissement == etab.id)
        ).all()
    )


@routeur.patch("/taxes/{id_taxe}", response_model=ConfigurationFiscaleLecture)
def modifier_taxe(
    id_taxe: UUID,
    donnees: ConfigurationFiscaleMiseAJour,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("fiscalite.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service.modifier_configuration_fiscale(
        db, etab=etab, id_taxe=id_taxe, donnees=donnees, ctx=ctx
    )


@routeur.get("", response_model=list[FactureLecture])
def lister_factures(
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("facture.lire")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    _, etab = acces
    return list(
        db.scalars(
            select(Facture)
            .options(joinedload(Facture.lignes))
            .where(Facture.id_etablissement == etab.id)
            .order_by(Facture.date_emission.desc())
        )
        .unique()
        .all()
    )


@routeur.post("", response_model=FactureLecture, status_code=status.HTTP_201_CREATED)
def creer_facture(
    donnees: FactureCreation,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("facture.emettre")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service.creer_facture(db, etab=etab, donnees=donnees, ctx=ctx)


@routeur.get("/{id_facture}", response_model=FactureDetailReponse)
def obtenir_detail(
    id_facture: UUID,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("facture.lire")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    _, etab = acces
    return service.obtenir_detail_facture(db, id_etablissement=etab.id, id_facture=id_facture)


@routeur.post(
    "/{id_facture}/notes-credit",
    response_model=NoteCreditLecture,
    status_code=status.HTTP_201_CREATED,
)
def emettre_avoir(
    id_facture: UUID,
    donnees: NoteCreditCreation,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("facture.emettre")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service.emettre_note_credit(
        db, etab=etab, id_facture=id_facture, donnees=donnees, ctx=ctx
    )
