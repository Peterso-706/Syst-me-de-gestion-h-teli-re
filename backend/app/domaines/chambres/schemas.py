"""Schémas Pydantic du domaine Hébergement (EF-CHB-001 à 007)."""

from datetime import date, datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.commun.schemas import SchemaEntree


class CategorieChambreCreation(SchemaEntree):
    nom: str = Field(..., min_length=2, max_length=150)
    description: str | None = None
    capacite_adultes: int = Field(default=2, ge=1, le=20)
    capacite_enfants: int = Field(default=0, ge=0, le=20)
    capacite_max: int = Field(default=2, ge=1, le=20)
    superficie_m2: int | None = Field(default=None, ge=1)
    tarif_base_htg: Decimal = Field(
        ..., ge=Decimal("0.00"), max_digits=18, decimal_places=2
    )
    tarif_base_heure_htg: Decimal | None = Field(
        default=None, ge=Decimal("0.00"), max_digits=18, decimal_places=2
    )
    publiee: bool = True

    @model_validator(mode="after")
    def valider_capacite_totale(self) -> "CategorieChambreCreation":
        if self.capacite_adultes + self.capacite_enfants > self.capacite_max:
            raise ValueError(
                "La capacité maximale doit couvrir les capacités adultes et enfants."
            )
        return self


class CategorieChambreMiseAJour(SchemaEntree):
    nom: str | None = Field(default=None, min_length=2, max_length=150)
    description: str | None = None
    capacite_adultes: int | None = Field(default=None, ge=1, le=20)
    capacite_enfants: int | None = Field(default=None, ge=0, le=20)
    capacite_max: int | None = Field(default=None, ge=1, le=20)
    superficie_m2: int | None = Field(default=None, ge=1)
    tarif_base_htg: Decimal | None = Field(
        default=None, ge=Decimal("0.00"), max_digits=18, decimal_places=2
    )
    tarif_base_heure_htg: Decimal | None = Field(
        default=None, ge=Decimal("0.00"), max_digits=18, decimal_places=2
    )
    publiee: bool | None = None
    actif: bool | None = None

    @model_validator(mode="after")
    def valider_capacite_totale(self) -> "CategorieChambreMiseAJour":
        champs_capacite = {
            "capacite_adultes": self.capacite_adultes,
            "capacite_enfants": self.capacite_enfants,
            "capacite_max": self.capacite_max,
        }
        if any(
            champ in self.model_fields_set and valeur is None
            for champ, valeur in champs_capacite.items()
        ):
            raise ValueError("Les capacités ne peuvent pas être nulles.")
        if (
            self.capacite_adultes is not None
            and self.capacite_enfants is not None
            and self.capacite_max is not None
            and self.capacite_adultes + self.capacite_enfants > self.capacite_max
        ):
            raise ValueError(
                "La capacité maximale doit couvrir les capacités adultes et enfants."
            )
        return self


class CategorieChambreLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    id_etablissement: UUID
    code: str
    nom: str
    description: str | None
    capacite_adultes: int
    capacite_enfants: int
    capacite_max: int
    superficie_m2: int | None
    tarif_base_htg: Decimal
    tarif_base_heure_htg: Decimal | None
    publiee: bool
    actif: bool


class EquipementCreation(SchemaEntree):
    nom: str = Field(..., min_length=2, max_length=120)
    description: str | None = None
    publiable: bool = True


class EquipementMiseAJour(SchemaEntree):
    nom: str | None = Field(default=None, min_length=2, max_length=120)
    description: str | None = None
    publiable: bool | None = None


class EquipementLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    id_etablissement: UUID
    code: str
    nom: str
    description: str | None
    publiable: bool


class ChambreCreation(SchemaEntree):
    id_categorie: UUID
    etage: str | None = Field(default=None, max_length=20)
    statut_commercial: str = Field(
        default="DISPONIBLE", pattern="^(DISPONIBLE|BLOQUEE|HORS_SERVICE)$"
    )
    etat_operationnel: str = Field(
        default="PROPRE",
        pattern="^(PROPRE|A_NETTOYER|EN_NETTOYAGE|EN_INSPECTION|OCCUPEE|MAINTENANCE)$",
    )
    notes: str | None = None


class ChambreMiseAJour(SchemaEntree):
    id_categorie: UUID | None = None
    etage: str | None = Field(default=None, max_length=20)
    notes: str | None = None
    actif: bool | None = None


class ChambreStatutMiseAJour(SchemaEntree):
    statut_commercial: str | None = Field(
        default=None, pattern="^(DISPONIBLE|BLOQUEE|HORS_SERVICE)$"
    )
    etat_operationnel: str | None = Field(
        default=None,
        pattern="^(PROPRE|A_NETTOYER|EN_NETTOYAGE|EN_INSPECTION|OCCUPEE|MAINTENANCE)$",
    )
    motif: str | None = None


class ChambreLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    id_etablissement: UUID
    id_categorie: UUID
    numero: str
    etage: str | None
    statut_commercial: str
    etat_operationnel: str
    notes: str | None
    actif: bool


class TarifCreation(SchemaEntree):
    id_categorie: UUID
    nom: str = Field(..., min_length=2, max_length=120)
    date_debut: date
    date_fin: date
    prix_nuit_htg: Decimal = Field(..., ge=Decimal("0.00"), max_digits=18, decimal_places=2)
    prix_heure_htg: Decimal | None = Field(
        default=None, ge=Decimal("0.00"), max_digits=18, decimal_places=2
    )
    priorite: int = Field(default=1, ge=1, le=100)

    @model_validator(mode="after")
    def valider_dates(self) -> "TarifCreation":
        if self.date_fin <= self.date_debut:
            raise ValueError("La date de fin doit être strictement postérieure à la date de début.")
        return self


class TarifMiseAJour(SchemaEntree):
    nom: str | None = Field(default=None, min_length=2, max_length=120)
    date_debut: date | None = None
    date_fin: date | None = None
    prix_nuit_htg: Decimal | None = Field(
        default=None, ge=Decimal("0.00"), max_digits=18, decimal_places=2
    )
    prix_heure_htg: Decimal | None = Field(
        default=None, ge=Decimal("0.00"), max_digits=18, decimal_places=2
    )
    priorite: int | None = Field(default=None, ge=1, le=100)
    actif: bool | None = None


class TarifLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    id_etablissement: UUID
    id_categorie: UUID
    nom: str
    date_debut: date
    date_fin: date
    prix_nuit_htg: Decimal
    prix_heure_htg: Decimal | None
    priorite: int
    actif: bool


class BlocageChambreCreation(SchemaEntree):
    id_chambre: UUID
    date_debut: date
    date_fin: date
    motif: str = Field(..., min_length=3)

    @model_validator(mode="after")
    def valider_dates(self) -> "BlocageChambreCreation":
        if self.date_fin <= self.date_debut:
            raise ValueError("La date de fin doit être strictement postérieure à la date de début.")
        return self


class BlocageChambreMiseAJour(SchemaEntree):
    date_debut: date | None = None
    date_fin: date | None = None
    motif: str | None = Field(default=None, min_length=3)
    actif: bool | None = None


class BlocageChambreLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    id_etablissement: UUID
    id_chambre: UUID
    date_debut: date
    date_fin: date
    motif: str
    actif: bool
    cree_le: datetime


class DisponibiliteChambreReponse(BaseModel):
    id_chambre: UUID
    numero: str
    id_categorie: UUID
    nom_categorie: str
    capacite_max: int
    tarif_moyen_nuit_htg: Decimal | None = None
    tarif_heure_htg: Decimal | None = None
    montant_total_htg: Decimal
    nb_nuits: int
    nb_heures: int | None = None
    mode_sejour: str = "JOUR"
    devise: str = "HTG"
