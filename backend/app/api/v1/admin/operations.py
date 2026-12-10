"""Routes d'administration des opérations : personnel, stocks, entretien, maintenance et restauration."""

from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.base_donnees.modeles.operations import (
    ArticleStock,
    CommandeRestauration,
    DemandeMaintenance,
    ProduitRestauration,
    TacheEntretien,
)
from app.base_donnees.modeles.organisation import Etablissement
from app.commun.contexte import ContexteUtilisateur
from app.commun.permissions import exiger_permission_etablissement
from app.configuration.base_donnees import obtenir_session_bd
from app.domaines.entretien import service as service_entretien
from app.domaines.personnel import service as service_personnel
from app.domaines.restauration import service as service_resto
from app.domaines.stocks import service as service_stocks

routeur = APIRouter(
    prefix="/admin/etablissements/{id_etablissement}/operations",
    tags=["Administration — Opérations"],
)


# --- Personnel ---
@routeur.get("/employes", response_model=list[service_personnel.EmployeLecture])
def lister_employes(
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("personnel.lire")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    return service_personnel.lister_employes(db, id_etablissement=acces[1].id)


@routeur.post(
    "/employes",
    response_model=service_personnel.EmployeLecture,
    status_code=status.HTTP_201_CREATED,
)
def creer_employe(
    donnees: service_personnel.EmployeCreation,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("personnel.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service_personnel.creer_employe(db, etab=etab, donnees=donnees, ctx=ctx)


@routeur.patch("/employes/{id_employe}", response_model=service_personnel.EmployeLecture)
def modifier_employe(
    id_employe: UUID,
    donnees: service_personnel.EmployeMiseAJour,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("personnel.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service_personnel.modifier_employe(
        db, etab=etab, id_employe=id_employe, donnees=donnees, ctx=ctx
    )


# --- Stocks ---
@routeur.get("/stocks/articles", response_model=list[service_stocks.ArticleStockLecture])
def lister_articles(
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("stock.lire")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    _, etab = acces
    return list(
        db.scalars(
            select(ArticleStock)
            .where(ArticleStock.id_etablissement == etab.id)
            .order_by(ArticleStock.nom)
        ).all()
    )


@routeur.post(
    "/stocks/articles",
    response_model=service_stocks.ArticleStockLecture,
    status_code=status.HTTP_201_CREATED,
)
def creer_article(
    donnees: service_stocks.ArticleStockCreation,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("stock.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service_stocks.creer_article_stock(db, etab=etab, donnees=donnees, ctx=ctx)


@routeur.patch("/stocks/articles/{id_article}", response_model=service_stocks.ArticleStockLecture)
def modifier_article(
    id_article: UUID,
    donnees: service_stocks.ArticleStockMiseAJour,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("stock.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service_stocks.modifier_article_stock(
        db, etab=etab, id_article=id_article, donnees=donnees, ctx=ctx
    )


@routeur.get(
    "/stocks/articles/{id_article}/mouvements",
    response_model=list[service_stocks.MouvementStockLecture],
)
def lister_mouvements_article(
    id_article: UUID,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("stock.lire")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    return service_stocks.lister_mouvements_article(
        db, id_etablissement=acces[1].id, id_article=id_article
    )


@routeur.post(
    "/stocks/articles/{id_article}/mouvements",
    response_model=service_stocks.ArticleStockLecture,
)
def mouvement_stock(
    id_article: UUID,
    donnees: service_stocks.MouvementStockCreation,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("stock.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    article, _ = service_stocks.enregistrer_mouvement_stock(
        db, etab=etab, id_article=id_article, donnees=donnees, ctx=ctx
    )
    return article


@routeur.get("/stocks/alertes", response_model=list[service_stocks.ArticleStockLecture])
def alertes_stock(
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("stock.lire")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    return service_stocks.lister_alertes_stock(db, id_etablissement=acces[1].id)


# --- Entretien & Maintenance ---
@routeur.get("/entretien/taches", response_model=list[service_entretien.TacheEntretienLecture])
def lister_taches_entretien(
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("entretien.lire")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    return list(
        db.scalars(
            select(TacheEntretien)
            .where(TacheEntretien.id_etablissement == acces[1].id)
            .order_by(TacheEntretien.cree_le.desc())
        ).all()
    )


@routeur.post(
    "/entretien/taches",
    response_model=service_entretien.TacheEntretienLecture,
    status_code=status.HTTP_201_CREATED,
)
def creer_tache_entretien(
    donnees: service_entretien.TacheEntretienCreation,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("entretien.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service_entretien.creer_tache_entretien(db, etab=etab, donnees=donnees, ctx=ctx)


@routeur.patch(
    "/entretien/taches/{id_tache}",
    response_model=service_entretien.TacheEntretienLecture,
)
def maj_tache_entretien(
    id_tache: UUID,
    donnees: service_entretien.TacheEntretienStatut,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("entretien.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service_entretien.mettre_a_jour_statut_tache(
        db, etab=etab, id_tache=id_tache, statut=donnees.statut, ctx=ctx
    )


@routeur.get("/maintenance/demandes", response_model=list[service_entretien.DemandeMaintenanceLecture])
def lister_demandes_maintenance(
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("entretien.lire")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    return list(
        db.scalars(
            select(DemandeMaintenance)
            .where(DemandeMaintenance.id_etablissement == acces[1].id)
            .order_by(DemandeMaintenance.cree_le.desc())
        ).all()
    )


@routeur.post(
    "/maintenance/demandes",
    response_model=service_entretien.DemandeMaintenanceLecture,
    status_code=status.HTTP_201_CREATED,
)
def creer_demande_maintenance(
    donnees: service_entretien.DemandeMaintenanceCreation,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("entretien.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service_entretien.creer_demande_maintenance(db, etab=etab, donnees=donnees, ctx=ctx)


@routeur.patch(
    "/maintenance/demandes/{id_demande}",
    response_model=service_entretien.DemandeMaintenanceLecture,
)
def maj_demande_maintenance(
    id_demande: UUID,
    donnees: service_entretien.DemandeMaintenanceStatut,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("entretien.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service_entretien.mettre_a_jour_statut_maintenance(
        db, etab=etab, id_demande=id_demande, statut=donnees.statut, ctx=ctx
    )


# --- Restauration ---
@routeur.get("/restauration/produits", response_model=list[service_resto.ProduitRestaurationLecture])
def lister_produits_resto(
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("restauration.lire")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    return list(
        db.scalars(
            select(ProduitRestauration)
            .where(ProduitRestauration.id_etablissement == acces[1].id)
            .order_by(ProduitRestauration.nom)
        ).all()
    )


@routeur.post(
    "/restauration/produits",
    response_model=service_resto.ProduitRestaurationLecture,
    status_code=status.HTTP_201_CREATED,
)
def creer_produit_resto(
    donnees: service_resto.ProduitRestaurationCreation,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("restauration.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    _, etab = acces
    return service_resto.creer_produit_restauration(db, etab=etab, donnees=donnees)


@routeur.patch(
    "/restauration/produits/{id_produit}",
    response_model=service_resto.ProduitRestaurationLecture,
)
def modifier_produit_resto(
    id_produit: UUID,
    donnees: service_resto.ProduitRestaurationMiseAJour,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("restauration.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    _, etab = acces
    return service_resto.modifier_produit_restauration(
        db, etab=etab, id_produit=id_produit, donnees=donnees
    )


@routeur.get(
    "/restauration/commandes",
    response_model=list[service_resto.CommandeRestaurationLecture],
)
def lister_commandes_resto(
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("restauration.lire")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    return list(
        db.scalars(
            select(CommandeRestauration)
            .where(CommandeRestauration.id_etablissement == acces[1].id)
            .order_by(CommandeRestauration.cree_le.desc())
        ).all()
    )


@routeur.post(
    "/restauration/commandes",
    response_model=service_resto.CommandeRestaurationLecture,
    status_code=status.HTTP_201_CREATED,
)
def creer_commande_resto(
    donnees: service_resto.CommandeRestaurationCreation,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("restauration.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service_resto.creer_commande_restauration(db, etab=etab, donnees=donnees, ctx=ctx)


@routeur.patch(
    "/restauration/commandes/{id_commande}",
    response_model=service_resto.CommandeRestaurationLecture,
)
def maj_statut_commande_resto(
    id_commande: UUID,
    donnees: service_resto.CommandeStatutMiseAJour,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("restauration.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service_resto.mettre_a_jour_statut_commande(
        db, etab=etab, id_commande=id_commande, statut=donnees.statut, ctx=ctx
    )
