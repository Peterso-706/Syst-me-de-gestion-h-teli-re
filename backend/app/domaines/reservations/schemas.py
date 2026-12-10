"""Schémas Pydantic du domaine Réservations (EF-RES-003 à 011)."""

from datetime import date, datetime
from decimal import Decimal
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.commun.schemas import SchemaEntree, Telephone


class OccupantSaisie(SchemaEntree):
    nom: str = Field(..., min_length=1, max_length=120)
    prenom: str = Field(..., min_length=1, max_length=120)
    telephone: Telephone | None = None
    est_enfant: bool = False
    type_piece: str | None = Field(default=None, max_length=40)
    numero_piece: str | None = Field(default=None, max_length=80)
    est_principal: bool = False


class OccupantVerification(SchemaEntree):
    type_piece: str = Field(..., min_length=2, max_length=40)
    numero_piece: str = Field(..., min_length=2, max_length=80)
    identite_verifiee: bool


class OccupantLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    nom: str
    prenom: str
    telephone: str | None
    est_enfant: bool
    type_piece: str | None
    numero_piece: str | None
    est_principal: bool
    identite_verifiee: bool


class ReservationCreation(SchemaEntree):
    id_client: UUID
    ids_chambres: list[UUID] = Field(..., min_length=1)
    date_arrivee: date
    date_depart: date
    mode_sejour: str = Field(default="JOUR", pattern="^(JOUR|HEURE)$")
    date_heure_arrivee: datetime | None = None
    date_heure_depart: datetime | None = None
    nb_adultes: int = Field(default=1, ge=1, le=50)
    nb_enfants: int = Field(default=0, ge=0, le=50)
    canal: str = Field(default="RECEPTION", pattern="^(PUBLIC|RECEPTION|TELEPHONE)$")
    statut_initial: str = Field(default="CONFIRMEE", pattern="^(BROUILLON|EN_ATTENTE|CONFIRMEE)$")
    montant_remise_htg: Decimal = Field(
        default=Decimal("0.00"),
        ge=Decimal("0.00"),
        max_digits=18,
        decimal_places=2,
    )
    notes_client: str | None = None
    notes_internes: str | None = None
    occupants: list[OccupantSaisie] = Field(default_factory=list)

    @model_validator(mode="after")
    def valider_dates(self) -> "ReservationCreation":
        if self.mode_sejour == "JOUR" and self.date_depart <= self.date_arrivee:
            raise ValueError("La date de départ doit être strictement postérieure à la date d'arrivée.")
        if self.mode_sejour == "HEURE":
            if self.date_heure_arrivee is None or self.date_heure_depart is None:
                raise ValueError("Les dates et heures d'arrivée et de départ sont obligatoires pour un séjour à l'heure.")
            if (self.date_heure_arrivee.tzinfo is None) != (
                self.date_heure_depart.tzinfo is None
            ):
                raise ValueError("Les deux heures doivent utiliser le même fuseau horaire.")
            if self.date_heure_depart <= self.date_heure_arrivee:
                raise ValueError("L'heure de départ doit être postérieure à l'heure d'arrivée.")
            if (self.date_heure_depart - self.date_heure_arrivee).total_seconds() < 3600:
                raise ValueError("Un séjour à l'heure doit durer au moins une heure.")
        if len(set(self.ids_chambres)) != len(self.ids_chambres):
            raise ValueError("Une chambre ne peut apparaître qu'une seule fois dans la réservation.")
        return self


class ReservationModification(SchemaEntree):
    date_arrivee: date | None = None
    date_depart: date | None = None
    mode_sejour: str | None = Field(default=None, pattern="^(JOUR|HEURE)$")
    date_heure_arrivee: datetime | None = None
    date_heure_depart: datetime | None = None
    ids_chambres: list[UUID] | None = None
    nb_adultes: int | None = Field(default=None, ge=1, le=50)
    nb_enfants: int | None = Field(default=None, ge=0, le=50)
    montant_remise_htg: Decimal | None = Field(
        default=None, ge=Decimal("0.00"), max_digits=18, decimal_places=2
    )
    notes_client: str | None = None
    notes_internes: str | None = None

    @model_validator(mode="after")
    def valider_chambres_uniques(self) -> "ReservationModification":
        if self.ids_chambres is not None and len(set(self.ids_chambres)) != len(self.ids_chambres):
            raise ValueError("Une chambre ne peut apparaître qu'une seule fois dans la réservation.")
        return self


class TransitionStatutRequete(SchemaEntree):
    nouveau_statut: str = Field(
        ...,
        pattern="^(EN_ATTENTE|CONFIRMEE|EN_COURS|TERMINEE|ANNULEE|EXPIREE|NON_PRESENTE)$",
    )
    motif: str | None = None


class ChambreReserveeLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    id_chambre: UUID
    id_categorie: UUID
    date_arrivee: date
    date_depart: date
    mode_sejour: str
    date_heure_arrivee: datetime | None
    date_heure_depart: datetime | None
    tarif_nuit_htg: Decimal
    nb_nuits: int
    tarif_heure_htg: Decimal | None
    nb_heures: int | None
    sous_total_htg: Decimal
    detail_tarif_json: dict[str, Any] | None


class ReservationLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    id_etablissement: UUID
    id_client: UUID
    reference: str
    canal: str
    date_arrivee: date
    date_depart: date
    mode_sejour: str
    date_heure_arrivee: datetime | None
    date_heure_depart: datetime | None
    nb_adultes: int
    nb_enfants: int
    statut: str
    montant_ht_htg: Decimal
    montant_taxes_htg: Decimal
    montant_remise_htg: Decimal
    montant_total_htg: Decimal
    devise: str
    politique_annulation_figee: str | None
    expire_le: datetime | None
    motif_annulation: str | None
    notes_client: str | None
    cree_le: datetime
    chambres_reservees: list[ChambreReserveeLecture] = Field(default_factory=list)
