"""Modèles du domaine Facturation : Factures, Lignes, Notes de crédit et Fiscalité (EF-FIN-001, EF-FIN-002, EF-FIN-009, RG-018, RG-019)."""

import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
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


class ConfigurationFiscale(Base, MixinIdentifiant, MixinHorodatage, MixinAttribution):
    __tablename__ = "configurations_fiscales"
    __table_args__ = (
        UniqueConstraint("id_etablissement", "code", name="uq_taxe_etablissement_code"),
        CheckConstraint("taux >= 0", name="ck_taxe_taux_non_negatif"),
    )

    id_etablissement: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("etablissements.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    code: Mapped[str] = mapped_column(String(30), nullable=False)
    nom: Mapped[str] = mapped_column(String(120), nullable=False)
    taux: Mapped[Decimal] = mapped_column(Numeric(7, 4), nullable=False)
    actif: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)


class Facture(Base, MixinIdentifiant, MixinHorodatage, MixinAttribution, MixinVersion):
    __tablename__ = "factures"
    __table_args__ = (
        UniqueConstraint("id_etablissement", "numero", name="uq_facture_etablissement_numero"),
        CheckConstraint("montant_total_htg >= 0", name="ck_facture_total_non_negatif"),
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
    id_reservation: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("reservations.id", ondelete="RESTRICT"),
        nullable=True,
        index=True,
    )
    id_sejour: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("sejours.id", ondelete="RESTRICT"),
        nullable=True,
        index=True,
    )
    numero: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    date_emission: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_maintenant
    )
    # BROUILLON, EMISE, PAYEE_PARTIELLEMENT, PAYEE, ANNULEE_PAR_AVOIR
    statut: Mapped[str] = mapped_column(String(30), nullable=False, default="EMISE", index=True)
    montant_ht_htg: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False, default=Decimal("0.00"))
    montant_remise_htg: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False, default=Decimal("0.00"))
    montant_taxes_htg: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False, default=Decimal("0.00"))
    montant_total_htg: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False, default=Decimal("0.00"))
    devise: Mapped[str] = mapped_column(String(3), nullable=False, default="HTG")
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    lignes: Mapped[list["LigneFacture"]] = relationship(
        back_populates="facture",
        passive_deletes=True,
    )
    notes_credit: Mapped[list["NoteCredit"]] = relationship(
        back_populates="facture_origine",
        passive_deletes=True,
    )


class LigneFacture(Base, MixinIdentifiant):
    __tablename__ = "lignes_factures"
    __table_args__ = (
        CheckConstraint("quantite > 0", name="ck_ligne_facture_quantite_positive"),
        CheckConstraint("prix_unitaire_htg >= 0", name="ck_ligne_facture_prix_non_negatif"),
    )

    id_etablissement: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("etablissements.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    id_facture: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("factures.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    description: Mapped[str] = mapped_column(String(255), nullable=False)
    quantite: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=Decimal("1.00"))
    prix_unitaire_htg: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    remise_htg: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False, default=Decimal("0.00"))
    taux_taxe: Mapped[Decimal] = mapped_column(Numeric(7, 4), nullable=False, default=Decimal("0.0000"))
    montant_taxes_htg: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False, default=Decimal("0.00"))
    montant_total_htg: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)

    facture: Mapped["Facture"] = relationship(back_populates="lignes")


class NoteCredit(Base, MixinIdentifiant):
    __tablename__ = "notes_credit"
    __table_args__ = (
        UniqueConstraint("id_etablissement", "numero", name="uq_note_credit_etablissement_numero"),
        CheckConstraint("montant_htg > 0", name="ck_note_credit_montant_positif"),
    )

    id_etablissement: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("etablissements.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    id_facture_origine: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("factures.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    numero: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    motif: Mapped[str] = mapped_column(Text, nullable=False)
    montant_htg: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    devise: Mapped[str] = mapped_column(String(3), nullable=False, default="HTG")
    date_emission: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_maintenant
    )
    cree_par: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)

    facture_origine: Mapped["Facture"] = relationship(back_populates="notes_credit")
