"""Service de calcul des tableaux de bord, rapports consolidés et exports (EF-RAP-001 à 004, CU-06)."""

import csv
import io
from datetime import date, datetime, time, timezone
from decimal import Decimal
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.base_donnees.modeles.facturation import Facture
from app.base_donnees.modeles.finances import Depense
from app.base_donnees.modeles.hebergement import Chambre
from app.base_donnees.modeles.operations import ArticleStock
from app.base_donnees.modeles.organisation import Etablissement
from app.base_donnees.modeles.paiements import Paiement, Remboursement
from app.base_donnees.modeles.reception import Sejour
from app.base_donnees.modeles.reservations import Reservation
from app.commun.contexte import ContexteUtilisateur
from app.commun.exceptions import ErreurPermission, ErreurValidation
from app.domaines.rapports.schemas import (
    RapportConsolideReponse,
    TableauBordEtablissement,
)


def calculer_tableau_bord_etablissement(
    db: Session,
    *,
    etab: Etablissement,
    date_debut: date,
    date_fin: date,
) -> TableauBordEtablissement:
    if date_fin < date_debut:
        raise ErreurValidation("La date de fin doit être postérieure ou égale à la date de début.")

    dt_debut = datetime.combine(date_debut, time.min, tzinfo=timezone.utc)
    dt_fin = datetime.combine(date_fin, time.max, tzinfo=timezone.utc)

    total_chambres = db.scalar(
        select(func.count()).select_from(Chambre).where(
            Chambre.id_etablissement == etab.id, Chambre.actif.is_(True)
        )
    ) or 0
    chambres_occupees = db.scalar(
        select(func.count()).select_from(Chambre).where(
            Chambre.id_etablissement == etab.id,
            Chambre.actif.is_(True),
            Chambre.etat_operationnel == "OCCUPEE",
        )
    ) or 0
    chambres_hs = db.scalar(
        select(func.count()).select_from(Chambre).where(
            Chambre.id_etablissement == etab.id,
            Chambre.actif.is_(True),
            Chambre.statut_commercial == "HORS_SERVICE",
        )
    ) or 0

    taux_occ = (
        (Decimal(chambres_occupees) * Decimal("100") / Decimal(total_chambres)).quantize(
            Decimal("0.01")
        )
        if total_chambres > 0
        else Decimal("0.00")
    )

    reservations_periode = db.scalar(
        select(func.count()).select_from(Reservation).where(
            Reservation.id_etablissement == etab.id,
            Reservation.date_arrivee >= date_debut,
            Reservation.date_arrivee <= date_fin,
        )
    ) or 0
    reservations_confirmees = db.scalar(
        select(func.count()).select_from(Reservation).where(
            Reservation.id_etablissement == etab.id,
            Reservation.date_arrivee >= date_debut,
            Reservation.date_arrivee <= date_fin,
            Reservation.statut.in_(["CONFIRMEE", "EN_COURS", "TERMINEE"]),
        )
    ) or 0
    reservations_annulees = db.scalar(
        select(func.count()).select_from(Reservation).where(
            Reservation.id_etablissement == etab.id,
            Reservation.date_arrivee >= date_debut,
            Reservation.date_arrivee <= date_fin,
            Reservation.statut == "ANNULEE",
        )
    ) or 0

    sejours_actifs = db.scalar(
        select(func.count()).select_from(Sejour).where(
            Sejour.id_etablissement == etab.id,
            Sejour.statut == "ACTIF",
        )
    ) or 0

    total_facture = db.scalar(
        select(func.coalesce(func.sum(Facture.montant_total_htg), Decimal("0.00"))).where(
            Facture.id_etablissement == etab.id,
            Facture.statut != "BROUILLON",
            Facture.date_emission >= dt_debut,
            Facture.date_emission <= dt_fin,
        )
    ) or Decimal("0.00")

    total_encaisse = db.scalar(
        select(func.coalesce(func.sum(Paiement.montant_htg), Decimal("0.00"))).where(
            Paiement.id_etablissement == etab.id,
            Paiement.statut == "CONFIRME",
            Paiement.date_paiement >= dt_debut,
            Paiement.date_paiement <= dt_fin,
        )
    ) or Decimal("0.00")

    total_rembourse = db.scalar(
        select(func.coalesce(func.sum(Remboursement.montant_htg), Decimal("0.00"))).where(
            Remboursement.id_etablissement == etab.id,
            Remboursement.statut == "CONFIRME",
            Remboursement.date_remboursement >= dt_debut,
            Remboursement.date_remboursement <= dt_fin,
        )
    ) or Decimal("0.00")

    total_depenses = db.scalar(
        select(func.coalesce(func.sum(Depense.montant_htg), Decimal("0.00"))).where(
            Depense.id_etablissement == etab.id,
            Depense.date_depense >= date_debut,
            Depense.date_depense <= date_fin,
        )
    ) or Decimal("0.00")

    alertes_stock = db.scalar(
        select(func.count()).select_from(ArticleStock).where(
            ArticleStock.id_etablissement == etab.id,
            ArticleStock.actif.is_(True),
            ArticleStock.quantite_actuelle <= ArticleStock.seuil_alerte,
        )
    ) or 0

    return TableauBordEtablissement(
        id_etablissement=etab.id,
        nom_etablissement=etab.nom,
        date_debut=date_debut,
        date_fin=date_fin,
        devise="HTG",
        total_chambres=total_chambres,
        chambres_occupees=chambres_occupees,
        chambres_hors_service=chambres_hs,
        taux_occupation_pourcent=taux_occ,
        reservations_periode=reservations_periode,
        reservations_confirmees=reservations_confirmees,
        reservations_annulees=reservations_annulees,
        sejours_actifs=sejours_actifs,
        total_facture_htg=Decimal(total_facture).quantize(Decimal("0.01")),
        total_encaisse_htg=Decimal(total_encaisse).quantize(Decimal("0.01")),
        total_rembourse_htg=Decimal(total_rembourse).quantize(Decimal("0.01")),
        total_depenses_htg=Decimal(total_depenses).quantize(Decimal("0.01")),
        alertes_stock=alertes_stock,
    )


def calculer_rapport_consolide(
    db: Session,
    *,
    ctx: ContexteUtilisateur,
    date_debut: date,
    date_fin: date,
    ids_etablissements: list[UUID] | None = None,
) -> RapportConsolideReponse:
    if not ctx.id_entreprise:
        raise ErreurValidation("Aucune entreprise associée au compte.")

    req = select(Etablissement).where(Etablissement.id_entreprise == ctx.id_entreprise)
    if ids_etablissements:
        for id_e in ids_etablissements:
            if not ctx.a_acces_etablissement(id_e):
                raise ErreurPermission("Un établissement demandé est hors de votre périmètre.")
        req = req.where(Etablissement.id.in_(ids_etablissements))

    etabs = list(db.scalars(req.order_by(Etablissement.nom)).all())
    details = [
        calculer_tableau_bord_etablissement(db, etab=e, date_debut=date_debut, date_fin=date_fin)
        for e in etabs
    ]

    total_chambres = sum(d.total_chambres for d in details)
    total_occupees = sum(d.chambres_occupees for d in details)
    taux_global = (
        (Decimal(total_occupees) * Decimal("100") / Decimal(total_chambres)).quantize(
            Decimal("0.01")
        )
        if total_chambres > 0
        else Decimal("0.00")
    )
    total_facture = sum((d.total_facture_htg for d in details), Decimal("0.00"))
    total_encaisse = sum((d.total_encaisse_htg for d in details), Decimal("0.00"))
    total_rembourse = sum((d.total_rembourse_htg for d in details), Decimal("0.00"))
    total_depenses = sum((d.total_depenses_htg for d in details), Decimal("0.00"))
    resultat_net = (total_encaisse - total_rembourse - total_depenses).quantize(Decimal("0.01"))

    return RapportConsolideReponse(
        id_entreprise=ctx.id_entreprise,
        date_debut=date_debut,
        date_fin=date_fin,
        devise="HTG",
        etablissements_inclus=[e.id for e in etabs],
        total_chambres=total_chambres,
        total_chambres_occupees=total_occupees,
        taux_occupation_global_pourcent=taux_global,
        total_facture_htg=total_facture.quantize(Decimal("0.01")),
        total_encaisse_htg=total_encaisse.quantize(Decimal("0.01")),
        total_rembourse_htg=total_rembourse.quantize(Decimal("0.01")),
        total_depenses_htg=total_depenses.quantize(Decimal("0.01")),
        resultat_net_caisse_htg=resultat_net,
        details_etablissements=details,
    )


def exporter_tableau_bord_csv(rapport: TableauBordEtablissement) -> str:
    """Exporte les indicateurs d'un établissement au format CSV UTF-8 (EF-RAP-004)."""
    tampon = io.StringIO()
    ecrivain = csv.writer(tampon, delimiter=";")
    ecrivain.writerow(["Établissement", "Période début", "Période fin", "Devise", "Indicateur", "Valeur"])
    lignes = [
        ("Total chambres", rapport.total_chambres),
        ("Chambres occupées", rapport.chambres_occupees),
        ("Taux d'occupation (%)", rapport.taux_occupation_pourcent),
        ("Réservations sur période", rapport.reservations_periode),
        ("Total facturé (HTG)", rapport.total_facture_htg),
        ("Total encaissé (HTG)", rapport.total_encaisse_htg),
        ("Total remboursé (HTG)", rapport.total_rembourse_htg),
        ("Total dépenses (HTG)", rapport.total_depenses_htg),
        ("Alertes stock", rapport.alertes_stock),
    ]
    for libelle, val in lignes:
        ecrivain.writerow([
            rapport.nom_etablissement,
            rapport.date_debut.isoformat(),
            rapport.date_fin.isoformat(),
            rapport.devise,
            libelle,
            str(val),
        ])
    return tampon.getvalue()
