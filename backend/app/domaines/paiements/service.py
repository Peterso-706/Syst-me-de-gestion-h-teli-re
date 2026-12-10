"""Service du domaine Paiements et Remboursements avec idempotence (EF-FIN-003 à 006, 010, TA-003, TA-004)."""

from collections.abc import Callable
from datetime import datetime, timezone
from decimal import Decimal
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.base_donnees.modeles.facturation import Facture
from app.base_donnees.modeles.finances import Caisse, MouvementCaisse
from app.base_donnees.modeles.organisation import Etablissement
from app.base_donnees.modeles.paiements import Paiement, Remboursement
from app.commun.contexte import ContexteUtilisateur
from app.commun.codes import generer_code_sequentiel
from app.commun.exceptions import ErreurRessourceIntrouvable, ErreurValidation
from app.commun.idempotence import (
    enregistrer_reponse_idempotente,
    rechercher_reponse_idempotente,
)
from app.domaines.audit.service import enregistrer_audit
from app.domaines.facturation.service import calculer_solde_facture
from app.domaines.paiements.schemas import (
    PaiementCreation,
    PaiementLecture,
    RecuPaiementLecture,
    RemboursementCreation,
    RemboursementLecture,
)


def _generer_reference(
    db: Session,
    *,
    prefixe: str,
    nom_sequence: str,
    etab: Etablissement,
    existe: Callable[[str], bool],
) -> str:
    periode = datetime.now(timezone.utc).strftime("%y%m%d%H%M")
    return generer_code_sequentiel(
        db,
        nom=nom_sequence,
        prefixe=f"{prefixe}-{etab.code[:4]}-{periode}",
        periode=periode,
        id_etablissement=etab.id,
        largeur=6,
        existe=existe,
    )


def enregistrer_paiement(
    db: Session,
    *,
    etab: Etablissement,
    donnees: PaiementCreation,
    ctx: ContexteUtilisateur,
    cle_idempotence_header: str | None = None,
) -> tuple[dict, bool]:
    """Enregistre un paiement idempotent et met à jour facture + caisse (TA-003, TA-004)."""
    cle = cle_idempotence_header or donnees.cle_idempotence
    deja = rechercher_reponse_idempotente(
        db, id_etablissement=etab.id, cle=cle, operation="ENREGISTRER_PAIEMENT"
    )
    if deja:
        return deja.reponse_json, True

    facture = db.scalar(
        select(Facture)
        .where(Facture.id == donnees.id_facture, Facture.id_etablissement == etab.id)
        .with_for_update()
    )
    if not facture:
        raise ErreurRessourceIntrouvable("Facture introuvable.")
    if facture.statut in {"BROUILLON", "ANNULEE_PAR_AVOIR"}:
        raise ErreurValidation("Impossible d'encaisser sur cette facture.")

    _, _, solde_actuel = calculer_solde_facture(db, facture=facture)
    if donnees.statut == "CONFIRME" and donnees.montant_htg > solde_actuel:
        raise ErreurValidation(
            f"Le montant ({donnees.montant_htg} HTG) dépasse le solde restant ({solde_actuel} HTG)."
        )

    caisse: Caisse | None = None
    if donnees.id_caisse is not None:
        caisse = db.scalar(
            select(Caisse)
            .where(Caisse.id == donnees.id_caisse, Caisse.id_etablissement == etab.id)
            .with_for_update()
        )
        if not caisse or caisse.statut != "OUVERTE":
            raise ErreurValidation("La caisse sélectionnée est introuvable ou fermée.")

    reference = _generer_reference(
        db,
        prefixe="PAY",
        nom_sequence="paiement",
        etab=etab,
        existe=lambda valeur: db.scalar(
            select(Paiement.id).where(
                Paiement.id_etablissement == etab.id,
                Paiement.reference == valeur,
            )
        )
        is not None,
    )
    numero_recu = (
        _generer_reference(
            db,
            prefixe="REC",
            nom_sequence="recu",
            etab=etab,
            existe=lambda valeur: db.scalar(
                select(Paiement.id).where(
                    Paiement.id_etablissement == etab.id,
                    Paiement.numero_recu == valeur,
                )
            )
            is not None,
        )
        if donnees.statut == "CONFIRME"
        else None
    )

    paiement = Paiement(
        id_etablissement=etab.id,
        id_facture=facture.id,
        id_caisse=caisse.id if caisse else None,
        reference=reference,
        cle_idempotence=cle,
        moyen=donnees.moyen,
        statut=donnees.statut,
        montant_htg=donnees.montant_htg,
        devise="HTG",
        operateur_id=ctx.utilisateur.id,
        numero_recu=numero_recu,
        notes=donnees.notes,
    )
    db.add(paiement)
    db.flush()

    if donnees.statut == "CONFIRME":
        if caisse:
            db.add(
                MouvementCaisse(
                    id_etablissement=etab.id,
                    id_caisse=caisse.id,
                    type_mouvement="ENCAISSEMENT",
                    sens="ENTREE",
                    montant_htg=donnees.montant_htg,
                    devise="HTG",
                    motif=f"Encaissement facture {facture.numero}",
                    reference_origine=paiement.reference,
                    cree_par=ctx.utilisateur.id,
                )
            )
            caisse.solde_theorique_htg = (
                caisse.solde_theorique_htg + donnees.montant_htg
            ).quantize(Decimal("0.01"))

        _, _, nouveau_solde = calculer_solde_facture(db, facture=facture)
        facture.statut = "PAYEE" if nouveau_solde == Decimal("0.00") else "PAYEE_PARTIELLEMENT"
        facture.version_ligne += 1

    reponse_dict = PaiementLecture.model_validate(paiement).model_dump(mode="json")
    enregistrer_reponse_idempotente(
        db,
        id_etablissement=etab.id,
        cle=cle,
        operation="ENREGISTRER_PAIEMENT",
        code_statut_http=201,
        reponse_json=reponse_dict,
    )
    enregistrer_audit(
        db,
        action="PAIEMENT_ENREGISTRE",
        ressource="paiement",
        id_entreprise=etab.id_entreprise,
        id_etablissement=etab.id,
        id_utilisateur=ctx.utilisateur.id,
        auteur_email=ctx.utilisateur.email,
        id_ressource=paiement.id,
        adresse_ip=ctx.adresse_ip,
        details={"montant_htg": str(donnees.montant_htg), "statut": donnees.statut, "moyen": donnees.moyen},
    )
    db.commit()
    return reponse_dict, False


def obtenir_recu_paiement(
    db: Session, *, etab: Etablissement, id_paiement: UUID
) -> RecuPaiementLecture:
    paiement = db.get(Paiement, id_paiement)
    if not paiement or paiement.id_etablissement != etab.id:
        raise ErreurRessourceIntrouvable("Paiement introuvable.")
    if paiement.statut != "CONFIRME" or not paiement.numero_recu:
        raise ErreurValidation("Aucun reçu disponible tant que le paiement n'est pas confirmé.")
    facture = db.get(Facture, paiement.id_facture)
    return RecuPaiementLecture(
        numero_recu=paiement.numero_recu,
        reference_paiement=paiement.reference,
        numero_facture=facture.numero if facture else "-",
        montant_htg=paiement.montant_htg,
        devise=paiement.devise,
        moyen=paiement.moyen,
        date_paiement=paiement.date_paiement,
        etablissement_nom=etab.nom,
    )


def enregistrer_remboursement(
    db: Session,
    *,
    etab: Etablissement,
    donnees: RemboursementCreation,
    ctx: ContexteUtilisateur,
    cle_idempotence_header: str | None = None,
) -> tuple[dict, bool]:
    cle = cle_idempotence_header or donnees.cle_idempotence
    deja = rechercher_reponse_idempotente(
        db, id_etablissement=etab.id, cle=cle, operation="ENREGISTRER_REMBOURSEMENT"
    )
    if deja:
        return deja.reponse_json, True

    paiement = db.get(Paiement, donnees.id_paiement_origine)
    if not paiement or paiement.id_etablissement != etab.id:
        raise ErreurRessourceIntrouvable("Paiement d'origine introuvable.")
    if paiement.statut != "CONFIRME":
        raise ErreurValidation("Seul un paiement confirmé peut faire l'objet d'un remboursement.")

    deja_rembourse = db.scalar(
        select(func.coalesce(func.sum(Remboursement.montant_htg), Decimal("0.00"))).where(
            Remboursement.id_paiement_origine == paiement.id,
            Remboursement.statut == "CONFIRME",
        )
    ) or Decimal("0.00")

    if Decimal(deja_rembourse) + donnees.montant_htg > paiement.montant_htg:
        raise ErreurValidation("Le remboursement dépasse le montant disponible sur le paiement d'origine.")

    caisse: Caisse | None = None
    if donnees.id_caisse is not None:
        caisse = db.scalar(
            select(Caisse)
            .where(Caisse.id == donnees.id_caisse, Caisse.id_etablissement == etab.id)
            .with_for_update()
        )
        if not caisse or caisse.statut != "OUVERTE":
            raise ErreurValidation("La caisse sélectionnée est introuvable ou fermée.")

    remb = Remboursement(
        id_etablissement=etab.id,
        id_paiement_origine=paiement.id,
        id_caisse=caisse.id if caisse else None,
        reference=_generer_reference(
            db,
            prefixe="RMB",
            nom_sequence="remboursement",
            etab=etab,
            existe=lambda valeur: db.scalar(
                select(Remboursement.id).where(
                    Remboursement.id_etablissement == etab.id,
                    Remboursement.reference == valeur,
                )
            )
            is not None,
        ),
        cle_idempotence=cle,
        montant_htg=donnees.montant_htg,
        devise="HTG",
        motif=donnees.motif,
        statut="CONFIRME",
        operateur_id=ctx.utilisateur.id,
    )
    db.add(remb)
    db.flush()

    if Decimal(deja_rembourse) + donnees.montant_htg == paiement.montant_htg:
        paiement.statut = "REMBOURSE"

    if caisse:
        db.add(
            MouvementCaisse(
                id_etablissement=etab.id,
                id_caisse=caisse.id,
                type_mouvement="REMBOURSEMENT",
                sens="SORTIE",
                montant_htg=donnees.montant_htg,
                devise="HTG",
                motif=f"Remboursement : {donnees.motif}",
                reference_origine=remb.reference,
                cree_par=ctx.utilisateur.id,
            )
        )
        caisse.solde_theorique_htg = (
            caisse.solde_theorique_htg - donnees.montant_htg
        ).quantize(Decimal("0.01"))

    reponse_dict = RemboursementLecture.model_validate(remb).model_dump(mode="json")
    enregistrer_reponse_idempotente(
        db,
        id_etablissement=etab.id,
        cle=cle,
        operation="ENREGISTRER_REMBOURSEMENT",
        code_statut_http=201,
        reponse_json=reponse_dict,
    )
    enregistrer_audit(
        db,
        action="REMBOURSEMENT_ENREGISTRE",
        ressource="remboursement",
        id_entreprise=etab.id_entreprise,
        id_etablissement=etab.id,
        id_utilisateur=ctx.utilisateur.id,
        auteur_email=ctx.utilisateur.email,
        id_ressource=remb.id,
        adresse_ip=ctx.adresse_ip,
        details={"montant_htg": str(donnees.montant_htg), "motif": donnees.motif},
    )
    db.commit()
    return reponse_dict, False
