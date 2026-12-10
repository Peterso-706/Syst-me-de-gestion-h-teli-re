"""Routes d'administration de l'hébergement : catégories, chambres, tarifs, blocages et disponibilités."""

from datetime import date, datetime, timedelta
from uuid import UUID
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.base_donnees.modeles.hebergement import (
    BlocageChambre,
    CategorieChambre,
    Chambre,
    Equipement,
    Tarif,
)
from app.base_donnees.modeles.organisation import Etablissement
from app.commun.contexte import ContexteUtilisateur
from app.commun.exceptions import ErreurValidation
from app.commun.permissions import (
    exiger_permission_etablissement,
    exiger_une_permission_etablissement,
)
from app.commun.reponses import ReponseMessage
from app.configuration.base_donnees import obtenir_session_bd
from app.domaines.chambres import service
from app.domaines.chambres.schemas import (
    BlocageChambreCreation,
    BlocageChambreLecture,
    BlocageChambreMiseAJour,
    CategorieChambreCreation,
    CategorieChambreLecture,
    CategorieChambreMiseAJour,
    ChambreCreation,
    ChambreLecture,
    ChambreMiseAJour,
    ChambreStatutMiseAJour,
    DisponibiliteChambreReponse,
    EquipementCreation,
    EquipementLecture,
    EquipementMiseAJour,
    TarifCreation,
    TarifLecture,
    TarifMiseAJour,
)

routeur = APIRouter(
    prefix="/admin/etablissements/{id_etablissement}/hebergement",
    tags=["Administration — Hébergement"],
)


@routeur.get("/categories", response_model=list[CategorieChambreLecture])
def lister_categories(
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("chambre.lire")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    _, etab = acces
    return list(
        db.scalars(
            select(CategorieChambre)
            .where(CategorieChambre.id_etablissement == etab.id)
            .order_by(CategorieChambre.nom)
        ).all()
    )


@routeur.post("/categories", response_model=CategorieChambreLecture, status_code=status.HTTP_201_CREATED)
def creer_categorie(
    donnees: CategorieChambreCreation,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("chambre.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service.creer_categorie(db, id_etablissement=etab.id, donnees=donnees, ctx=ctx)


@routeur.patch("/categories/{id_categorie}", response_model=CategorieChambreLecture)
def modifier_categorie(
    id_categorie: UUID,
    donnees: CategorieChambreMiseAJour,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("chambre.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service.modifier_categorie(
        db, id_etablissement=etab.id, id_categorie=id_categorie, donnees=donnees, ctx=ctx
    )


@routeur.get("/equipements", response_model=list[EquipementLecture])
def lister_equipements(
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("chambre.lire")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    _, etab = acces
    return list(
        db.scalars(
            select(Equipement).where(Equipement.id_etablissement == etab.id).order_by(Equipement.nom)
        ).all()
    )


@routeur.post("/equipements", response_model=EquipementLecture, status_code=status.HTTP_201_CREATED)
def creer_equipement(
    donnees: EquipementCreation,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("chambre.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    _, etab = acces
    return service.creer_equipement(db, id_etablissement=etab.id, donnees=donnees)


@routeur.patch("/equipements/{id_equipement}", response_model=EquipementLecture)
def modifier_equipement(
    id_equipement: UUID,
    donnees: EquipementMiseAJour,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("chambre.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    _, etab = acces
    return service.modifier_equipement(
        db, id_etablissement=etab.id, id_equipement=id_equipement, donnees=donnees
    )


@routeur.post("/chambres/{id_chambre}/equipements/{id_equipement}", response_model=ReponseMessage)
def associer_equipement(
    id_chambre: UUID,
    id_equipement: UUID,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("chambre.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
) -> ReponseMessage:
    _, etab = acces
    service.associer_equipement_chambre(
        db, id_etablissement=etab.id, id_chambre=id_chambre, id_equipement=id_equipement
    )
    return ReponseMessage(message="Équipement associé à la chambre.")


@routeur.get("/chambres", response_model=list[ChambreLecture])
def lister_chambres(
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("chambre.lire")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    _, etab = acces
    return list(
        db.scalars(
            select(Chambre).where(Chambre.id_etablissement == etab.id).order_by(Chambre.numero)
        ).all()
    )


@routeur.post("/chambres", response_model=ChambreLecture, status_code=status.HTTP_201_CREATED)
def creer_chambre(
    donnees: ChambreCreation,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("chambre.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service.creer_chambre(db, id_etablissement=etab.id, donnees=donnees, ctx=ctx)


@routeur.patch("/chambres/{id_chambre}", response_model=ChambreLecture)
def modifier_chambre(
    id_chambre: UUID,
    donnees: ChambreMiseAJour,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("chambre.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service.modifier_chambre(
        db, id_etablissement=etab.id, id_chambre=id_chambre, donnees=donnees, ctx=ctx
    )


@routeur.patch("/chambres/{id_chambre}/statut", response_model=ChambreLecture)
def changer_statut_chambre(
    id_chambre: UUID,
    donnees: ChambreStatutMiseAJour,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_une_permission_etablissement("chambre.etat_operationnel", "chambre.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service.changer_statut_chambre(
        db, id_etablissement=etab.id, id_chambre=id_chambre, donnees=donnees, ctx=ctx
    )


@routeur.post("/tarifs", response_model=TarifLecture, status_code=status.HTTP_201_CREATED)
def creer_tarif(
    donnees: TarifCreation,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("chambre.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service.creer_tarif(db, id_etablissement=etab.id, donnees=donnees, ctx=ctx)


@routeur.get("/tarifs", response_model=list[TarifLecture])
def lister_tarifs(
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("chambre.lire")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    _, etab = acces
    return list(
        db.scalars(select(Tarif).where(Tarif.id_etablissement == etab.id).order_by(Tarif.date_debut)).all()
    )


@routeur.patch("/tarifs/{id_tarif}", response_model=TarifLecture)
def modifier_tarif(
    id_tarif: UUID,
    donnees: TarifMiseAJour,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("chambre.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service.modifier_tarif(
        db, id_etablissement=etab.id, id_tarif=id_tarif, donnees=donnees, ctx=ctx
    )


@routeur.get("/blocages", response_model=list[BlocageChambreLecture])
def lister_blocages(
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("chambre.lire")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    _, etab = acces
    return list(
        db.scalars(
            select(BlocageChambre)
            .where(BlocageChambre.id_etablissement == etab.id)
            .order_by(BlocageChambre.date_debut.desc())
        ).all()
    )


@routeur.post("/blocages", response_model=BlocageChambreLecture, status_code=status.HTTP_201_CREATED)
def creer_blocage(
    donnees: BlocageChambreCreation,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("chambre.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service.creer_blocage_chambre(db, id_etablissement=etab.id, donnees=donnees, ctx=ctx)


@routeur.patch("/blocages/{id_blocage}", response_model=BlocageChambreLecture)
def modifier_blocage(
    id_blocage: UUID,
    donnees: BlocageChambreMiseAJour,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("chambre.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service.modifier_blocage_chambre(
        db, id_etablissement=etab.id, id_blocage=id_blocage, donnees=donnees, ctx=ctx
    )


@routeur.get("/disponibilites", response_model=list[DisponibiliteChambreReponse])
def consulter_disponibilites(
    date_arrivee: date | None = None,
    date_depart: date | None = None,
    capacite_min: int = Query(default=1, ge=1, le=20),
    id_categorie: UUID | None = None,
    mode_sejour: str = Query(default="JOUR", pattern="^(JOUR|HEURE)$"),
    date_heure_arrivee: datetime | None = None,
    date_heure_depart: datetime | None = None,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("chambre.lire")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    _, etab = acces
    if mode_sejour == "HEURE":
        if (
            date_heure_arrivee is None
            or date_heure_depart is None
            or date_heure_depart <= date_heure_arrivee
        ):
            raise ErreurValidation("La période du séjour à l'heure est invalide.")
        fuseau = ZoneInfo(etab.fuseau_horaire)

        def locale(value: datetime) -> datetime:
            return (
                value.replace(tzinfo=fuseau)
                if value.tzinfo is None
                else value.astimezone(fuseau)
            )

        debut = locale(date_heure_arrivee)
        fin = locale(date_heure_depart)
        if (fin - debut).total_seconds() < 3600:
            raise ErreurValidation("Un séjour à l'heure doit durer au moins une heure.")
        date_arrivee = debut.date()
        date_depart = max(fin.date(), date_arrivee + timedelta(days=1))
    elif date_arrivee is None or date_depart is None:
        raise ErreurValidation("Les dates d'arrivée et de départ sont obligatoires.")
    if date_arrivee is None or date_depart is None:
        raise ErreurValidation("La période demandée est invalide.")
    return service.rechercher_chambres_disponibles(
        db,
        id_etablissement=etab.id,
        date_arrivee=date_arrivee,
        date_depart=date_depart,
        capacite_min=capacite_min,
        id_categorie=id_categorie,
        mode_sejour=mode_sejour,
        date_heure_arrivee=date_heure_arrivee,
        date_heure_depart=date_heure_depart,
    )
