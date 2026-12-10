"""Modèles du domaine Accès : Utilisateurs, Rôles, Permissions, Affectations et Sessions (EF-AUT-001 à 007)."""

import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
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

if TYPE_CHECKING:
    from app.base_donnees.modeles.organisation import Etablissement


class Utilisateur(Base, MixinIdentifiant, MixinHorodatage, MixinAttribution, MixinVersion):
    __tablename__ = "utilisateurs"

    id_entreprise: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("entreprises.id", ondelete="RESTRICT"),
        nullable=True,
        index=True,
    )
    email: Mapped[str] = mapped_column(String(255), nullable=False, unique=True, index=True)
    nom: Mapped[str] = mapped_column(String(120), nullable=False)
    prenom: Mapped[str] = mapped_column(String(120), nullable=False)
    telephone: Mapped[str | None] = mapped_column(String(50), nullable=True)
    mot_de_passe_hache: Mapped[str] = mapped_column(Text, nullable=False)
    statut: Mapped[str] = mapped_column(
        String(20), nullable=False, default="ACTIF"
    )  # ACTIF, SUSPENDU, DESACTIVE
    est_super_admin: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    mfa_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    mfa_secret: Mapped[str | None] = mapped_column(String(64), nullable=True)
    tentatives_echouees: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    bloque_jusqu_a: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    derniere_connexion: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    affectations: Mapped[list["Affectation"]] = relationship(
        back_populates="utilisateur",
        passive_deletes=True,
    )
    sessions: Mapped[list["SessionUtilisateur"]] = relationship(
        back_populates="utilisateur",
        passive_deletes=True,
    )


class Role(Base, MixinIdentifiant, MixinHorodatage):
    __tablename__ = "roles"

    code: Mapped[str] = mapped_column(String(50), nullable=False, unique=True, index=True)
    nom: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    niveau_central: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    permissions: Mapped[list["RolePermission"]] = relationship(
        back_populates="role",
        cascade="all, delete-orphan",
    )


class Permission(Base, MixinIdentifiant):
    __tablename__ = "permissions"

    code: Mapped[str] = mapped_column(String(100), nullable=False, unique=True, index=True)
    domaine: Mapped[str] = mapped_column(String(60), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)


class RolePermission(Base):
    __tablename__ = "roles_permissions"

    id_role: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("roles.id", ondelete="CASCADE"),
        primary_key=True,
    )
    id_permission: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("permissions.id", ondelete="CASCADE"),
        primary_key=True,
    )

    role: Mapped["Role"] = relationship(back_populates="permissions")
    permission: Mapped["Permission"] = relationship()


class Affectation(Base, MixinIdentifiant, MixinHorodatage, MixinAttribution):
    __tablename__ = "affectations"
    __table_args__ = (
        UniqueConstraint(
            "id_utilisateur",
            "id_role",
            "id_etablissement",
            name="uq_affectation_utilisateur_role_etablissement",
        ),
    )

    id_utilisateur: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("utilisateurs.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    id_role: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("roles.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    id_etablissement: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("etablissements.id", ondelete="RESTRICT"),
        nullable=True,
        index=True,
    )
    actif: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    utilisateur: Mapped["Utilisateur"] = relationship(back_populates="affectations")
    role: Mapped["Role"] = relationship()
    etablissement: Mapped["Etablissement | None"] = relationship(back_populates="affectations")


class SessionUtilisateur(Base, MixinIdentifiant):
    __tablename__ = "sessions_utilisateurs"

    id_utilisateur: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("utilisateurs.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    jeton_renouvellement_hache: Mapped[str] = mapped_column(String(128), nullable=False, unique=True)
    adresse_ip: Mapped[str | None] = mapped_column(String(64), nullable=True)
    user_agent: Mapped[str | None] = mapped_column(String(500), nullable=True)
    expire_le: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    revoquee: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    revoquee_le: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    motif_revocation: Mapped[str | None] = mapped_column(String(200), nullable=True)
    cree_le: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_maintenant
    )

    utilisateur: Mapped["Utilisateur"] = relationship(back_populates="sessions")


class JetonRecuperation(Base, MixinIdentifiant):
    __tablename__ = "jetons_recuperation"

    id_utilisateur: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("utilisateurs.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    jeton_hache: Mapped[str] = mapped_column(String(128), nullable=False, unique=True)
    expire_le: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    utilise: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    utilise_le: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    cree_le: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_maintenant
    )
