"""Routes d'administration des clients (/api/v1/admin/etablissements/{id_etablissement}/clients)."""

from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.base_donnees.modeles.clients import Client
from app.base_donnees.modeles.organisation import Etablissement
from app.commun.contexte import ContexteUtilisateur
from app.commun.exceptions import ErreurRessourceIntrouvable
from app.commun.pagination import ParametresPagination, ReponsePaginee, construire_reponse_paginee
from app.commun.permissions import exiger_permission_etablissement
from app.configuration.base_donnees import obtenir_session_bd
from app.domaines.clients import service
from app.domaines.clients.schemas import (
    ClientCreation,
    ClientCreationReponse,
    ClientLecture,
    ClientMiseAJour,
)

routeur = APIRouter(
    prefix="/admin/etablissements/{id_etablissement}/clients",
    tags=["Administration — Clients"],
)


@routeur.get("", response_model=ReponsePaginee[ClientLecture])
def rechercher(
    recherche: str | None = None,
    pagination: ParametresPagination = Depends(),
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("client.lire")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    _, etab = acces
    elements, total = service.rechercher_clients(
        db,
        id_etablissement=etab.id,
        recherche=recherche,
        decalage=pagination.decalage,
        limite=pagination.taille,
    )
    return construire_reponse_paginee(
        [ClientLecture.model_validate(c) for c in elements],
        total,
        pagination.page,
        pagination.taille,
    )


@routeur.post("", response_model=ClientCreationReponse, status_code=status.HTTP_201_CREATED)
def creer(
    donnees: ClientCreation,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("client.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    client, doublons = service.creer_client(db, id_etablissement=etab.id, donnees=donnees, ctx=ctx)
    return ClientCreationReponse(
        client=ClientLecture.model_validate(client),
        doublons_potentiels=doublons,
    )


@routeur.get("/{id_client}", response_model=ClientLecture)
def obtenir_detail(
    id_client: UUID,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("client.lire")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    _, etab = acces
    client = db.get(Client, id_client)
    if not client or client.id_etablissement != etab.id:
        raise ErreurRessourceIntrouvable("Client introuvable.")
    return client


@routeur.patch("/{id_client}", response_model=ClientLecture)
def modifier(
    id_client: UUID,
    donnees: ClientMiseAJour,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("client.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service.modifier_client(
        db, id_etablissement=etab.id, id_client=id_client, donnees=donnees, ctx=ctx
    )
