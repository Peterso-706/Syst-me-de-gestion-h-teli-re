"""Routes d'administration des rapports, tableaux de bord et exports (/api/v1/admin/rapports)."""

from datetime import date, datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from app.base_donnees.modeles.organisation import Etablissement
from app.commun.contexte import ContexteUtilisateur
from app.commun.permissions import (
    exiger_permission_centrale,
    exiger_permission_etablissement,
)
from app.configuration.base_donnees import obtenir_session_bd
from app.domaines.rapports import service
from app.domaines.rapports.schemas import (
    RapportConsolideReponse,
    TableauBordEtablissement,
)

routeur = APIRouter(prefix="/admin/rapports", tags=["Administration — Rapports"])


@routeur.get("/etablissements/{id_etablissement}/tableau-bord", response_model=TableauBordEtablissement)
def tableau_bord_etablissement(
    date_debut: date = Query(default_factory=lambda: datetime.now(timezone.utc).date().replace(day=1)),
    date_fin: date = Query(default_factory=lambda: datetime.now(timezone.utc).date()),
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("rapport.hotel")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    _, etab = acces
    return service.calculer_tableau_bord_etablissement(
        db, etab=etab, date_debut=date_debut, date_fin=date_fin
    )


@routeur.get("/etablissements/{id_etablissement}/export-csv")
def exporter_csv(
    date_debut: date = Query(default_factory=lambda: datetime.now(timezone.utc).date().replace(day=1)),
    date_fin: date = Query(default_factory=lambda: datetime.now(timezone.utc).date()),
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("rapport.exporter")
    ),
    db: Session = Depends(obtenir_session_bd),
) -> Response:
    _, etab = acces
    rapport = service.calculer_tableau_bord_etablissement(
        db, etab=etab, date_debut=date_debut, date_fin=date_fin
    )
    contenu_csv = service.exporter_tableau_bord_csv(rapport)
    return Response(
        content=contenu_csv.encode("utf-8-sig"),
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="rapport-{etab.code}-{date_debut}-{date_fin}.csv"'
        },
    )


@routeur.get("/consolide", response_model=RapportConsolideReponse)
def rapport_consolide(
    date_debut: date = Query(default_factory=lambda: datetime.now(timezone.utc).date().replace(day=1)),
    date_fin: date = Query(default_factory=lambda: datetime.now(timezone.utc).date()),
    ids_etablissements: list[UUID] | None = Query(default=None),
    ctx: ContexteUtilisateur = Depends(exiger_permission_centrale("rapport.consolide")),
    db: Session = Depends(obtenir_session_bd),
):
    return service.calculer_rapport_consolide(
        db,
        ctx=ctx,
        date_debut=date_debut,
        date_fin=date_fin,
        ids_etablissements=ids_etablissements,
    )
