"""Modèles du domaine Paiements, Remboursements et Idempotence (EF-FIN-003 à 006, EF-FIN-010, RG-013 à 015, RG-029)."""

import uuid
from datetime import datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import (
    CheckConstraint,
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
from sqlalchemy.orm import Mapped, mapped_column

from app.base_donnees.base import Base, MixinHorodatage, MixinIdentifiant, utc_maintenant


class Paiement(Base, MixinIdentifiant, MixinHorodatage):
    __tablename__ = "paiements"
    __table_args__ = (
        UniqueConstraint("id_etablissement", "reference", name="uq_paiement_etablissement_reference"),
        CheckConstraint("montant_htg > 0", name="ck_paiement_montant_positif"),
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
    id_caisse: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("caisses.id", ondelete="RESTRICT"),
        nullable=True,
        index=True,
    )
    reference: Mapped[str] = mapped_column(String(60), nullable=False, index=True)
    cle_idempotence: Mapped[str | None] = mapped_column(String(120), nullable=True, index=True)
    # ESPECES, CARTE, VIREMENT, MOBILE_MONEY, CHEQUE
    moyen: Mapped[str] = mapped_column(String(30), nullable=False)
    # EN_ATTENTE, CONFIRME, ECHOUE, REMBOURSE
    statut: Mapped[str] = mapped_column(String(20), nullable=False, default="CONFIRME", index=True)
    montant_htg: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    devise: Mapped[str] = mapped_column(String(3), nullable=False, default="HTG")
    date_paiement: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_maintenant
    )
    operateur_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True), nullable=True)
    numero_recu: Mapped[str | None] = mapped_column(String(60), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)


class Remboursement(Base, MixinIdentifiant, MixinHorodatage):
    __tablename__ = "remboursements"
    __table_args__ = (
        UniqueConstraint("id_etablissement", "reference", name="uq_remboursement_etablissement_reference"),
        CheckConstraint("montant_htg > 0", name="ck_remboursement_montant_positif"),
    )

    id_etablissement: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("etablissements.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    id_paiement_origine: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("paiements.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    id_caisse: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("caisses.id", ondelete="RESTRICT"),
        nullable=True,
    )
    reference: Mapped[str] = mapped_column(String(60), nullable=False, index=True)
    cle_idempotence: Mapped[str | None] = mapped_column(String(120), nullable=True)
    montant_htg: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    devise: Mapped[str] = mapped_column(String(3), nullable=False, default="HTG")
    motif: Mapped[str] = mapped_column(Text, nullable=False)
    statut: Mapped[str] = mapped_column(String(20), nullable=False, default="CONFIRME")
    date_remboursement: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_maintenant
    )
    operateur_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)


class CleIdempotence(Base, MixinIdentifiant):
    __tablename__ = "cles_idempotence"
    __table_args__ = (
        UniqueConstraint(
            "id_etablissement", "cle", "operation", name="uq_idempotence_etablissement_cle_op"
        ),
    )

    id_etablissement: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("etablissements.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    cle: Mapped[str] = mapped_column(String(120), nullable=False)
    operation: Mapped[str] = mapped_column(String(60), nullable=False)
    code_statut_http: Mapped[int] = mapped_column(Integer, nullable=False)
    reponse_json: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False)
    cree_le: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_maintenant
    )
