"""Modèles du domaine Réception : Séjours, Changements de chambre et Prestations (EF-REC-001 à 007)."""

import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import CheckConstraint, Date, DateTime, ForeignKey, Numeric, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from app.base_donnees.base import (
    Base,
    MixinAttribution,
    MixinHorodatage,
    MixinIdentifiant,
    MixinVersion,
    utc_maintenant,
)


class Sejour(Base, MixinIdentifiant, MixinHorodatage, MixinAttribution, MixinVersion):
    __tablename__ = "sejours"

    id_etablissement: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("etablissements.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    id_reservation: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("reservations.id", ondelete="RESTRICT"),
        nullable=False,
        unique=True,
        index=True,
    )
    id_client: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("clients.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    id_chambre_actuelle: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("chambres.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    statut: Mapped[str] = mapped_column(String(20), nullable=False, default="ACTIF", index=True)
    date_arrivee_reelle: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_maintenant
    )
    date_depart_prevue: Mapped[date] = mapped_column(Date, nullable=False)
    date_depart_reelle: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    operateur_arrivee_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    operateur_depart_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True), nullable=True)
    observations: Mapped[str | None] = mapped_column(Text, nullable=True)


class ChangementChambre(Base, MixinIdentifiant):
    __tablename__ = "changements_chambres"

    id_etablissement: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("etablissements.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    id_sejour: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("sejours.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    id_ancienne_chambre: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("chambres.id", ondelete="RESTRICT"),
        nullable=False,
    )
    id_nouvelle_chambre: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("chambres.id", ondelete="RESTRICT"),
        nullable=False,
    )
    motif: Mapped[str] = mapped_column(Text, nullable=False)
    cree_par: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True), nullable=True)
    cree_le: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_maintenant
    )


class PrestationSejour(Base, MixinIdentifiant, MixinHorodatage, MixinAttribution):
    __tablename__ = "prestations_sejours"
    __table_args__ = (
        CheckConstraint("quantite > 0", name="ck_prestation_quantite_positive"),
        CheckConstraint("prix_unitaire_htg >= 0", name="ck_prestation_prix_non_negatif"),
        CheckConstraint("montant_total_htg >= 0", name="ck_prestation_total_non_negatif"),
    )

    id_etablissement: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("etablissements.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    id_sejour: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("sejours.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    libelle: Mapped[str] = mapped_column(String(200), nullable=False)
    quantite: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=Decimal("1.00"))
    prix_unitaire_htg: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    montant_total_htg: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    devise: Mapped[str] = mapped_column(String(3), nullable=False, default="HTG")
    date_prestation: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_maintenant
    )
