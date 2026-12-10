"""Schémas Pydantic du domaine Authentification (EF-AUT-002, 003, 006, 007)."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field

from app.commun.schemas import SchemaEntree


class ConnexionRequete(SchemaEntree):
    email: EmailStr
    mot_de_passe: str = Field(..., min_length=1, max_length=200)
    code_mfa: str | None = Field(default=None, pattern=r"^\d{6}$")


class JetonReponse(BaseModel):
    jeton_acces: str
    jeton_renouvellement: str
    type_jeton: str = "bearer"
    expire_dans_secondes: int
    mfa_requis: bool = False


class RenouvellementRequete(SchemaEntree):
    jeton_renouvellement: str = Field(..., min_length=10)


class DemandeRecuperationRequete(SchemaEntree):
    email: EmailStr


class ReinitialisationMotDePasseRequete(SchemaEntree):
    jeton: str = Field(..., min_length=10)
    nouveau_mot_de_passe: str = Field(..., min_length=10, max_length=200)


class ActivationMfaReponse(BaseModel):
    secret: str
    uri_otpauth: str


class VerificationMfaRequete(SchemaEntree):
    code: str = Field(..., pattern=r"^\d{6}$")


class ProfilUtilisateurReponse(BaseModel):
    id: UUID
    email: str
    nom: str
    prenom: str
    id_entreprise: UUID | None
    est_super_admin: bool
    mfa_active: bool
    roles: list[str]
    etablissements_autorises: list[UUID]
    permissions_centrales: list[str] = []
    permissions_par_etablissement: dict[str, list[str]] = {}
    permissions_centrales: list[str]
    permissions_par_etablissement: dict[UUID, list[str]]


class SessionLecture(BaseModel):
    id: UUID
    adresse_ip: str | None
    user_agent: str | None
    cree_le: datetime
    expire_le: datetime
    revoquee: bool
