"""Routes publiques pour les visiteurs et clients (/api/v1/public, EF-PUB-001 à 006, CU-02)."""

from datetime import date, datetime, timedelta
from decimal import Decimal
from uuid import UUID
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, Query, status
from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.base_donnees.modeles.clients import Client
from app.base_donnees.modeles.hebergement import CategorieChambre, Equipement
from app.base_donnees.modeles.organisation import Etablissement
from app.base_donnees.modeles.reservations import Reservation
from app.commun.exceptions import ErreurRessourceIntrouvable, ErreurValidation
from app.commun.schemas import SchemaEntree, Telephone
from app.commun.taux_limite import verifier_limite_debit_public
from app.configuration.base_donnees import obtenir_session_bd
from app.domaines.chambres.schemas import DisponibiliteChambreReponse
from app.domaines.chambres.service import rechercher_chambres_disponibles
from app.domaines.clients.schemas import ClientCreation
from app.domaines.clients.service import creer_client
from app.domaines.reservations.schemas import OccupantSaisie, ReservationCreation
from app.domaines.reservations.service import creer_reservation
from app.services_externes.courriel import envoyer_notification_reservation

routeur = APIRouter(
    prefix="/public",
    tags=["Public"],
    dependencies=[Depends(verifier_limite_debit_public)],
)


class EtablissementPublicLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    code: str
    nom: str
    adresse: str
    ville: str | None
    pays: str
    telephone: str | None
    email: str | None
    fuseau_horaire: str
    description_publique: str | None
    politique_annulation: str | None
    heure_arrivee_defaut: str
    heure_depart_defaut: str


class CategoriePubliqueLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    code: str
    nom: str
    description: str | None
    capacite_adultes: int
    capacite_enfants: int
    capacite_max: int
    superficie_m2: int | None
    tarif_base_htg: Decimal
    tarif_base_heure_htg: Decimal | None


class DemandeReservationPublique(SchemaEntree):
    id_etablissement: UUID
    ids_chambres: list[UUID] = Field(..., min_length=1)
    date_arrivee: date
    date_depart: date
    mode_sejour: str = Field(default="JOUR", pattern="^(JOUR|HEURE)$")
    date_heure_arrivee: datetime | None = None
    date_heure_depart: datetime | None = None
    nb_adultes: int = Field(default=1, ge=1, le=20)
    nb_enfants: int = Field(default=0, ge=0, le=20)
    nom: str = Field(..., min_length=1, max_length=120)
    prenom: str = Field(..., min_length=1, max_length=120)
    email: EmailStr
    telephone: Telephone
    occupants: list[OccupantSaisie] = Field(default_factory=list)
    notes_client: str | None = None
    conditions_acceptees: bool = True

    @model_validator(mode="after")
    def valider(self) -> "DemandeReservationPublique":
        if not self.conditions_acceptees:
            raise ValueError("Vous devez accepter les conditions de réservation.")
        if self.mode_sejour == "JOUR" and self.date_depart <= self.date_arrivee:
            raise ValueError("La date de départ doit être strictement postérieure à la date d'arrivée.")
        if self.mode_sejour == "HEURE":
            if self.date_heure_arrivee is None or self.date_heure_depart is None:
                raise ValueError("Les dates et heures sont obligatoires pour une réservation à l'heure.")
            if (self.date_heure_arrivee.tzinfo is None) != (
                self.date_heure_depart.tzinfo is None
            ):
                raise ValueError("Les deux heures doivent utiliser le même fuseau horaire.")
            if self.date_heure_depart <= self.date_heure_arrivee:
                raise ValueError("L'heure de départ doit être postérieure à l'heure d'arrivée.")
            if (
                self.date_heure_depart - self.date_heure_arrivee
            ).total_seconds() < 3600:
                raise ValueError("Un séjour à l'heure doit durer au moins une heure.")
        return self


class SuiviReservationPublicReponse(BaseModel):
    reference: str
    statut: str
    etablissement_nom: str
    date_arrivee: date
    date_depart: date
    mode_sejour: str = "JOUR"
    date_heure_arrivee: datetime | None = None
    date_heure_depart: datetime | None = None
    montant_total_htg: Decimal
    devise: str = "HTG"
    message_statut: str


@routeur.get("/etablissements", response_model=list[EtablissementPublicLecture])
def lister_etablissements_publics(
    db: Session = Depends(obtenir_session_bd),
) -> list[Etablissement]:
    etab = db.scalar(
        select(Etablissement)
        .where(Etablissement.statut == "ACTIF", Etablissement.publie.is_(True))
        .order_by(Etablissement.nom)
        .limit(1)
    )
    return [etab] if etab else []


@routeur.get("/etablissements/{id_etablissement}")
def obtenir_detail_etablissement_public(
    id_etablissement: UUID,
    db: Session = Depends(obtenir_session_bd),
) -> dict:
    etab = db.get(Etablissement, id_etablissement)
    if not etab or etab.statut != "ACTIF" or not etab.publie:
        raise ErreurRessourceIntrouvable("Établissement introuvable.")

    categories = list(
        db.scalars(
            select(CategorieChambre)
            .where(
                CategorieChambre.id_etablissement == etab.id,
                CategorieChambre.actif.is_(True),
                CategorieChambre.publiee.is_(True),
            )
            .order_by(CategorieChambre.tarif_base_htg)
        ).all()
    )
    equipements = list(
        db.scalars(
            select(Equipement)
            .where(
                Equipement.id_etablissement == etab.id,
                Equipement.publiable.is_(True),
            )
            .order_by(Equipement.nom)
        ).all()
    )
    return {
        "etablissement": EtablissementPublicLecture.model_validate(etab),
        "categories": [CategoriePubliqueLecture.model_validate(c) for c in categories],
        "equipements": [{"id": str(e.id), "nom": e.nom, "description": e.description} for e in equipements],
        "devise": "HTG",
    }


@routeur.get("/disponibilites", response_model=list[DisponibiliteChambreReponse])
def rechercher_disponibilites_publiques(
    id_etablissement: UUID,
    date_arrivee: date,
    date_depart: date,
    nb_occupants: int = Query(default=1, ge=1, le=20),
    id_categorie: UUID | None = None,
    mode_sejour: str = Query(default="JOUR", pattern="^(JOUR|HEURE)$"),
    date_heure_arrivee: datetime | None = None,
    date_heure_depart: datetime | None = None,
    db: Session = Depends(obtenir_session_bd),
) -> list[DisponibiliteChambreReponse]:
    etab = db.get(Etablissement, id_etablissement)
    if not etab or etab.statut != "ACTIF" or not etab.publie:
        raise ErreurRessourceIntrouvable("Établissement introuvable ou indisponible.")

    date_debut_occupation = date_arrivee
    date_fin_occupation = date_depart
    if mode_sejour == "HEURE":
        if (
            date_heure_arrivee is None
            or date_heure_depart is None
            or date_heure_depart <= date_heure_arrivee
        ):
            raise ErreurValidation("La période du séjour à l'heure est invalide.")
        fuseau = ZoneInfo(etab.fuseau_horaire)
        arrivee_locale = (
            date_heure_arrivee.replace(tzinfo=fuseau)
            if date_heure_arrivee.tzinfo is None
            else date_heure_arrivee.astimezone(fuseau)
        )
        depart_locale = (
            date_heure_depart.replace(tzinfo=fuseau)
            if date_heure_depart.tzinfo is None
            else date_heure_depart.astimezone(fuseau)
        )
        if (depart_locale - arrivee_locale).total_seconds() < 3600:
            raise ErreurValidation("Un séjour à l'heure doit durer au moins une heure.")
        date_debut_occupation = arrivee_locale.date()
        date_fin_occupation = max(
            depart_locale.date(), date_debut_occupation + timedelta(days=1)
        )
    return rechercher_chambres_disponibles(
        db,
        id_etablissement=etab.id,
        date_arrivee=date_debut_occupation,
        date_depart=date_fin_occupation,
        capacite_min=nb_occupants,
        id_categorie=id_categorie,
        uniquement_publiees=True,
        mode_sejour=mode_sejour,
        date_heure_arrivee=date_heure_arrivee,
        date_heure_depart=date_heure_depart,
    )


@routeur.post(
    "/reservations",
    response_model=SuiviReservationPublicReponse,
    status_code=status.HTTP_201_CREATED,
)
def creer_reservation_publique(
    donnees: DemandeReservationPublique,
    db: Session = Depends(obtenir_session_bd),
) -> SuiviReservationPublicReponse:
    etab = db.get(Etablissement, donnees.id_etablissement)
    if not etab or etab.statut != "ACTIF" or not etab.publie:
        raise ErreurValidation("Cet établissement n'accepte pas les réservations en ligne.")

    client, _ = creer_client(
        db,
        id_etablissement=etab.id,
        donnees=ClientCreation(
            nom=donnees.nom,
            prenom=donnees.prenom,
            email=donnees.email,
            telephone=donnees.telephone,
        ),
    )

    reservation = creer_reservation(
        db,
        etab=etab,
        donnees=ReservationCreation(
            id_client=client.id,
            ids_chambres=donnees.ids_chambres,
            date_arrivee=donnees.date_arrivee,
            date_depart=donnees.date_depart,
            mode_sejour=donnees.mode_sejour,
            date_heure_arrivee=donnees.date_heure_arrivee,
            date_heure_depart=donnees.date_heure_depart,
            nb_adultes=donnees.nb_adultes,
            nb_enfants=donnees.nb_enfants,
            canal="PUBLIC",
            statut_initial="EN_ATTENTE",
            notes_client=donnees.notes_client,
            occupants=donnees.occupants,
        ),
    )

    envoyer_notification_reservation(
        db,
        id_etablissement=etab.id,
        id_reservation=reservation.id,
        destinataire=donnees.email,
        reference=reservation.reference,
        statut_reel=reservation.statut,
        nom_hotel=etab.nom,
        date_arrivee=reservation.date_arrivee.isoformat(),
        date_depart=reservation.date_depart.isoformat(),
        montant_total_htg=str(reservation.montant_total_htg),
    )
    db.commit()

    return SuiviReservationPublicReponse(
        reference=reservation.reference,
        statut=reservation.statut,
        etablissement_nom=etab.nom,
        date_arrivee=reservation.date_arrivee,
        date_depart=reservation.date_depart,
        mode_sejour=reservation.mode_sejour,
        date_heure_arrivee=reservation.date_heure_arrivee,
        date_heure_depart=reservation.date_heure_depart,
        montant_total_htg=reservation.montant_total_htg,
        devise="HTG",
        message_statut=(
            "Demande de réservation enregistrée en attente de validation ou d'acompte."
        ),
    )


@routeur.get("/reservations/{reference}", response_model=SuiviReservationPublicReponse)
def suivre_reservation_publique(
    reference: str,
    email: EmailStr,
    db: Session = Depends(obtenir_session_bd),
) -> SuiviReservationPublicReponse:
    """Permet le suivi sécurisé sans révéler les données d'un autre client (EF-PUB-006)."""
    res = db.scalar(
        select(Reservation)
        .options(joinedload(Reservation.chambres_reservees))
        .where(Reservation.reference == reference.strip())
    )
    if not res:
        raise ErreurRessourceIntrouvable("Aucune réservation correspondante trouvée.")

    client = db.get(Client, res.id_client)
    if not client or not client.email or client.email.lower() != email.strip().lower():
        raise ErreurRessourceIntrouvable("Aucune réservation correspondante trouvée.")

    etab = db.get(Etablissement, res.id_etablissement)
    return SuiviReservationPublicReponse(
        reference=res.reference,
        statut=res.statut,
        etablissement_nom=etab.nom if etab else "-",
        date_arrivee=res.date_arrivee,
        date_depart=res.date_depart,
        mode_sejour=res.mode_sejour,
        date_heure_arrivee=res.date_heure_arrivee,
        date_heure_depart=res.date_heure_depart,
        montant_total_htg=res.montant_total_htg,
        devise=res.devise,
        message_statut=f"Statut actuel de votre réservation : {res.statut}.",
    )
