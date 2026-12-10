"""Service du domaine Finances : Caisses, Mouvements, Clôtures et Dépenses (EF-FIN-007, 008, TA-005)."""

from datetime import datetime, timezone
from decimal import Decimal
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.base_donnees.modeles.finances import Caisse, ClotureCaisse, Depense, MouvementCaisse
from app.base_donnees.modeles.organisation import Etablissement
from app.commun.contexte import ContexteUtilisateur
from app.commun.codes import generer_code_sequentiel
from app.commun.exceptions import ErreurRessourceIntrouvable, ErreurValidation
from app.domaines.audit.service import enregistrer_audit
from app.domaines.finances.schemas import (
    CaisseCreation,
    ClotureCaisseRequete,
    DepenseCreation,
    MouvementCaisseCreation,
    OuvertureCaisseRequete,
)


def creer_caisse(
    db: Session,
    *,
    etab: Etablissement,
    donnees: CaisseCreation,
    ctx: ContexteUtilisateur,
) -> Caisse:
    code = generer_code_sequentiel(
        db,
        nom="caisse",
        prefixe=f"CAI-{etab.code[:8]}",
        id_etablissement=etab.id,
        existe=lambda valeur: db.scalar(
            select(Caisse.id).where(
                Caisse.id_etablissement == etab.id,
                Caisse.code == valeur,
            )
        )
        is not None,
    )

    caisse = Caisse(
        id_etablissement=etab.id,
        code=code,
        nom=donnees.nom,
        cree_par=ctx.utilisateur.id,
        modifie_par=ctx.utilisateur.id,
    )
    db.add(caisse)
    db.commit()
    db.refresh(caisse)
    return caisse


def ouvrir_caisse(
    db: Session,
    *,
    etab: Etablissement,
    id_caisse: UUID,
    donnees: OuvertureCaisseRequete,
    ctx: ContexteUtilisateur,
) -> Caisse:
    caisse = db.scalar(
        select(Caisse)
        .where(Caisse.id == id_caisse, Caisse.id_etablissement == etab.id)
        .with_for_update()
    )
    if not caisse:
        raise ErreurRessourceIntrouvable("Caisse introuvable.")
    if caisse.statut == "OUVERTE":
        raise ErreurValidation("Cette caisse est déjà ouverte.")

    caisse.statut = "OUVERTE"
    caisse.solde_ouverture_htg = donnees.solde_ouverture_htg
    caisse.solde_theorique_htg = donnees.solde_ouverture_htg
    caisse.ouverte_par = ctx.utilisateur.id
    caisse.ouverte_le = datetime.now(timezone.utc)
    caisse.version_ligne += 1

    enregistrer_audit(
        db,
        action="CAISSE_OUVERTE",
        ressource="caisse",
        id_entreprise=etab.id_entreprise,
        id_etablissement=etab.id,
        id_utilisateur=ctx.utilisateur.id,
        auteur_email=ctx.utilisateur.email,
        id_ressource=caisse.id,
        adresse_ip=ctx.adresse_ip,
        details={"solde_ouverture_htg": str(donnees.solde_ouverture_htg)},
    )
    db.commit()
    db.refresh(caisse)
    return caisse


def enregistrer_mouvement_caisse(
    db: Session,
    *,
    etab: Etablissement,
    id_caisse: UUID,
    donnees: MouvementCaisseCreation,
    ctx: ContexteUtilisateur,
) -> MouvementCaisse:
    caisse = db.scalar(
        select(Caisse)
        .where(Caisse.id == id_caisse, Caisse.id_etablissement == etab.id)
        .with_for_update()
    )
    if not caisse:
        raise ErreurRessourceIntrouvable("Caisse introuvable.")
    if caisse.statut != "OUVERTE":
        raise ErreurValidation("La caisse doit être ouverte pour enregistrer un mouvement.")

    if donnees.type_mouvement == "CORRECTION" and donnees.id_mouvement_origine is None:
        raise ErreurValidation("Une écriture compensatoire doit référencer le mouvement d'origine.")

    mouvement = MouvementCaisse(
        id_etablissement=etab.id,
        id_caisse=caisse.id,
        type_mouvement=donnees.type_mouvement,
        sens=donnees.sens,
        montant_htg=donnees.montant_htg,
        devise="HTG",
        motif=donnees.motif,
        id_mouvement_origine=donnees.id_mouvement_origine,
        cree_par=ctx.utilisateur.id,
    )
    db.add(mouvement)

    if donnees.sens == "ENTREE":
        caisse.solde_theorique_htg = (caisse.solde_theorique_htg + donnees.montant_htg).quantize(
            Decimal("0.01")
        )
    else:
        caisse.solde_theorique_htg = (caisse.solde_theorique_htg - donnees.montant_htg).quantize(
            Decimal("0.01")
        )

    enregistrer_audit(
        db,
        action="MOUVEMENT_CAISSE_ENREGISTRE",
        ressource="mouvement_caisse",
        id_entreprise=etab.id_entreprise,
        id_etablissement=etab.id,
        id_utilisateur=ctx.utilisateur.id,
        auteur_email=ctx.utilisateur.email,
        id_ressource=caisse.id,
        adresse_ip=ctx.adresse_ip,
        details={"sens": donnees.sens, "montant_htg": str(donnees.montant_htg), "type": donnees.type_mouvement},
    )
    db.commit()
    db.refresh(mouvement)
    return mouvement


def cloturer_caisse(
    db: Session,
    *,
    etab: Etablissement,
    id_caisse: UUID,
    donnees: ClotureCaisseRequete,
    ctx: ContexteUtilisateur,
) -> ClotureCaisse:
    """Clôture une caisse, calcule le théorique et l'écart explicite (RG-021, TA-005)."""
    caisse = db.scalar(
        select(Caisse)
        .where(Caisse.id == id_caisse, Caisse.id_etablissement == etab.id)
        .with_for_update()
    )
    if not caisse:
        raise ErreurRessourceIntrouvable("Caisse introuvable.")
    if caisse.statut != "OUVERTE":
        raise ErreurValidation("Cette caisse n'est pas ouverte.")

    depuis = caisse.ouverte_le or datetime.min.replace(tzinfo=timezone.utc)
    total_entrees = db.scalar(
        select(func.coalesce(func.sum(MouvementCaisse.montant_htg), Decimal("0.00"))).where(
            MouvementCaisse.id_caisse == caisse.id,
            MouvementCaisse.sens == "ENTREE",
            MouvementCaisse.cree_le >= depuis,
        )
    ) or Decimal("0.00")
    total_sorties = db.scalar(
        select(func.coalesce(func.sum(MouvementCaisse.montant_htg), Decimal("0.00"))).where(
            MouvementCaisse.id_caisse == caisse.id,
            MouvementCaisse.sens == "SORTIE",
            MouvementCaisse.cree_le >= depuis,
        )
    ) or Decimal("0.00")

    theorique = (caisse.solde_ouverture_htg + Decimal(total_entrees) - Decimal(total_sorties)).quantize(
        Decimal("0.01")
    )
    ecart = (donnees.montant_compte_htg - theorique).quantize(Decimal("0.01"))

    if ecart != Decimal("0.00") and not (donnees.commentaire_ecart and donnees.commentaire_ecart.strip()):
        raise ErreurValidation(
            f"Un écart de {ecart} HTG a été constaté ; un commentaire explicatif est obligatoire."
        )

    cloture = ClotureCaisse(
        id_etablissement=etab.id,
        id_caisse=caisse.id,
        solde_ouverture_htg=caisse.solde_ouverture_htg,
        total_entrees_htg=Decimal(total_entrees).quantize(Decimal("0.01")),
        total_sorties_htg=Decimal(total_sorties).quantize(Decimal("0.01")),
        solde_theorique_htg=theorique,
        montant_compte_htg=donnees.montant_compte_htg,
        ecart_htg=ecart,
        commentaire_ecart=donnees.commentaire_ecart,
        statut="SOUMISE",
        soumise_par=ctx.utilisateur.id,
    )
    db.add(cloture)
    caisse.statut = "FERMEE"
    caisse.solde_theorique_htg = theorique
    caisse.version_ligne += 1
    db.flush()

    enregistrer_audit(
        db,
        action="CAISSE_CLOTUREE",
        ressource="cloture_caisse",
        id_entreprise=etab.id_entreprise,
        id_etablissement=etab.id,
        id_utilisateur=ctx.utilisateur.id,
        auteur_email=ctx.utilisateur.email,
        id_ressource=cloture.id,
        adresse_ip=ctx.adresse_ip,
        details={"theorique_htg": str(theorique), "compte_htg": str(donnees.montant_compte_htg), "ecart_htg": str(ecart)},
    )
    db.commit()
    db.refresh(cloture)
    return cloture


def valider_cloture_caisse(
    db: Session,
    *,
    etab: Etablissement,
    id_cloture: UUID,
    ctx: ContexteUtilisateur,
) -> ClotureCaisse:
    cloture = db.get(ClotureCaisse, id_cloture)
    if not cloture or cloture.id_etablissement != etab.id:
        raise ErreurRessourceIntrouvable("Clôture de caisse introuvable.")
    if cloture.statut == "VALIDEE":
        raise ErreurValidation("Cette clôture est déjà validée.")

    cloture.statut = "VALIDEE"
    cloture.validee_par = ctx.utilisateur.id
    cloture.validee_le = datetime.now(timezone.utc)

    enregistrer_audit(
        db,
        action="CLOTURE_CAISSE_VALIDEE",
        ressource="cloture_caisse",
        id_entreprise=etab.id_entreprise,
        id_etablissement=etab.id,
        id_utilisateur=ctx.utilisateur.id,
        auteur_email=ctx.utilisateur.email,
        id_ressource=cloture.id,
        adresse_ip=ctx.adresse_ip,
    )
    db.commit()
    db.refresh(cloture)
    return cloture


def enregistrer_depense(
    db: Session,
    *,
    etab: Etablissement,
    donnees: DepenseCreation,
    ctx: ContexteUtilisateur,
) -> Depense:
    caisse: Caisse | None = None
    if donnees.id_caisse is not None:
        caisse = db.scalar(
            select(Caisse)
            .where(Caisse.id == donnees.id_caisse, Caisse.id_etablissement == etab.id)
            .with_for_update()
        )
        if not caisse or caisse.statut != "OUVERTE":
            raise ErreurValidation("La caisse sélectionnée est introuvable ou fermée.")

    depense = Depense(
        id_etablissement=etab.id,
        id_caisse=caisse.id if caisse else None,
        categorie=donnees.categorie,
        montant_htg=donnees.montant_htg,
        devise="HTG",
        date_depense=donnees.date_depense,
        motif=donnees.motif,
        fournisseur=donnees.fournisseur,
        reference_piece=donnees.reference_piece,
        id_piece_justificative=donnees.id_piece_justificative,
        cree_par=ctx.utilisateur.id,
        modifie_par=ctx.utilisateur.id,
    )
    db.add(depense)
    db.flush()

    if caisse:
        db.add(
            MouvementCaisse(
                id_etablissement=etab.id,
                id_caisse=caisse.id,
                type_mouvement="DECAISSEMENT",
                sens="SORTIE",
                montant_htg=donnees.montant_htg,
                devise="HTG",
                motif=f"Dépense ({donnees.categorie}) : {donnees.motif}",
                reference_origine=str(depense.id),
                cree_par=ctx.utilisateur.id,
            )
        )
        caisse.solde_theorique_htg = (caisse.solde_theorique_htg - donnees.montant_htg).quantize(
            Decimal("0.01")
        )

    enregistrer_audit(
        db,
        action="DEPENSE_ENREGISTREE",
        ressource="depense",
        id_entreprise=etab.id_entreprise,
        id_etablissement=etab.id,
        id_utilisateur=ctx.utilisateur.id,
        auteur_email=ctx.utilisateur.email,
        id_ressource=depense.id,
        adresse_ip=ctx.adresse_ip,
        details={"categorie": donnees.categorie, "montant_htg": str(donnees.montant_htg)},
    )
    db.commit()
    db.refresh(depense)
    return depense
