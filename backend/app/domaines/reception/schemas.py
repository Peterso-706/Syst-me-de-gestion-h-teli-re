"""Schémas Pydantic du domaine Réception (EF-REC-001 à 007)."""

from datetime import date, datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.commun.schemas import SchemaEntree


class ArriveeRequete(SchemaEntree):
    id_reservation: UUID
    id_chambre: UUID | None = None
    observations: str | None = None


class ChangementChambreRequete(SchemaEntree):
    id_nouvelle_chambre: UUID
    motif: str = Field(..., min_length=3)


class PrestationSejourCreation(SchemaEntree):
    libelle: str = Field(..., min_length=2, max_length=200)
    quantite: Decimal = Field(
        default=Decimal("1.00"), gt=Decimal("0"), max_digits=12, decimal_places=2
    )
    prix_unitaire_htg: Decimal = Field(
        ..., ge=Decimal("0.00"), max_digits=18, decimal_places=2
    )


class DepartRequete(SchemaEntree):
    observations: str | None = None
    autoriser_solde_ouvert: bool = False


class SejourLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    id_etablissement: UUID
    id_reservation: UUID
    id_client: UUID
    id_chambre_actuelle: UUID
    statut: str
    date_arrivee_reelle: datetime
    date_depart_prevue: date
    date_depart_reelle: datetime | None
    operateur_arrivee_id: UUID
    operateur_depart_id: UUID | None
    observations: str | None


class PrestationSejourLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    id_sejour: UUID
    libelle: str
    quantite: Decimal
    prix_unitaire_htg: Decimal
    montant_total_htg: Decimal
    devise: str
    date_prestation: datetime


class DepartReponse(BaseModel):
    sejour: SejourLecture
    solde_restant_htg: Decimal
    devise: str = "HTG"
    id_tache_entretien: UUID
