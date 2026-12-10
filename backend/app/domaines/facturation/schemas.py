"""Schémas Pydantic du domaine Facturation (EF-FIN-001, EF-FIN-002, EF-FIN-009)."""

from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.commun.schemas import SchemaEntree


class ConfigurationFiscaleCreation(SchemaEntree):
    nom: str = Field(..., min_length=2, max_length=120)
    taux: Decimal = Field(
        ..., ge=Decimal("0.0000"), le=Decimal("1.0000"), max_digits=7, decimal_places=4
    )
    description: str | None = None


class ConfigurationFiscaleMiseAJour(SchemaEntree):
    nom: str | None = Field(default=None, min_length=2, max_length=120)
    taux: Decimal | None = Field(
        default=None,
        ge=Decimal("0.0000"),
        le=Decimal("1.0000"),
        max_digits=7,
        decimal_places=4,
    )
    actif: bool | None = None
    description: str | None = None


class ConfigurationFiscaleLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    id_etablissement: UUID
    code: str
    nom: str
    taux: Decimal
    actif: bool
    description: str | None


class LigneFactureSaisie(SchemaEntree):
    description: str = Field(..., min_length=1, max_length=255)
    quantite: Decimal = Field(
        default=Decimal("1.00"), gt=Decimal("0"), max_digits=12, decimal_places=2
    )
    prix_unitaire_htg: Decimal = Field(
        ..., ge=Decimal("0.00"), max_digits=18, decimal_places=2
    )
    remise_htg: Decimal = Field(
        default=Decimal("0.00"),
        ge=Decimal("0.00"),
        max_digits=18,
        decimal_places=2,
    )
    taux_taxe: Decimal = Field(
        default=Decimal("0.0000"),
        ge=Decimal("0.0000"),
        le=Decimal("1.0000"),
        max_digits=7,
        decimal_places=4,
    )


class FactureCreation(SchemaEntree):
    id_client: UUID
    id_reservation: UUID | None = None
    id_sejour: UUID | None = None
    lignes: list[LigneFactureSaisie] = Field(..., min_length=1)
    notes: str | None = None


class LigneFactureLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    description: str
    quantite: Decimal
    prix_unitaire_htg: Decimal
    remise_htg: Decimal
    taux_taxe: Decimal
    montant_taxes_htg: Decimal
    montant_total_htg: Decimal


class FactureLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    id_etablissement: UUID
    id_client: UUID
    id_reservation: UUID | None
    id_sejour: UUID | None
    numero: str
    date_emission: datetime
    statut: str
    montant_ht_htg: Decimal
    montant_remise_htg: Decimal
    montant_taxes_htg: Decimal
    montant_total_htg: Decimal
    devise: str
    notes: str | None
    lignes: list[LigneFactureLecture] = Field(default_factory=list)


class FactureDetailReponse(BaseModel):
    facture: FactureLecture
    total_paye_confirme_htg: Decimal
    total_notes_credit_htg: Decimal
    solde_restant_htg: Decimal


class NoteCreditCreation(SchemaEntree):
    motif: str = Field(..., min_length=3)
    montant_htg: Decimal = Field(..., gt=Decimal("0.00"), max_digits=18, decimal_places=2)


class NoteCreditLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    id_etablissement: UUID
    id_facture_origine: UUID
    numero: str
    motif: str
    montant_htg: Decimal
    devise: str
    date_emission: datetime
