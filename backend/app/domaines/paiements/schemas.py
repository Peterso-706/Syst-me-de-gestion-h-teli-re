"""Schémas Pydantic du domaine Paiements et Remboursements (EF-FIN-003 à 006, 010)."""

from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.commun.schemas import SchemaEntree


class PaiementCreation(SchemaEntree):
    id_facture: UUID
    id_caisse: UUID | None = None
    moyen: str = Field(..., pattern="^(ESPECES|CARTE|VIREMENT|MOBILE_MONEY|CHEQUE)$")
    montant_htg: Decimal = Field(..., gt=Decimal("0.00"), max_digits=18, decimal_places=2)
    statut: str = Field(default="CONFIRME", pattern="^(EN_ATTENTE|CONFIRME)$")
    cle_idempotence: str | None = Field(default=None, max_length=120)
    notes: str | None = None


class PaiementLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    id_etablissement: UUID
    id_facture: UUID
    id_caisse: UUID | None
    reference: str
    moyen: str
    statut: str
    montant_htg: Decimal
    devise: str
    date_paiement: datetime
    numero_recu: str | None
    notes: str | None


class RecuPaiementLecture(BaseModel):
    numero_recu: str
    reference_paiement: str
    numero_facture: str
    montant_htg: Decimal
    devise: str = "HTG"
    moyen: str
    date_paiement: datetime
    etablissement_nom: str


class RemboursementCreation(SchemaEntree):
    id_paiement_origine: UUID
    id_caisse: UUID | None = None
    montant_htg: Decimal = Field(..., gt=Decimal("0.00"), max_digits=18, decimal_places=2)
    motif: str = Field(..., min_length=3)
    cle_idempotence: str | None = Field(default=None, max_length=120)


class RemboursementLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    id_etablissement: UUID
    id_paiement_origine: UUID
    reference: str
    montant_htg: Decimal
    devise: str
    motif: str
    statut: str
    date_remboursement: datetime
