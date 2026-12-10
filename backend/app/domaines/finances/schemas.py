"""Schémas Pydantic du domaine Finances (EF-FIN-007, EF-FIN-008, RG-020 à 022)."""

from datetime import date, datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.commun.schemas import SchemaEntree


class CaisseCreation(SchemaEntree):
    nom: str = Field(..., min_length=2, max_length=120)


class OuvertureCaisseRequete(SchemaEntree):
    solde_ouverture_htg: Decimal = Field(
        default=Decimal("0.00"), ge=Decimal("0.00"), max_digits=18, decimal_places=2
    )


class MouvementCaisseCreation(SchemaEntree):
    type_mouvement: str = Field(..., pattern="^(ENCAISSEMENT|DECAISSEMENT|CORRECTION)$")
    sens: str = Field(..., pattern="^(ENTREE|SORTIE)$")
    montant_htg: Decimal = Field(..., gt=Decimal("0.00"), max_digits=18, decimal_places=2)
    motif: str = Field(..., min_length=3)
    id_mouvement_origine: UUID | None = None


class ClotureCaisseRequete(SchemaEntree):
    montant_compte_htg: Decimal = Field(
        ..., ge=Decimal("0.00"), max_digits=18, decimal_places=2
    )
    commentaire_ecart: str | None = None


class CaisseLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    id_etablissement: UUID
    code: str
    nom: str
    statut: str
    solde_ouverture_htg: Decimal
    solde_theorique_htg: Decimal
    ouverte_le: datetime | None


class MouvementCaisseLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    id_caisse: UUID
    type_mouvement: str
    sens: str
    montant_htg: Decimal
    devise: str
    motif: str
    id_mouvement_origine: UUID | None
    cree_par: UUID
    cree_le: datetime


class ClotureCaisseLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    id_etablissement: UUID
    id_caisse: UUID
    solde_ouverture_htg: Decimal
    total_entrees_htg: Decimal
    total_sorties_htg: Decimal
    solde_theorique_htg: Decimal
    montant_compte_htg: Decimal
    ecart_htg: Decimal
    commentaire_ecart: str | None
    statut: str
    soumise_le: datetime
    validee_le: datetime | None


class DepenseCreation(SchemaEntree):
    id_caisse: UUID | None = None
    categorie: str = Field(..., min_length=2, max_length=80)
    montant_htg: Decimal = Field(..., gt=Decimal("0.00"), max_digits=18, decimal_places=2)
    date_depense: date
    motif: str = Field(..., min_length=3)
    fournisseur: str | None = Field(default=None, max_length=150)
    reference_piece: str | None = Field(default=None, max_length=80)
    id_piece_justificative: UUID | None = None


class DepenseLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    id_etablissement: UUID
    id_caisse: UUID | None
    categorie: str
    montant_htg: Decimal
    devise: str
    date_depense: date
    motif: str
    fournisseur: str | None
    reference_piece: str | None
    id_piece_justificative: UUID | None
    cree_le: datetime
