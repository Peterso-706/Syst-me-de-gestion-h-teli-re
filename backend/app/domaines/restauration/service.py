"""Schémas et service du domaine Restauration (EF-OPS-006)."""

from datetime import datetime, timezone
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.base_donnees.modeles.operations import (
    CommandeRestauration,
    LigneCommandeRestauration,
    ProduitRestauration,
)
from app.base_donnees.modeles.organisation import Etablissement
from app.base_donnees.modeles.reception import PrestationSejour, Sejour
from app.commun.contexte import ContexteUtilisateur
from app.commun.codes import generer_code_sequentiel
from app.commun.exceptions import ErreurRessourceIntrouvable, ErreurValidation
from app.commun.schemas import SchemaEntree


class ProduitRestaurationCreation(SchemaEntree):
    nom: str = Field(..., min_length=2, max_length=150)
    categorie: str = Field(..., min_length=2, max_length=80)
    prix_htg: Decimal = Field(..., ge=Decimal("0.00"), max_digits=18, decimal_places=2)
    disponible: bool = True


class ProduitRestaurationMiseAJour(SchemaEntree):
    nom: str | None = Field(default=None, min_length=2, max_length=150)
    categorie: str | None = Field(default=None, min_length=2, max_length=80)
    prix_htg: Decimal | None = Field(
        default=None, ge=Decimal("0.00"), max_digits=18, decimal_places=2
    )
    disponible: bool | None = None
    actif: bool | None = None


class CommandeStatutMiseAJour(SchemaEntree):
    statut: str = Field(..., pattern="^(OUVERTE|EN_PREPARATION|SERVIE|FACTUREE|ANNULEE)$")


class ProduitRestaurationLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    id_etablissement: UUID
    code: str
    nom: str
    categorie: str
    prix_htg: Decimal
    disponible: bool
    actif: bool


class LigneCommandeSaisie(SchemaEntree):
    id_produit: UUID
    quantite: Decimal = Field(..., gt=Decimal("0.00"), max_digits=12, decimal_places=2)


class CommandeRestaurationCreation(SchemaEntree):
    id_sejour: UUID | None = None
    imputer_au_sejour: bool = False
    lignes: list[LigneCommandeSaisie] = Field(..., min_length=1)


class CommandeRestaurationLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    id_etablissement: UUID
    id_sejour: UUID | None
    numero: str
    statut: str
    montant_total_htg: Decimal
    devise: str
    cree_le: datetime


def creer_produit_restauration(
    db: Session, *, etab: Etablissement, donnees: ProduitRestaurationCreation
) -> ProduitRestauration:
    code = generer_code_sequentiel(
        db,
        nom="produit_restauration",
        prefixe=f"PRD-{etab.code[:8]}",
        id_etablissement=etab.id,
        existe=lambda valeur: db.scalar(
            select(ProduitRestauration.id).where(
                ProduitRestauration.id_etablissement == etab.id,
                ProduitRestauration.code == valeur,
            )
        )
        is not None,
    )
    prod = ProduitRestauration(
        id_etablissement=etab.id,
        **donnees.model_dump(),
        code=code,
    )
    db.add(prod)
    db.commit()
    db.refresh(prod)
    return prod


def creer_commande_restauration(
    db: Session,
    *,
    etab: Etablissement,
    donnees: CommandeRestaurationCreation,
    ctx: ContexteUtilisateur,
) -> CommandeRestauration:
    sejour: Sejour | None = None
    if donnees.id_sejour is not None:
        sejour = db.get(Sejour, donnees.id_sejour)
        if not sejour or sejour.id_etablissement != etab.id or sejour.statut != "ACTIF":
            raise ErreurValidation("Séjour actif introuvable pour imputer la commande.")

    total = Decimal("0.00")
    lignes_a_creer: list[LigneCommandeRestauration] = []

    for l in donnees.lignes:
        prod = db.get(ProduitRestauration, l.id_produit)
        if not prod or prod.id_etablissement != etab.id or not prod.actif or not prod.disponible:
            raise ErreurRessourceIntrouvable("Produit de restauration indisponible ou introuvable.")
        sous_total = (prod.prix_htg * l.quantite).quantize(Decimal("0.01"))
        total += sous_total
        lignes_a_creer.append(
            LigneCommandeRestauration(
                id_etablissement=etab.id,
                id_produit=prod.id,
                quantite=l.quantite,
                prix_unitaire_htg=prod.prix_htg,
                sous_total_htg=sous_total,
            )
        )

    periode = datetime.now(timezone.utc).strftime("%y%m%d")
    numero = generer_code_sequentiel(
        db,
        nom="commande_restauration",
        prefixe=f"CMD-{etab.code[:4]}-{periode}",
        periode=periode,
        id_etablissement=etab.id,
        largeur=6,
        existe=lambda valeur: db.scalar(
            select(CommandeRestauration.id).where(
                CommandeRestauration.id_etablissement == etab.id,
                CommandeRestauration.numero == valeur,
            )
        )
        is not None,
    )
    commande = CommandeRestauration(
        id_etablissement=etab.id,
        id_sejour=sejour.id if sejour else None,
        numero=numero,
        statut="FACTUREE" if (sejour and donnees.imputer_au_sejour) else "OUVERTE",
        montant_total_htg=total.quantize(Decimal("0.01")),
        devise="HTG",
        cree_par=ctx.utilisateur.id,
        modifie_par=ctx.utilisateur.id,
    )
    db.add(commande)
    db.flush()

    for lc in lignes_a_creer:
        lc.id_commande = commande.id
        db.add(lc)

    if sejour and donnees.imputer_au_sejour:
        db.add(
            PrestationSejour(
                id_etablissement=etab.id,
                id_sejour=sejour.id,
                libelle=f"Restauration — Commande {numero}",
                quantite=Decimal("1.00"),
                prix_unitaire_htg=commande.montant_total_htg,
                montant_total_htg=commande.montant_total_htg,
                devise="HTG",
                cree_par=ctx.utilisateur.id,
                modifie_par=ctx.utilisateur.id,
            )
        )

    db.commit()
    db.refresh(commande)
    return commande


def modifier_produit_restauration(
    db: Session,
    *,
    etab: Etablissement,
    id_produit: UUID,
    donnees: ProduitRestaurationMiseAJour,
) -> ProduitRestauration:
    prod = db.get(ProduitRestauration, id_produit)
    if not prod or prod.id_etablissement != etab.id:
        raise ErreurRessourceIntrouvable("Produit introuvable.")
    for champ, val in donnees.model_dump(exclude_unset=True).items():
        setattr(prod, champ, val)
    db.commit()
    db.refresh(prod)
    return prod


def mettre_a_jour_statut_commande(
    db: Session,
    *,
    etab: Etablissement,
    id_commande: UUID,
    statut: str,
    ctx: ContexteUtilisateur,
) -> CommandeRestauration:
    cmd = db.get(CommandeRestauration, id_commande)
    if not cmd or cmd.id_etablissement != etab.id:
        raise ErreurRessourceIntrouvable("Commande introuvable.")
    cmd.statut = statut
    cmd.modifie_par = ctx.utilisateur.id
    db.commit()
    db.refresh(cmd)
    return cmd
