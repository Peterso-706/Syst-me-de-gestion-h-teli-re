"""Schémas Pydantic pour les rapports et indicateurs (EF-RAP-001 à 004, §16)."""

from datetime import date
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel


class TableauBordEtablissement(BaseModel):
    id_etablissement: UUID
    nom_etablissement: str
    date_debut: date
    date_fin: date
    devise: str = "HTG"
    total_chambres: int
    chambres_occupees: int
    chambres_hors_service: int
    taux_occupation_pourcent: Decimal
    reservations_periode: int
    reservations_confirmees: int
    reservations_annulees: int
    sejours_actifs: int
    total_facture_htg: Decimal
    total_encaisse_htg: Decimal
    total_rembourse_htg: Decimal
    total_depenses_htg: Decimal
    alertes_stock: int


class RapportConsolideReponse(BaseModel):
    id_entreprise: UUID
    date_debut: date
    date_fin: date
    devise: str = "HTG"
    etablissements_inclus: list[UUID]
    total_chambres: int
    total_chambres_occupees: int
    taux_occupation_global_pourcent: Decimal
    total_facture_htg: Decimal
    total_encaisse_htg: Decimal
    total_rembourse_htg: Decimal
    total_depenses_htg: Decimal
    resultat_net_caisse_htg: Decimal
    details_etablissements: list[TableauBordEtablissement]
