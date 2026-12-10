"""Schémas Pydantic pour Utilisateurs, Rôles et Affectations (EF-AUT-001, 004, 005, 007)."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.commun.schemas import SchemaEntree, Telephone


class UtilisateurCreation(SchemaEntree):
    email: EmailStr
    nom: str = Field(..., min_length=1, max_length=120)
    prenom: str = Field(..., min_length=1, max_length=120)
    telephone: Telephone | None = None
    mot_de_passe: str = Field(..., min_length=10, max_length=200)
    id_entreprise: UUID | None = None


class UtilisateurMiseAJour(SchemaEntree):
    nom: str | None = Field(default=None, min_length=1, max_length=120)
    prenom: str | None = Field(default=None, min_length=1, max_length=120)
    telephone: Telephone | None = None


class UtilisateurStatutRequete(SchemaEntree):
    statut: str = Field(..., pattern="^(ACTIF|SUSPENDU|DESACTIVE)$")
    motif: str | None = None


class AffectationCreation(SchemaEntree):
    code_role: str = Field(..., min_length=2, max_length=50)
    id_etablissement: UUID | None = None


class AffectationLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    id_utilisateur: UUID
    id_role: UUID
    id_etablissement: UUID | None
    actif: bool


class UtilisateurLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    id_entreprise: UUID | None
    email: str
    nom: str
    prenom: str
    telephone: str | None
    statut: str
    est_super_admin: bool
    mfa_active: bool
    cree_le: datetime


class UtilisateurDetailLecture(UtilisateurLecture):
    affectations: list[AffectationLecture] = Field(default_factory=list)


class RoleLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    code: str
    nom: str
    description: str | None
    niveau_central: bool
