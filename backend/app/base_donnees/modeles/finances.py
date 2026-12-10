"""Modèles du domaine Finances : Caisses, Mouvements, Clôtures et Dépenses (EF-FIN-007, EF-FIN-008, RG-020 à 022)."""

import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.base_donnees.base import (
    Base,
    MixinAttribution,
    MixinHorodatage,
    MixinIdentifiant,
    MixinVersion,
    utc_maintenant,
)


class Caisse(Base, MixinIdentifiant, MixinHorodatage, MixinAttribution, MixinVersion):
    __tablename__ = "caisses"
    __table_args__ = (
        UniqueConstraint("id_etablissement", "code", name="uq_caisse_etablissement_code"),
    )

    id_etablissement: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("etablissements.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    code: Mapped[str] = mapped_column(String(40), nullable=False)
    nom: Mapped[str] = mapped_column(String(120), nullable=False)
    statut: Mapped[str] = mapped_column(String(20), nullable=False, default="FERMEE")  # OUVERTE, FERMEE
    solde_ouverture_htg: Mapped[Decimal] = mapped_column(
        Numeric(18, 2), nullable=False, default=Decimal("0.00")
    )
    solde_theorique_htg: Mapped[Decimal] = mapped_column(
        Numeric(18, 2), nullable=False, default=Decimal("0.00")
    )
    ouverte_par: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True), nullable=True)
    ouverte_le: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class MouvementCaisse(Base, MixinIdentifiant):
    __tablename__ = "mouvements_caisses"
    __table_args__ = (
        CheckConstraint("montant_htg > 0", name="ck_mouvement_caisse_montant_positif"),
    )

    id_etablissement: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("etablissements.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    id_caisse: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("caisses.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    # ENCAISSEMENT, DECAISSEMENT, REMBOURSEMENT, CORRECTION
    type_mouvement: Mapped[str] = mapped_column(String(30), nullable=False)
    sens: Mapped[str] = mapped_column(String(10), nullable=False)  # ENTREE, SORTIE
    montant_htg: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    devise: Mapped[str] = mapped_column(String(3), nullable=False, default="HTG")
    motif: Mapped[str] = mapped_column(Text, nullable=False)
    reference_origine: Mapped[str | None] = mapped_column(String(80), nullable=True)
    id_mouvement_origine: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("mouvements_caisses.id", ondelete="RESTRICT"),
        nullable=True,
    )
    valide: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    cree_par: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    cree_le: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_maintenant
    )


class ClotureCaisse(Base, MixinIdentifiant):
    __tablename__ = "clotures_caisses"

    id_etablissement: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("etablissements.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    id_caisse: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("caisses.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    solde_ouverture_htg: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    total_entrees_htg: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    total_sorties_htg: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    solde_theorique_htg: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    montant_compte_htg: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    ecart_htg: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    commentaire_ecart: Mapped[str | None] = mapped_column(Text, nullable=True)
    statut: Mapped[str] = mapped_column(String(20), nullable=False, default="SOUMISE")  # SOUMISE, VALIDEE
    soumise_par: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    soumise_le: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_maintenant
    )
    validee_par: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True), nullable=True)
    validee_le: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class Depense(Base, MixinIdentifiant, MixinHorodatage, MixinAttribution):
    __tablename__ = "depenses"
    __table_args__ = (
        CheckConstraint("montant_htg > 0", name="ck_depense_montant_positif"),
    )

    id_etablissement: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("etablissements.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    id_caisse: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("caisses.id", ondelete="RESTRICT"),
        nullable=True,
    )
    categorie: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    montant_htg: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    devise: Mapped[str] = mapped_column(String(3), nullable=False, default="HTG")
    date_depense: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    motif: Mapped[str] = mapped_column(Text, nullable=False)
    fournisseur: Mapped[str | None] = mapped_column(String(150), nullable=True)
    reference_piece: Mapped[str | None] = mapped_column(String(80), nullable=True)
    id_piece_justificative: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("pieces_justificatives.id", ondelete="RESTRICT"),
        nullable=True,
    )
