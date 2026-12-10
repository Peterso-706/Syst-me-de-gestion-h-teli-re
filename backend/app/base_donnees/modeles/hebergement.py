"""Modèles du domaine Hébergement : Catégories, Chambres, Équipements, Tarifs et Blocages (EF-CHB-001 à 007)."""

import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Integer,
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


class CategorieChambre(Base, MixinIdentifiant, MixinHorodatage, MixinAttribution, MixinVersion):
    __tablename__ = "categories_chambres"
    __table_args__ = (
        UniqueConstraint("id_etablissement", "code", name="uq_categorie_etablissement_code"),
        CheckConstraint("capacite_max > 0", name="ck_categorie_capacite_positive"),
        CheckConstraint("tarif_base_htg >= 0", name="ck_categorie_tarif_non_negatif"),
    )

    id_etablissement: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("etablissements.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    code: Mapped[str] = mapped_column(String(40), nullable=False)
    nom: Mapped[str] = mapped_column(String(150), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    capacite_adultes: Mapped[int] = mapped_column(Integer, nullable=False, default=2)
    capacite_enfants: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    capacite_max: Mapped[int] = mapped_column(Integer, nullable=False, default=2)
    superficie_m2: Mapped[int | None] = mapped_column(Integer, nullable=True)
    tarif_base_htg: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    tarif_base_heure_htg: Mapped[Decimal | None] = mapped_column(
        Numeric(18, 2), nullable=True
    )
    publiee: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    actif: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    chambres: Mapped[list["Chambre"]] = relationship(back_populates="categorie")
    equipements: Mapped[list["Equipement"]] = relationship(
        secondary="categories_equipements",
        back_populates="categories",
    )


class Equipement(Base, MixinIdentifiant, MixinHorodatage):
    __tablename__ = "equipements"
    __table_args__ = (
        UniqueConstraint("id_etablissement", "code", name="uq_equipement_etablissement_code"),
    )

    id_etablissement: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("etablissements.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    code: Mapped[str] = mapped_column(String(50), nullable=False)
    nom: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    publiable: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    categories: Mapped[list["CategorieChambre"]] = relationship(
        secondary="categories_equipements",
        back_populates="equipements",
    )
    chambres: Mapped[list["Chambre"]] = relationship(
        secondary="chambres_equipements",
        back_populates="equipements",
    )


class CategorieEquipement(Base):
    __tablename__ = "categories_equipements"

    id_categorie: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("categories_chambres.id", ondelete="CASCADE"),
        primary_key=True,
    )
    id_equipement: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("equipements.id", ondelete="CASCADE"),
        primary_key=True,
    )


class ChambreEquipement(Base):
    __tablename__ = "chambres_equipements"

    id_chambre: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("chambres.id", ondelete="CASCADE"),
        primary_key=True,
    )
    id_equipement: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("equipements.id", ondelete="CASCADE"),
        primary_key=True,
    )


class Chambre(Base, MixinIdentifiant, MixinHorodatage, MixinAttribution, MixinVersion):
    __tablename__ = "chambres"
    __table_args__ = (
        UniqueConstraint("id_etablissement", "numero", name="uq_chambre_etablissement_numero"),
    )

    id_etablissement: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("etablissements.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    id_categorie: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("categories_chambres.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    numero: Mapped[str] = mapped_column(String(30), nullable=False)
    etage: Mapped[str | None] = mapped_column(String(20), nullable=True)
    # Statut commercial : DISPONIBLE, BLOQUEE, HORS_SERVICE (EF-CHB-003)
    statut_commercial: Mapped[str] = mapped_column(
        String(30), nullable=False, default="DISPONIBLE"
    )
    # État opérationnel : PROPRE, A_NETTOYER, EN_NETTOYAGE, EN_INSPECTION, OCCUPEE, MAINTENANCE
    etat_operationnel: Mapped[str] = mapped_column(
        String(30), nullable=False, default="PROPRE"
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    actif: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    categorie: Mapped["CategorieChambre"] = relationship(back_populates="chambres")
    equipements: Mapped[list["Equipement"]] = relationship(
        secondary="chambres_equipements",
        back_populates="chambres",
    )


class Tarif(Base, MixinIdentifiant, MixinHorodatage, MixinAttribution):
    __tablename__ = "tarifs"
    __table_args__ = (
        CheckConstraint("date_fin > date_debut", name="ck_tarif_dates_coherentes"),
        CheckConstraint("prix_nuit_htg >= 0", name="ck_tarif_prix_non_negatif"),
    )

    id_etablissement: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("etablissements.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    id_categorie: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("categories_chambres.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    nom: Mapped[str] = mapped_column(String(120), nullable=False)
    date_debut: Mapped[date] = mapped_column(Date, nullable=False)
    date_fin: Mapped[date] = mapped_column(Date, nullable=False)
    prix_nuit_htg: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    prix_heure_htg: Mapped[Decimal | None] = mapped_column(
        Numeric(18, 2), nullable=True
    )
    priorite: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    actif: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class BlocageChambre(Base, MixinIdentifiant, MixinHorodatage, MixinAttribution):
    __tablename__ = "blocages_chambres"
    __table_args__ = (
        CheckConstraint("date_fin > date_debut", name="ck_blocage_dates_coherentes"),
    )

    id_etablissement: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("etablissements.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    id_chambre: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("chambres.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    date_debut: Mapped[date] = mapped_column(Date, nullable=False)
    date_fin: Mapped[date] = mapped_column(Date, nullable=False)
    motif: Mapped[str] = mapped_column(Text, nullable=False)
    actif: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class HistoriqueStatutChambre(Base, MixinIdentifiant):
    __tablename__ = "historiques_statuts_chambres"

    id_etablissement: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("etablissements.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    id_chambre: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("chambres.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    ancien_statut_commercial: Mapped[str | None] = mapped_column(String(30), nullable=True)
    nouveau_statut_commercial: Mapped[str | None] = mapped_column(String(30), nullable=True)
    ancien_etat_operationnel: Mapped[str | None] = mapped_column(String(30), nullable=True)
    nouvel_etat_operationnel: Mapped[str | None] = mapped_column(String(30), nullable=True)
    motif: Mapped[str | None] = mapped_column(Text, nullable=True)
    cree_par: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True), nullable=True)
    cree_le: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_maintenant
    )
