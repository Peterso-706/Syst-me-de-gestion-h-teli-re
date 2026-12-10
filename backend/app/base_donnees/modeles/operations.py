"""Modèles du domaine Opérations : Personnel, Stocks, Entretien, Maintenance et Restauration (EF-OPS-001 à 007)."""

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
    utc_maintenant,
)


class Employe(Base, MixinIdentifiant, MixinHorodatage, MixinAttribution):
    __tablename__ = "employes"
    __table_args__ = (
        UniqueConstraint("id_etablissement", "matricule", name="uq_employe_etablissement_matricule"),
    )

    id_etablissement: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("etablissements.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    id_utilisateur: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("utilisateurs.id", ondelete="RESTRICT"),
        nullable=True,
    )
    matricule: Mapped[str] = mapped_column(String(40), nullable=False)
    nom: Mapped[str] = mapped_column(String(120), nullable=False)
    prenom: Mapped[str] = mapped_column(String(120), nullable=False)
    poste: Mapped[str] = mapped_column(String(100), nullable=False)
    departement: Mapped[str] = mapped_column(String(80), nullable=False)
    telephone: Mapped[str | None] = mapped_column(String(50), nullable=True)
    email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    date_embauche: Mapped[date | None] = mapped_column(Date, nullable=True)
    statut: Mapped[str] = mapped_column(String(20), nullable=False, default="ACTIF")


class ArticleStock(Base, MixinIdentifiant, MixinHorodatage, MixinAttribution):
    __tablename__ = "articles_stocks"
    __table_args__ = (
        UniqueConstraint("id_etablissement", "code", name="uq_article_etablissement_code"),
        CheckConstraint("quantite_actuelle >= 0", name="ck_article_quantite_non_negative"),
        CheckConstraint("seuil_alerte >= 0", name="ck_article_seuil_non_negatif"),
    )

    id_etablissement: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("etablissements.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    code: Mapped[str] = mapped_column(String(50), nullable=False)
    nom: Mapped[str] = mapped_column(String(150), nullable=False)
    categorie: Mapped[str] = mapped_column(String(80), nullable=False)
    unite: Mapped[str] = mapped_column(String(30), nullable=False)
    quantite_actuelle: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, default=Decimal("0.00")
    )
    seuil_alerte: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, default=Decimal("0.00")
    )
    cout_unitaire_htg: Mapped[Decimal] = mapped_column(
        Numeric(18, 2), nullable=False, default=Decimal("0.00")
    )
    actif: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class MouvementStock(Base, MixinIdentifiant):
    __tablename__ = "mouvements_stocks"
    __table_args__ = (
        CheckConstraint("quantite != 0", name="ck_mouvement_stock_quantite_non_nulle"),
    )

    id_etablissement: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("etablissements.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    id_article: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("articles_stocks.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    type_mouvement: Mapped[str] = mapped_column(
        String(30), nullable=False
    )  # ENTREE, SORTIE, AJUSTEMENT, INVENTAIRE
    quantite: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    motif: Mapped[str] = mapped_column(Text, nullable=False)
    cree_par: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    cree_le: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_maintenant
    )


class TacheEntretien(Base, MixinIdentifiant, MixinHorodatage, MixinAttribution):
    __tablename__ = "taches_entretien"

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
    id_sejour: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("sejours.id", ondelete="RESTRICT"),
        nullable=True,
    )
    titre: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    priorite: Mapped[str] = mapped_column(String(20), nullable=False, default="NORMALE")
    statut: Mapped[str] = mapped_column(String(20), nullable=False, default="A_FAIRE", index=True)
    responsable_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True), nullable=True)
    echeance: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    terminee_le: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class DemandeMaintenance(Base, MixinIdentifiant, MixinHorodatage, MixinAttribution):
    __tablename__ = "demandes_maintenance"

    id_etablissement: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("etablissements.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    id_chambre: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("chambres.id", ondelete="RESTRICT"),
        nullable=True,
        index=True,
    )
    titre: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    priorite: Mapped[str] = mapped_column(String(20), nullable=False, default="NORMALE")
    statut: Mapped[str] = mapped_column(String(20), nullable=False, default="OUVERTE", index=True)
    responsable_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True), nullable=True)
    cout_estime_htg: Mapped[Decimal | None] = mapped_column(Numeric(18, 2), nullable=True)
    resolue_le: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class ProduitRestauration(Base, MixinIdentifiant, MixinHorodatage):
    __tablename__ = "produits_restauration"
    __table_args__ = (
        UniqueConstraint("id_etablissement", "code", name="uq_produit_resto_etablissement_code"),
        CheckConstraint("prix_htg >= 0", name="ck_produit_resto_prix_non_negatif"),
    )

    id_etablissement: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("etablissements.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    code: Mapped[str] = mapped_column(String(40), nullable=False)
    nom: Mapped[str] = mapped_column(String(150), nullable=False)
    categorie: Mapped[str] = mapped_column(String(80), nullable=False)
    prix_htg: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    disponible: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    actif: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class CommandeRestauration(Base, MixinIdentifiant, MixinHorodatage, MixinAttribution):
    __tablename__ = "commandes_restauration"
    __table_args__ = (
        UniqueConstraint("id_etablissement", "numero", name="uq_commande_resto_numero"),
    )

    id_etablissement: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("etablissements.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    id_sejour: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("sejours.id", ondelete="RESTRICT"),
        nullable=True,
        index=True,
    )
    numero: Mapped[str] = mapped_column(String(50), nullable=False)
    statut: Mapped[str] = mapped_column(String(20), nullable=False, default="OUVERTE")
    montant_total_htg: Mapped[Decimal] = mapped_column(
        Numeric(18, 2), nullable=False, default=Decimal("0.00")
    )
    devise: Mapped[str] = mapped_column(String(3), nullable=False, default="HTG")


class LigneCommandeRestauration(Base, MixinIdentifiant):
    __tablename__ = "lignes_commandes_restauration"
    __table_args__ = (
        CheckConstraint("quantite > 0", name="ck_ligne_commande_quantite_positive"),
    )

    id_etablissement: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("etablissements.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    id_commande: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("commandes_restauration.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    id_produit: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("produits_restauration.id", ondelete="RESTRICT"),
        nullable=False,
    )
    quantite: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    prix_unitaire_htg: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    sous_total_htg: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
