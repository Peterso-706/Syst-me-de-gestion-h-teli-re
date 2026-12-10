"""Routes d'administration des établissements et paramètres (/api/v1/admin/etablissements)."""

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.base_donnees.modeles.organisation import Etablissement
from app.commun.contexte import ContexteUtilisateur, obtenir_contexte_utilisateur
from app.commun.permissions import (
    exiger_permission_centrale,
    exiger_permission_etablissement,
)
from app.configuration.base_donnees import obtenir_session_bd
from app.domaines.etablissements import service
from app.domaines.etablissements.schemas import (
    EtablissementCreation,
    EtablissementLecture,
    EtablissementMiseAJour,
    ParametreEtablissementLecture,
    ParametreEtablissementRequete,
)

routeur = APIRouter(prefix="/admin/etablissements", tags=["Administration — Établissements"])


@routeur.get("", response_model=list[EtablissementLecture])
def lister(
    statut: str | None = None,
    ctx: ContexteUtilisateur = Depends(obtenir_contexte_utilisateur),
    db: Session = Depends(obtenir_session_bd),
):
    return service.lister_etablissements_autorises(db, ctx=ctx, statut=statut)


@routeur.post("", response_model=EtablissementLecture, status_code=status.HTTP_201_CREATED)
def creer(
    donnees: EtablissementCreation,
    ctx: ContexteUtilisateur = Depends(exiger_permission_centrale("etablissement.gerer")),
    db: Session = Depends(obtenir_session_bd),
):
    return service.creer_etablissement(db, donnees=donnees, ctx=ctx)


@routeur.get("/{id_etablissement}", response_model=EtablissementLecture)
def obtenir(
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("etablissement.lire")
    ),
):
    return acces[1]


@routeur.patch("/{id_etablissement}", response_model=EtablissementLecture)
def modifier(
    donnees: EtablissementMiseAJour,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("etablissement.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service.modifier_etablissement(db, etab=etab, donnees=donnees, ctx=ctx)


@routeur.post("/{id_etablissement}/statut/{nouveau_statut}", response_model=EtablissementLecture)
def changer_statut(
    nouveau_statut: str,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("etablissement.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service.changer_statut_etablissement(
        db, etab=etab, nouveau_statut=nouveau_statut.upper(), ctx=ctx
    )


@routeur.get("/{id_etablissement}/parametres", response_model=list[ParametreEtablissementLecture])
def lister_parametres(
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("etablissement.lire")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    _, etab = acces
    return service.lister_parametres_etablissement(db, id_etablissement=etab.id)


@routeur.put("/{id_etablissement}/parametres", response_model=ParametreEtablissementLecture)
def definir_parametre(
    donnees: ParametreEtablissementRequete,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("etablissement.parametres")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service.definir_parametre_etablissement(db, etab=etab, donnees=donnees, ctx=ctx)
