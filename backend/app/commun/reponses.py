"""Schémas de réponses génériques en français."""

from pydantic import BaseModel


class ReponseMessage(BaseModel):
    message: str


class ReponseSante(BaseModel):
    statut: str
    service: str
    version: str
    base_donnees: str
