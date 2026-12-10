"""Modèles du domaine Organisation : Entreprise, Établissement et Paramètres (EF-ORG-001 à 006)."""

import uuid
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.base_donnees.base import (
    Base,
    MixinAttribution,
    MixinHorodatage,
    MixinIdentifiant,
    MixinVersion,
)

if TYPE_CHECKING:
    from app.base_donnees.modeles.acces import Affectation


class Entreprise(Base, MixinIdentifiant, MixinHorodatage, MixinAttribution, MixinVersion):
    __tablename__ = "entreprises"

    raison_sociale: Mapped[str] = mapped_column(String(200), nullable=False)
    nom_commercial: Mapped[str | None] = mapped_column(String(200), nullable=True)
    nif: Mapped[str | None] = mapped_column(String(50), nullable=True)
    email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    telephone: Mapped[str | None] = mapped_column(String(50), nullable=True)
    adresse: Mapped[str | None] = mapped_column(Text, nullable=True)
    devise_defaut: Mapped[str] = mapped_column(String(3), nullable=False, default="HTG")
    statut: Mapped[str] = mapped_column(String(20), nullable=False, default="ACTIF")

    etablissements: Mapped[list["Etablissement"]] = relationship(
        back_populates="entreprise",
        passive_deletes=True,
    )


class Etablissement(Base, MixinIdentifiant, MixinHorodatage, MixinAttribution, MixinVersion):
    __tablename__ = "etablissements"
    __table_args__ = (
        UniqueConstraint("id_entreprise", "code", name="uq_etablissement_entreprise_code"),
    )

    id_entreprise: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("entreprises.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    code: Mapped[str] = mapped_column(String(30), nullable=False)
    nom: Mapped[str] = mapped_column(String(200), nullable=False)
    adresse: Mapped[str] = mapped_column(Text, nullable=False)
    ville: Mapped[str | None] = mapped_column(String(120), nullable=True)
    pays: Mapped[str] = mapped_column(String(100), nullable=False, default="Haïti")
    telephone: Mapped[str | None] = mapped_column(String(50), nullable=True)
    email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    fuseau_horaire: Mapped[str] = mapped_column(
        String(64), nullable=False, default="America/Port-au-Prince"
    )
    statut: Mapped[str] = mapped_column(String(20), nullable=False, default="ACTIF")
    publie: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    description_publique: Mapped[str | None] = mapped_column(Text, nullable=True)
    politique_annulation: Mapped[str | None] = mapped_column(Text, nullable=True)
    heure_arrivee_defaut: Mapped[str] = mapped_column(String(5), nullable=False, default="15:00")
    heure_depart_defaut: Mapped[str] = mapped_column(String(5), nullable=False, default="11:00")
    delai_expiration_provisoire_min: Mapped[int] = mapped_column(
        Integer, nullable=False, default=30
    )
    latitude: Mapped[str | None] = mapped_column(String(30), nullable=True)
    longitude: Mapped[str | None] = mapped_column(String(30), nullable=True)

    entreprise: Mapped["Entreprise"] = relationship(back_populates="etablissements")
    parametres: Mapped[list["ParametreEtablissement"]] = relationship(
        back_populates="etablissement",
        passive_deletes=True,
    )
    affectations: Mapped[list["Affectation"]] = relationship(
        back_populates="etablissement",
        passive_deletes=True,
    )


class CompteurSequence(Base):
    __tablename__ = "compteurs_sequences"

    cle: Mapped[str] = mapped_column(String(200), primary_key=True)
    dernier_numero: Mapped[int] = mapped_column(Integer, nullable=False, default=0)


class ParametreEtablissement(Base, MixinIdentifiant, MixinHorodatage, MixinAttribution):
    __tablename__ = "parametres_etablissements"
    __table_args__ = (
        UniqueConstraint("id_etablissement", "cle", name="uq_parametre_etablissement_cle"),
    )

    id_etablissement: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("etablissements.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    cle: Mapped[str] = mapped_column(String(100), nullable=False)
    valeur: Mapped[str] = mapped_column(Text, nullable=False)
    type_valeur: Mapped[str] = mapped_column(String(30), nullable=False, default="CHAINE")
    description: Mapped[str | None] = mapped_column(Text, nullable=True)

    etablissement: Mapped["Etablissement"] = relationship(back_populates="parametres")
