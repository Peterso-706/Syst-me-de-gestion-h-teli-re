"""Modèles du domaine Réservations (EF-RES-003 à 011, RG-005 à RG-012)."""

import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    JSON,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.base_donnees.base import (
    Base,
    MixinAttribution,
    MixinHorodatage,
    MixinIdentifiant,
    MixinVersion,
    utc_maintenant,
)


class Reservation(Base, MixinIdentifiant, MixinHorodatage, MixinAttribution, MixinVersion):
    __tablename__ = "reservations"
    __table_args__ = (
        UniqueConstraint(
            "id_etablissement", "reference", name="uq_reservation_etablissement_reference"
        ),
        CheckConstraint("date_depart > date_arrivee", name="ck_reservation_dates_coherentes"),
        CheckConstraint("montant_total_htg >= 0", name="ck_reservation_montant_non_negatif"),
        CheckConstraint("nb_adultes > 0", name="ck_reservation_adultes_positifs"),
    )

    id_etablissement: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("etablissements.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    id_client: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("clients.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    reference: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    canal: Mapped[str] = mapped_column(String(30), nullable=False, default="RECEPTION")
    date_arrivee: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    date_depart: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    mode_sejour: Mapped[str] = mapped_column(String(12), nullable=False, default="JOUR")
    date_heure_arrivee: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    date_heure_depart: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    nb_adultes: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    nb_enfants: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    # BROUILLON, EN_ATTENTE, CONFIRMEE, EN_COURS, TERMINEE, ANNULEE, EXPIREE, NON_PRESENTE
    statut: Mapped[str] = mapped_column(String(30), nullable=False, default="EN_ATTENTE", index=True)
    montant_ht_htg: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False, default=Decimal("0.00"))
    montant_taxes_htg: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False, default=Decimal("0.00"))
    montant_remise_htg: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False, default=Decimal("0.00"))
    montant_total_htg: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False, default=Decimal("0.00"))
    devise: Mapped[str] = mapped_column(String(3), nullable=False, default="HTG")
    politique_annulation_figee: Mapped[str | None] = mapped_column(Text, nullable=True)
    expire_le: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    motif_annulation: Mapped[str | None] = mapped_column(Text, nullable=True)
    notes_client: Mapped[str | None] = mapped_column(Text, nullable=True)
    notes_internes: Mapped[str | None] = mapped_column(Text, nullable=True)

    chambres_reservees: Mapped[list["ChambreReservee"]] = relationship(
        back_populates="reservation",
        passive_deletes=True,
    )


class ChambreReservee(Base, MixinIdentifiant, MixinHorodatage):
    __tablename__ = "chambres_reservees"
    __table_args__ = (
        CheckConstraint("date_depart > date_arrivee", name="ck_chambre_reservee_dates"),
        CheckConstraint("sous_total_htg >= 0", name="ck_chambre_reservee_montant"),
    )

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
    id_chambre: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("chambres.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    id_categorie: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("categories_chambres.id", ondelete="RESTRICT"),
        nullable=False,
    )
    date_arrivee: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    date_depart: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    mode_sejour: Mapped[str] = mapped_column(String(12), nullable=False, default="JOUR")
    date_heure_arrivee: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    date_heure_depart: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    tarif_nuit_htg: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    nb_nuits: Mapped[int] = mapped_column(Integer, nullable=False)
    tarif_heure_htg: Mapped[Decimal | None] = mapped_column(
        Numeric(18, 2), nullable=True
    )
    nb_heures: Mapped[int | None] = mapped_column(Integer, nullable=True)
    sous_total_htg: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    detail_tarif_json: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)

    reservation: Mapped["Reservation"] = relationship(back_populates="chambres_reservees")


class HistoriqueReservation(Base, MixinIdentifiant):
    __tablename__ = "historiques_reservations"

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
    ancien_statut: Mapped[str | None] = mapped_column(String(30), nullable=True)
    nouveau_statut: Mapped[str] = mapped_column(String(30), nullable=False)
    motif: Mapped[str | None] = mapped_column(Text, nullable=True)
    cree_par: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True), nullable=True)
    cree_le: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_maintenant
    )
