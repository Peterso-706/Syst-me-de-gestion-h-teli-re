"""Service du domaine Facturation (EF-FIN-001, 002, 009, RG-014, RG-016 à 019)."""

from datetime import datetime, timezone
from decimal import Decimal
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.base_donnees.modeles.clients import Client
from app.base_donnees.modeles.facturation import (
    ConfigurationFiscale,
    Facture,
    LigneFacture,
    NoteCredit,
)
from app.base_donnees.modeles.organisation import Etablissement
from app.base_donnees.modeles.paiements import Paiement
from app.commun.contexte import ContexteUtilisateur
from app.commun.codes import generer_code_sequentiel
from app.commun.exceptions import ErreurRessourceIntrouvable, ErreurValidation
from app.domaines.audit.service import enregistrer_audit
from app.domaines.facturation.schemas import (
    ConfigurationFiscaleCreation,
    ConfigurationFiscaleMiseAJour,
    FactureCreation,
    FactureDetailReponse,
    FactureLecture,
    NoteCreditCreation,
)


def _generer_numero_facture(db: Session, etab: Etablissement) -> str:
    periode = datetime.now(timezone.utc).strftime("%Y%m%d")
    return generer_code_sequentiel(
        db,
        nom="facture",
        prefixe=f"FAC-{etab.code[:5]}-{periode}",
        periode=periode,
        id_etablissement=etab.id,
        largeur=6,
        existe=lambda valeur: db.scalar(
            select(Facture.id).where(
                Facture.id_etablissement == etab.id,
                Facture.numero == valeur,
            )
        )
        is not None,
    )


def _generer_numero_avoir(db: Session, etab: Etablissement) -> str:
    periode = datetime.now(timezone.utc).strftime("%Y%m%d")
    return generer_code_sequentiel(
        db,
        nom="note_credit",
        prefixe=f"AVO-{etab.code[:5]}-{periode}",
        periode=periode,
        id_etablissement=etab.id,
        largeur=6,
        existe=lambda valeur: db.scalar(
            select(NoteCredit.id).where(
                NoteCredit.id_etablissement == etab.id,
                NoteCredit.numero == valeur,
            )
        )
        is not None,
    )


def creer_configuration_fiscale(
    db: Session,
    *,
    etab: Etablissement,
    donnees: ConfigurationFiscaleCreation,
    ctx: ContexteUtilisateur,
) -> ConfigurationFiscale:
    code = generer_code_sequentiel(
        db,
        nom="configuration_fiscale",
        prefixe=f"TAX-{etab.code[:8]}",
        id_etablissement=etab.id,
        existe=lambda valeur: db.scalar(
            select(ConfigurationFiscale.id).where(
                ConfigurationFiscale.id_etablissement == etab.id,
                ConfigurationFiscale.code == valeur,
            )
        )
        is not None,
    )

    taxe = ConfigurationFiscale(
        id_etablissement=etab.id,
        code=code,
        nom=donnees.nom,
        taux=donnees.taux,
        description=donnees.description,
        cree_par=ctx.utilisateur.id,
        modifie_par=ctx.utilisateur.id,
    )
    db.add(taxe)
    db.commit()
    db.refresh(taxe)
    return taxe


def modifier_configuration_fiscale(
    db: Session,
    *,
    etab: Etablissement,
    id_taxe: UUID,
    donnees: ConfigurationFiscaleMiseAJour,
    ctx: ContexteUtilisateur,
) -> ConfigurationFiscale:
    taxe = db.get(ConfigurationFiscale, id_taxe)
    if not taxe or taxe.id_etablissement != etab.id:
        raise ErreurRessourceIntrouvable("Configuration fiscale introuvable.")
    for champ, val in donnees.model_dump(exclude_unset=True).items():
        setattr(taxe, champ, val)
    taxe.modifie_par = ctx.utilisateur.id
    enregistrer_audit(
        db,
        action="CONFIGURATION_FISCALE_MODIFIEE",
        ressource="configuration_fiscale",
        id_entreprise=etab.id_entreprise,
        id_etablissement=etab.id,
        id_utilisateur=ctx.utilisateur.id,
        auteur_email=ctx.utilisateur.email,
        id_ressource=taxe.id,
        adresse_ip=ctx.adresse_ip,
    )
    db.commit()
    db.refresh(taxe)
    return taxe


def creer_facture(
    db: Session,
    *,
    etab: Etablissement,
    donnees: FactureCreation,
    ctx: ContexteUtilisateur,
) -> Facture:
    client = db.get(Client, donnees.id_client)
    if not client or client.id_etablissement != etab.id:
        raise ErreurRessourceIntrouvable("Client introuvable dans cet établissement.")

    total_ht = Decimal("0.00")
    total_remise = Decimal("0.00")
    total_taxes = Decimal("0.00")
    total_ttc = Decimal("0.00")

    lignes_modeles: list[LigneFacture] = []
    for l in donnees.lignes:
        brut = (l.quantite * l.prix_unitaire_htg).quantize(Decimal("0.01"))
        remise = min(l.remise_htg, brut)
        base_imposable = (brut - remise).quantize(Decimal("0.01"))
        taxe = (base_imposable * l.taux_taxe).quantize(Decimal("0.01"))
        ttc = (base_imposable + taxe).quantize(Decimal("0.01"))

        total_ht += brut
        total_remise += remise
        total_taxes += taxe
        total_ttc += ttc

        lignes_modeles.append(
            LigneFacture(
                id_etablissement=etab.id,
                description=l.description,
                quantite=l.quantite,
                prix_unitaire_htg=l.prix_unitaire_htg,
                remise_htg=remise,
                taux_taxe=l.taux_taxe,
                montant_taxes_htg=taxe,
                montant_total_htg=ttc,
            )
        )

    facture = Facture(
        id_etablissement=etab.id,
        id_client=client.id,
        id_reservation=donnees.id_reservation,
        id_sejour=donnees.id_sejour,
        numero=_generer_numero_facture(db, etab),
        statut="EMISE",
        montant_ht_htg=total_ht,
        montant_remise_htg=total_remise,
        montant_taxes_htg=total_taxes,
        montant_total_htg=total_ttc,
        devise="HTG",
        notes=donnees.notes,
        cree_par=ctx.utilisateur.id,
        modifie_par=ctx.utilisateur.id,
    )
    db.add(facture)
    db.flush()

    for lm in lignes_modeles:
        lm.id_facture = facture.id
        db.add(lm)

    enregistrer_audit(
        db,
        action="FACTURE_EMISE",
        ressource="facture",
        id_entreprise=etab.id_entreprise,
        id_etablissement=etab.id,
        id_utilisateur=ctx.utilisateur.id,
        auteur_email=ctx.utilisateur.email,
        id_ressource=facture.id,
        adresse_ip=ctx.adresse_ip,
        details={"numero": facture.numero, "montant_total_htg": str(total_ttc)},
    )
    db.commit()
    db.refresh(facture)
    return facture


def calculer_solde_facture(db: Session, *, facture: Facture) -> tuple[Decimal, Decimal, Decimal]:
    """Retourne (total_paye_confirme, total_notes_credit, solde_restant) en HTG (RG-013, RG-014, TA-003)."""
    total_paye = db.scalar(
        select(func.coalesce(func.sum(Paiement.montant_htg), Decimal("0.00"))).where(
            Paiement.id_etablissement == facture.id_etablissement,
            Paiement.id_facture == facture.id,
            Paiement.statut == "CONFIRME",
        )
    ) or Decimal("0.00")

    total_avoirs = db.scalar(
        select(func.coalesce(func.sum(NoteCredit.montant_htg), Decimal("0.00"))).where(
            NoteCredit.id_etablissement == facture.id_etablissement,
            NoteCredit.id_facture_origine == facture.id,
        )
    ) or Decimal("0.00")

    solde = max(Decimal("0.00"), facture.montant_total_htg - total_paye - total_avoirs).quantize(
        Decimal("0.01")
    )
    return Decimal(total_paye).quantize(Decimal("0.01")), Decimal(total_avoirs).quantize(Decimal("0.01")), solde


def obtenir_detail_facture(db: Session, *, id_etablissement: UUID, id_facture: UUID) -> FactureDetailReponse:
    facture = db.scalar(
        select(Facture)
        .options(joinedload(Facture.lignes))
        .where(Facture.id == id_facture, Facture.id_etablissement == id_etablissement)
    )
    if not facture:
        raise ErreurRessourceIntrouvable("Facture introuvable.")

    paye, avoirs, solde = calculer_solde_facture(db, facture=facture)
    return FactureDetailReponse(
        facture=FactureLecture.model_validate(facture),
        total_paye_confirme_htg=paye,
        total_notes_credit_htg=avoirs,
        solde_restant_htg=solde,
    )


def emettre_note_credit(
    db: Session,
    *,
    etab: Etablissement,
    id_facture: UUID,
    donnees: NoteCreditCreation,
    ctx: ContexteUtilisateur,
) -> NoteCredit:
    """Émet un avoir sans modifier silencieusement la facture d'origine (EF-FIN-009, RG-019)."""
    facture = db.get(Facture, id_facture)
    if not facture or facture.id_etablissement != etab.id:
        raise ErreurRessourceIntrouvable("Facture introuvable.")
    if facture.statut == "BROUILLON":
        raise ErreurValidation("Impossible d'émettre un avoir sur une facture en brouillon.")

    _, avoirs_existants, _ = calculer_solde_facture(db, facture=facture)
    if avoirs_existants + donnees.montant_htg > facture.montant_total_htg:
        raise ErreurValidation("Le montant total des avoirs ne peut pas dépasser le montant de la facture.")

    avoir = NoteCredit(
        id_etablissement=etab.id,
        id_facture_origine=facture.id,
        numero=_generer_numero_avoir(db, etab),
        motif=donnees.motif,
        montant_htg=donnees.montant_htg,
        devise="HTG",
        cree_par=ctx.utilisateur.id,
    )
    db.add(avoir)
    if avoirs_existants + donnees.montant_htg == facture.montant_total_htg:
        facture.statut = "ANNULEE_PAR_AVOIR"
        facture.version_ligne += 1

    enregistrer_audit(
        db,
        action="NOTE_CREDIT_EMISE",
        ressource="note_credit",
        id_entreprise=etab.id_entreprise,
        id_etablissement=etab.id,
        id_utilisateur=ctx.utilisateur.id,
        auteur_email=ctx.utilisateur.email,
        id_ressource=facture.id,
        adresse_ip=ctx.adresse_ip,
        details={"numero_avoir": avoir.numero, "montant_htg": str(donnees.montant_htg), "motif": donnees.motif},
    )
    db.commit()
    db.refresh(avoir)
    return avoir
