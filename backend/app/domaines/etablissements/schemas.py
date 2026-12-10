"""Schémas Pydantic pour Établissements et Paramètres (EF-ORG-002 à 006)."""

import json
from datetime import datetime
from decimal import Decimal, InvalidOperation
from typing import NoReturn
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

from app.commun.schemas import SchemaEntree, Telephone


def _constante_json_invalide(valeur: str) -> NoReturn:
    raise ValueError(f"Constante JSON non standard : {valeur}")


class EtablissementCreation(SchemaEntree):
    id_entreprise: UUID | None = None
    nom: str = Field(..., min_length=2, max_length=200)
    adresse: str = Field(..., min_length=3)
    ville: str | None = Field(default=None, max_length=120)
    pays: str = Field(default="Haïti", max_length=100)
    telephone: Telephone | None = None
    email: EmailStr | None = None
    fuseau_horaire: str = Field(default="America/Port-au-Prince", max_length=64)
    publie: bool = True
    description_publique: str | None = None
    politique_annulation: str | None = None
    heure_arrivee_defaut: str = Field(default="15:00", pattern="^\\d{2}:\\d{2}$")
    heure_depart_defaut: str = Field(default="11:00", pattern="^\\d{2}:\\d{2}$")
    delai_expiration_provisoire_min: int = Field(default=30, ge=5, le=1440)


class EtablissementMiseAJour(SchemaEntree):
    nom: str | None = Field(default=None, min_length=2, max_length=200)
    adresse: str | None = None
    ville: str | None = Field(default=None, max_length=120)
    pays: str | None = Field(default=None, max_length=100)
    telephone: Telephone | None = None
    email: EmailStr | None = None
    fuseau_horaire: str | None = Field(default=None, max_length=64)
    publie: bool | None = None
    description_publique: str | None = None
    politique_annulation: str | None = None
    heure_arrivee_defaut: str | None = Field(default=None, pattern="^\\d{2}:\\d{2}$")
    heure_depart_defaut: str | None = Field(default=None, pattern="^\\d{2}:\\d{2}$")
    delai_expiration_provisoire_min: int | None = Field(default=None, ge=5, le=1440)


class EtablissementLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    id_entreprise: UUID
    code: str
    nom: str
    adresse: str
    ville: str | None
    pays: str
    telephone: str | None
    email: str | None
    fuseau_horaire: str
    statut: str
    publie: bool
    description_publique: str | None
    politique_annulation: str | None
    heure_arrivee_defaut: str
    heure_depart_defaut: str
    delai_expiration_provisoire_min: int
    cree_le: datetime
    modifie_le: datetime


class ParametreEtablissementRequete(SchemaEntree):
    cle: str = Field(..., min_length=1, max_length=100)
    valeur: str = Field(..., min_length=1, max_length=10_000)
    type_valeur: str = Field(default="CHAINE", pattern="^(CHAINE|ENTIER|BOOLEEN|DECIMAL|JSON)$")
    description: str | None = None

    @field_validator("cle")
    @classmethod
    def valider_cle_non_vide(cls, valeur: str) -> str:
        valeur = valeur.strip()
        if not valeur:
            raise ValueError("La clé ne peut pas être vide.")
        return valeur

    @model_validator(mode="after")
    def valider_valeur_typee(self) -> "ParametreEtablissementRequete":
        if self.type_valeur == "ENTIER":
            try:
                int(self.valeur)
            except ValueError as exc:
                raise ValueError("La valeur doit être un nombre entier.") from exc
        elif self.type_valeur == "BOOLEEN" and self.valeur not in {"true", "false"}:
            raise ValueError("La valeur booléenne doit être 'true' ou 'false'.")
        elif self.type_valeur == "DECIMAL":
            try:
                valeur = Decimal(self.valeur)
            except InvalidOperation as exc:
                raise ValueError("La valeur doit être un nombre décimal.") from exc
            if not valeur.is_finite():
                raise ValueError("La valeur décimale doit être finie.")
        elif self.type_valeur == "JSON":
            try:
                json.loads(self.valeur, parse_constant=_constante_json_invalide)
            except ValueError as exc:
                raise ValueError("La valeur doit contenir un JSON valide.") from exc
        return self


class ParametreEtablissementLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    id_etablissement: UUID
    cle: str
    valeur: str
    type_valeur: str
    description: str | None
