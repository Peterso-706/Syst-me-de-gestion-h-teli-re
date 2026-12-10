"""Modèles du domaine Gouvernance : Audit append-only, Notifications et Pièces justificatives (EF-RAP-005, NT-003, RG-023)."""

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import DateTime, ForeignKey, Integer, JSON, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from app.base_donnees.base import Base, MixinIdentifiant, utc_maintenant


class JournalAudit(Base, MixinIdentifiant):
    """Journal d'audit append-only des actions sensibles (RG-023, DAC §14)."""
    __tablename__ = "journaux_audit"

    id_entreprise: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True), nullable=True, index=True)
    id_etablissement: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), nullable=True, index=True
    )
    id_utilisateur: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True), nullable=True, index=True)
    auteur_email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    action: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    ressource: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    id_ressource: Mapped[str | None] = mapped_column(String(100), nullable=True)
    resultat: Mapped[str] = mapped_column(String(20), nullable=False, default="SUCCES")
    id_correlation: Mapped[str | None] = mapped_column(String(80), nullable=True)
    adresse_ip: Mapped[str | None] = mapped_column(String(64), nullable=True)
    details_json: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)
    cree_le: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_maintenant, index=True
    )


class Notification(Base, MixinIdentifiant):
    __tablename__ = "notifications"

    id_etablissement: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("etablissements.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    id_reservation: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("reservations.id", ondelete="RESTRICT"),
        nullable=True,
        index=True,
    )
    canal: Mapped[str] = mapped_column(String(20), nullable=False, default="COURRIEL")
    destinataire: Mapped[str] = mapped_column(String(255), nullable=False)
    sujet: Mapped[str] = mapped_column(String(255), nullable=False)
    contenu: Mapped[str] = mapped_column(Text, nullable=False)
    statut: Mapped[str] = mapped_column(String(20), nullable=False, default="EN_ATTENTE")
    erreur_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    cree_le: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_maintenant
    )
    envoyee_le: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class PieceJustificative(Base, MixinIdentifiant):
    """Référence contrôlée vers un fichier stocké dans l'espace privé (SEL §8)."""
    __tablename__ = "pieces_justificatives"

    id_etablissement: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("etablissements.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    nom_original: Mapped[str] = mapped_column(String(255), nullable=False)
    type_mime: Mapped[str] = mapped_column(String(100), nullable=False)
    taille_octets: Mapped[int] = mapped_column(Integer, nullable=False)
    chemin_stockage_prive: Mapped[str] = mapped_column(String(500), nullable=False)
    empreinte_sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    cree_par: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    cree_le: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_maintenant
    )
