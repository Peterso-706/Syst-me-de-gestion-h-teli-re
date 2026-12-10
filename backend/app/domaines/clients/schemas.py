"""Schémas Pydantic du domaine Clients (EF-RES-001, EF-RES-002)."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.commun.schemas import SchemaEntree, Telephone


class ClientCreation(SchemaEntree):
    nom: str = Field(..., min_length=1, max_length=120)
    prenom: str = Field(..., min_length=1, max_length=120)
    email: EmailStr | None = None
    telephone: Telephone | None = None
    type_piece: str | None = Field(default=None, max_length=40)
    numero_piece: str | None = Field(default=None, max_length=80)
    nationalite: str | None = Field(default=None, max_length=80)
    adresse: str | None = None
    notes_internes: str | None = None


class ClientMiseAJour(SchemaEntree):
    nom: str | None = Field(default=None, min_length=1, max_length=120)
    prenom: str | None = Field(default=None, min_length=1, max_length=120)
    email: EmailStr | None = None
    telephone: Telephone | None = None
    type_piece: str | None = Field(default=None, max_length=40)
    numero_piece: str | None = Field(default=None, max_length=80)
    nationalite: str | None = Field(default=None, max_length=80)
    adresse: str | None = None
    notes_internes: str | None = None


class ClientLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    id_etablissement: UUID
    nom: str
    prenom: str
    email: str | None
    telephone: str | None
    type_piece: str | None
    numero_piece: str | None
    nationalite: str | None
    adresse: str | None
    actif: bool
    cree_le: datetime


class ClientCreationReponse(BaseModel):
    client: ClientLecture
    doublons_potentiels: list[UUID] = Field(default_factory=list)
