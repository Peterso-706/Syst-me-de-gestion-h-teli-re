"""Modèles du domaine Clients et Occupants (EF-RES-001, EF-RES-002, EF-RES-011)."""

import uuid

from sqlalchemy import Boolean, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.base_donnees.base import (
    Base,
    MixinAttribution,
    MixinHorodatage,
    MixinIdentifiant,
    MixinVersion,
)


class Client(Base, MixinIdentifiant, MixinHorodatage, MixinAttribution, MixinVersion):
    __tablename__ = "clients"

    id_etablissement: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("etablissements.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    nom: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    prenom: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    email: Mapped[str | None] = mapped_column(String(255), nullable=True, index=True)
    telephone: Mapped[str | None] = mapped_column(String(50), nullable=True, index=True)
    type_piece: Mapped[str | None] = mapped_column(String(40), nullable=True)
    numero_piece: Mapped[str | None] = mapped_column(String(80), nullable=True)
    nationalite: Mapped[str | None] = mapped_column(String(80), nullable=True)
    adresse: Mapped[str | None] = mapped_column(Text, nullable=True)
    notes_internes: Mapped[str | None] = mapped_column(Text, nullable=True)
    actif: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class Occupant(Base, MixinIdentifiant, MixinHorodatage):
    __tablename__ = "occupants"

    id_etablissement: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("etablissements.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    id_reservation: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("reservations.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    nom: Mapped[str] = mapped_column(String(120), nullable=False)
    prenom: Mapped[str] = mapped_column(String(120), nullable=False)
    telephone: Mapped[str | None] = mapped_column(String(50), nullable=True)
    est_enfant: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    type_piece: Mapped[str | None] = mapped_column(String(40), nullable=True)
    numero_piece: Mapped[str | None] = mapped_column(String(80), nullable=True)
    identite_verifiee: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )
    est_principal: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
