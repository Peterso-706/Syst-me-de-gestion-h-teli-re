"""Schémas Pydantic pour la consultation des journaux d'audit (EF-RAP-006)."""

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class JournalAuditLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    id_entreprise: UUID | None
    id_etablissement: UUID | None
    id_utilisateur: UUID | None
    auteur_email: str | None
    action: str
    ressource: str
    id_ressource: str | None
    resultat: str
    id_correlation: str | None
    adresse_ip: str | None
    details_json: dict[str, Any] | None
    cree_le: datetime
