"""Schémas et service du domaine Stocks (EF-OPS-002, EF-OPS-003, EF-OPS-007)."""

from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.base_donnees.modeles.operations import ArticleStock, MouvementStock
from app.base_donnees.modeles.organisation import Etablissement
from app.commun.contexte import ContexteUtilisateur
from app.commun.codes import generer_code_sequentiel
from app.commun.exceptions import ErreurRessourceIntrouvable, ErreurValidation
from app.commun.schemas import SchemaEntree


class ArticleStockCreation(SchemaEntree):
    nom: str = Field(..., min_length=2, max_length=150)
    categorie: str = Field(..., min_length=2, max_length=80)
    unite: str = Field(..., min_length=1, max_length=30)
    quantite_actuelle: Decimal = Field(
        default=Decimal("0.00"), ge=Decimal("0.00"), max_digits=14, decimal_places=2
    )
    seuil_alerte: Decimal = Field(
        default=Decimal("0.00"), ge=Decimal("0.00"), max_digits=14, decimal_places=2
    )
    cout_unitaire_htg: Decimal = Field(
        default=Decimal("0.00"), ge=Decimal("0.00"), max_digits=18, decimal_places=2
    )


class ArticleStockMiseAJour(SchemaEntree):
    nom: str | None = Field(default=None, min_length=2, max_length=150)
    categorie: str | None = Field(default=None, min_length=2, max_length=80)
    unite: str | None = Field(default=None, min_length=1, max_length=30)
    seuil_alerte: Decimal | None = Field(
        default=None, ge=Decimal("0.00"), max_digits=14, decimal_places=2
    )
    cout_unitaire_htg: Decimal | None = Field(
        default=None, ge=Decimal("0.00"), max_digits=18, decimal_places=2
    )
    actif: bool | None = None


class MouvementStockCreation(SchemaEntree):
    type_mouvement: str = Field(..., pattern="^(ENTREE|SORTIE|AJUSTEMENT|INVENTAIRE)$")
    quantite: Decimal = Field(..., ne=Decimal("0.00"), max_digits=14, decimal_places=2)
    motif: str = Field(..., min_length=2)


class ArticleStockLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    id_etablissement: UUID
    code: str
    nom: str
    categorie: str
    unite: str
    quantite_actuelle: Decimal
    seuil_alerte: Decimal
    cout_unitaire_htg: Decimal
    actif: bool


class MouvementStockLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    id_article: UUID
    type_mouvement: str
    quantite: Decimal
    motif: str
    cree_par: UUID
    cree_le: datetime


def creer_article_stock(
    db: Session, *, etab: Etablissement, donnees: ArticleStockCreation, ctx: ContexteUtilisateur
) -> ArticleStock:
    code = generer_code_sequentiel(
        db,
        nom="article_stock",
        prefixe=f"ART-{etab.code[:8]}",
        id_etablissement=etab.id,
        existe=lambda valeur: db.scalar(
            select(ArticleStock.id).where(
                ArticleStock.id_etablissement == etab.id,
                ArticleStock.code == valeur,
            )
        )
        is not None,
    )
    article = ArticleStock(
        id_etablissement=etab.id,
        **donnees.model_dump(),
        code=code,
        cree_par=ctx.utilisateur.id,
        modifie_par=ctx.utilisateur.id,
    )
    db.add(article)
    db.commit()
    db.refresh(article)
    return article


def enregistrer_mouvement_stock(
    db: Session,
    *,
    etab: Etablissement,
    id_article: UUID,
    donnees: MouvementStockCreation,
    ctx: ContexteUtilisateur,
) -> tuple[ArticleStock, MouvementStock]:
    article = db.scalar(
        select(ArticleStock)
        .where(ArticleStock.id == id_article, ArticleStock.id_etablissement == etab.id)
        .with_for_update()
    )
    if not article:
        raise ErreurRessourceIntrouvable("Article de stock introuvable.")

    if donnees.type_mouvement == "ENTREE":
        if donnees.quantite <= 0:
            raise ErreurValidation("La quantité d'entrée doit être positive.")
        nouvelle_qte = article.quantite_actuelle + donnees.quantite
    elif donnees.type_mouvement == "SORTIE":
        if donnees.quantite <= 0:
            raise ErreurValidation("La quantité de sortie doit être positive.")
        nouvelle_qte = article.quantite_actuelle - donnees.quantite
    elif donnees.type_mouvement == "INVENTAIRE":
        if donnees.quantite < 0:
            raise ErreurValidation("La quantité d'inventaire ne peut pas être négative.")
        nouvelle_qte = donnees.quantite
    else:  # AJUSTEMENT
        nouvelle_qte = article.quantite_actuelle + donnees.quantite

    if nouvelle_qte < Decimal("0.00"):
        raise ErreurValidation("Le stock ne peut pas devenir négatif.")

    article.quantite_actuelle = nouvelle_qte.quantize(Decimal("0.01"))
    article.modifie_par = ctx.utilisateur.id

    mvt = MouvementStock(
        id_etablissement=etab.id,
        id_article=article.id,
        type_mouvement=donnees.type_mouvement,
        quantite=donnees.quantite,
        motif=donnees.motif,
        cree_par=ctx.utilisateur.id,
    )
    db.add(mvt)
    db.commit()
    db.refresh(article)
    db.refresh(mvt)
    return article, mvt


def lister_alertes_stock(db: Session, *, id_etablissement: UUID) -> list[ArticleStock]:
    """Retourne les articles dont le stock est inférieur ou égal au seuil configuré (EF-OPS-007)."""
    return list(
        db.scalars(
            select(ArticleStock)
            .where(
                ArticleStock.id_etablissement == id_etablissement,
                ArticleStock.actif.is_(True),
                ArticleStock.quantite_actuelle <= ArticleStock.seuil_alerte,
            )
            .order_by(ArticleStock.nom)
        ).all()
    )


def modifier_article_stock(
    db: Session,
    *,
    etab: Etablissement,
    id_article: UUID,
    donnees: ArticleStockMiseAJour,
    ctx: ContexteUtilisateur,
) -> ArticleStock:
    article = db.get(ArticleStock, id_article)
    if not article or article.id_etablissement != etab.id:
        raise ErreurRessourceIntrouvable("Article de stock introuvable.")
    for champ, val in donnees.model_dump(exclude_unset=True).items():
        setattr(article, champ, val)
    article.modifie_par = ctx.utilisateur.id
    db.commit()
    db.refresh(article)
    return article


def lister_mouvements_article(
    db: Session, *, id_etablissement: UUID, id_article: UUID
) -> list[MouvementStock]:
    article = db.get(ArticleStock, id_article)
    if not article or article.id_etablissement != id_etablissement:
        raise ErreurRessourceIntrouvable("Article de stock introuvable.")
    return list(
        db.scalars(
            select(MouvementStock)
            .where(
                MouvementStock.id_etablissement == id_etablissement,
                MouvementStock.id_article == id_article,
            )
            .order_by(MouvementStock.cree_le.desc())
        ).all()
    )
