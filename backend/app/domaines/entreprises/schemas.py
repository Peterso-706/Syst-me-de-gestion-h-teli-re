"""Schémas Pydantic pour Entreprise (EF-ORG-001)."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.commun.schemas import SchemaEntree, Telephone


class EntrepriseCreation(SchemaEntree):
    raison_sociale: str = Field(..., min_length=2, max_length=200)
    nom_commercial: str | None = Field(default=None, max_length=200)
    nif: str | None = Field(default=None, max_length=50)
    email: EmailStr | None = None
    telephone: Telephone | None = None
    adresse: str | None = None
    devise_defaut: str = Field(default="HTG", pattern="^HTG$")


class EntrepriseMiseAJour(SchemaEntree):
    raison_sociale: str | None = Field(default=None, min_length=2, max_length=200)
    nom_commercial: str | None = Field(default=None, max_length=200)
    nif: str | None = Field(default=None, max_length=50)
    email: EmailStr | None = None
    telephone: Telephone | None = None
    adresse: str | None = None
    statut: str | None = Field(default=None, pattern="^(ACTIF|INACTIF)$")


class EntrepriseLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    raison_sociale: str
    nom_commercial: str | None
    nif: str | None
    email: str | None
    telephone: str | None
    adresse: str | None
    devise_defaut: str
    statut: str
    cree_le: datetime
    modifie_le: datetime
