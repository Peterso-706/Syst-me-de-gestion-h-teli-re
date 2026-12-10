"""Service du domaine Réception : Arrivées, Séjours, Changements de chambre et Départs (EF-REC-001 à 007)."""

from datetime import date, datetime, timezone
from decimal import Decimal
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.base_donnees.modeles.clients import Occupant
from app.base_donnees.modeles.facturation import Facture, NoteCredit
from app.base_donnees.modeles.hebergement import Chambre
from app.base_donnees.modeles.operations import TacheEntretien
from app.base_donnees.modeles.organisation import Etablissement
from app.base_donnees.modeles.paiements import Paiement
from app.base_donnees.modeles.reception import (
    ChangementChambre,
    PrestationSejour,
    Sejour,
)
from app.base_donnees.modeles.reservations import HistoriqueReservation, Reservation
from app.commun.contexte import ContexteUtilisateur
from app.commun.exceptions import (
    ErreurConflit,
    ErreurRessourceIntrouvable,
    ErreurValidation,
)
from app.domaines.audit.service import enregistrer_audit
from app.domaines.chambres.service import est_chambre_disponible
from app.domaines.reception.schemas import (
    ArriveeRequete,
    ChangementChambreRequete,
    DepartReponse,
    DepartRequete,
    PrestationSejourCreation,
    SejourLecture,
)


def lister_arrivees_attendues(
    db: Session, *, id_etablissement: UUID, date_cible: date
) -> list[Reservation]:
    return list(
        db.scalars(
            select(Reservation)
            .options(joinedload(Reservation.chambres_reservees))
            .where(
                Reservation.id_etablissement == id_etablissement,
                Reservation.date_arrivee == date_cible,
                Reservation.statut == "CONFIRMEE",
            )
            .order_by(Reservation.reference)
        )
        .unique()
        .all()
    )


def enregistrer_arrivee(
    db: Session,
    *,
    etab: Etablissement,
    donnees: ArriveeRequete,
    ctx: ContexteUtilisateur,
) -> Sejour:
    reservation = db.scalar(
        select(Reservation)
        .options(joinedload(Reservation.chambres_reservees))
        .where(
            Reservation.id == donnees.id_reservation,
            Reservation.id_etablissement == etab.id,
        )
    )
    if not reservation:
        raise ErreurRessourceIntrouvable("Réservation introuvable.")
    if reservation.statut != "CONFIRMEE":
        raise ErreurValidation(
            f"Impossible d'enregistrer l'arrivée : la réservation est au statut '{reservation.statut}'."
        )

    occupants = list(
        db.scalars(
            select(Occupant).where(
                Occupant.id_etablissement == etab.id,
                Occupant.id_reservation == reservation.id,
            )
        ).all()
    )
    nombre_voyageurs = reservation.nb_adultes + reservation.nb_enfants
    if len(occupants) != nombre_voyageurs:
        raise ErreurValidation(
            f"Il faut enregistrer les {nombre_voyageurs} voyageurs avant le check-in."
        )
    non_verifies = [
        occupant
        for occupant in occupants
        if not occupant.identite_verifiee
        or not occupant.type_piece
        or not occupant.numero_piece
    ]
    if non_verifies:
        raise ErreurValidation(
            "Chaque occupant doit présenter une pièce d'identité enregistrée et vérifiée avant le check-in."
        )

    id_chambre_cible = donnees.id_chambre
    if id_chambre_cible is None:
        if not reservation.chambres_reservees:
            raise ErreurValidation("Aucune chambre affectée à cette réservation.")
        id_chambre_cible = reservation.chambres_reservees[0].id_chambre

    chambre = db.scalar(
        select(Chambre)
        .where(Chambre.id == id_chambre_cible, Chambre.id_etablissement == etab.id)
        .with_for_update()
    )
    if not chambre:
        raise ErreurRessourceIntrouvable("Chambre introuvable dans cet établissement.")
    if not chambre.actif or chambre.statut_commercial != "DISPONIBLE":
        raise ErreurConflit("CHAMBRE_NON_VENDABLE", "La chambre sélectionnée est hors service ou bloquée.")
    if chambre.etat_operationnel == "OCCUPEE":
        raise ErreurConflit("CHAMBRE_OCCUPEE", "La chambre sélectionnée est déjà occupée.")

    sejour = Sejour(
        id_etablissement=etab.id,
        id_reservation=reservation.id,
        id_client=reservation.id_client,
        id_chambre_actuelle=chambre.id,
        statut="ACTIF",
        date_depart_prevue=reservation.date_depart,
        operateur_arrivee_id=ctx.utilisateur.id,
        observations=donnees.observations,
        cree_par=ctx.utilisateur.id,
        modifie_par=ctx.utilisateur.id,
    )
    db.add(sejour)

    reservation.statut = "EN_COURS"
    reservation.modifie_par = ctx.utilisateur.id
    reservation.version_ligne += 1
    chambre.etat_operationnel = "OCCUPEE"
    chambre.version_ligne += 1

    db.add(
        HistoriqueReservation(
            id_etablissement=etab.id,
            id_reservation=reservation.id,
            ancien_statut="CONFIRMEE",
            nouveau_statut="EN_COURS",
            motif="Arrivée enregistrée",
            cree_par=ctx.utilisateur.id,
        )
    )
    enregistrer_audit(
        db,
        action="ARRIVEE_ENREGISTREE",
        ressource="sejour",
        id_entreprise=etab.id_entreprise,
        id_etablissement=etab.id,
        id_utilisateur=ctx.utilisateur.id,
        auteur_email=ctx.utilisateur.email,
        id_ressource=reservation.id,
        adresse_ip=ctx.adresse_ip,
        details={"chambre": chambre.numero},
    )
    db.commit()
    db.refresh(sejour)
    return sejour


def changer_chambre_sejour(
    db: Session,
    *,
    etab: Etablissement,
    id_sejour: UUID,
    donnees: ChangementChambreRequete,
    ctx: ContexteUtilisateur,
) -> Sejour:
    sejour = db.get(Sejour, id_sejour)
    if not sejour or sejour.id_etablissement != etab.id:
        raise ErreurRessourceIntrouvable("Séjour introuvable.")
    if sejour.statut != "ACTIF":
        raise ErreurValidation("Impossible de changer de chambre sur un séjour clôturé.")

    ancienne_chambre = db.get(Chambre, sejour.id_chambre_actuelle)
    nouvelle_chambre = db.scalar(
        select(Chambre)
        .where(
            Chambre.id == donnees.id_nouvelle_chambre,
            Chambre.id_etablissement == etab.id,
        )
        .with_for_update()
    )
    if not nouvelle_chambre:
        raise ErreurRessourceIntrouvable("Nouvelle chambre introuvable.")
    if nouvelle_chambre.etat_operationnel == "OCCUPEE":
        raise ErreurConflit("CHAMBRE_OCCUPEE", "La nouvelle chambre est déjà occupée.")

    aujourd_hui = datetime.now(timezone.utc).date()
    if not est_chambre_disponible(
        db,
        id_etablissement=etab.id,
        chambre=nouvelle_chambre,
        date_arrivee=aujourd_hui,
        date_depart=sejour.date_depart_prevue,
        exclure_reservation_id=sejour.id_reservation,
    ):
        raise ErreurConflit("CONFLIT_DISPONIBILITE", "La nouvelle chambre n'est pas disponible.")

    if ancienne_chambre:
        ancienne_chambre.etat_operationnel = "A_NETTOYER"
        ancienne_chambre.version_ligne += 1

    nouvelle_chambre.etat_operationnel = "OCCUPEE"
    nouvelle_chambre.version_ligne += 1

    db.add(
        ChangementChambre(
            id_etablissement=etab.id,
            id_sejour=sejour.id,
            id_ancienne_chambre=sejour.id_chambre_actuelle,
            id_nouvelle_chambre=nouvelle_chambre.id,
            motif=donnees.motif,
            cree_par=ctx.utilisateur.id,
        )
    )
    sejour.id_chambre_actuelle = nouvelle_chambre.id
    sejour.modifie_par = ctx.utilisateur.id
    sejour.version_ligne += 1

    enregistrer_audit(
        db,
        action="SEJOUR_CHANGEMENT_CHAMBRE",
        ressource="sejour",
        id_entreprise=etab.id_entreprise,
        id_etablissement=etab.id,
        id_utilisateur=ctx.utilisateur.id,
        auteur_email=ctx.utilisateur.email,
        id_ressource=sejour.id,
        adresse_ip=ctx.adresse_ip,
        details={"motif": donnees.motif, "nouvelle_chambre": nouvelle_chambre.numero},
    )
    db.commit()
    db.refresh(sejour)
    return sejour


def ajouter_prestation_sejour(
    db: Session,
    *,
    etab: Etablissement,
    id_sejour: UUID,
    donnees: PrestationSejourCreation,
    ctx: ContexteUtilisateur,
) -> PrestationSejour:
    sejour = db.get(Sejour, id_sejour)
    if not sejour or sejour.id_etablissement != etab.id:
        raise ErreurRessourceIntrouvable("Séjour introuvable.")
    if sejour.statut != "ACTIF":
        raise ErreurValidation("Impossible d'ajouter une prestation sur un séjour clôturé.")

    total = (donnees.quantite * donnees.prix_unitaire_htg).quantize(Decimal("0.01"))
    prestation = PrestationSejour(
        id_etablissement=etab.id,
        id_sejour=sejour.id,
        libelle=donnees.libelle,
        quantite=donnees.quantite,
        prix_unitaire_htg=donnees.prix_unitaire_htg,
        montant_total_htg=total,
        devise="HTG",
        cree_par=ctx.utilisateur.id,
        modifie_par=ctx.utilisateur.id,
    )
    db.add(prestation)
    db.commit()
    db.refresh(prestation)
    return prestation


def _calculer_solde_sejour(db: Session, *, id_etablissement: UUID, sejour: Sejour) -> Decimal:
    """Calcule le solde restant du séjour : factures émises - paiements confirmés - notes de crédit (RG-014)."""
    factures = db.scalars(
        select(Facture).where(
            Facture.id_etablissement == id_etablissement,
            Facture.statut != "BROUILLON",
            (Facture.id_sejour == sejour.id) | (Facture.id_reservation == sejour.id_reservation),
        )
    ).all()
    if not factures:
        return Decimal("0.00")

    ids_factures = [f.id for f in factures]
    total_facture = sum((f.montant_total_htg for f in factures), Decimal("0.00"))

    total_paye = db.scalar(
        select(func.coalesce(func.sum(Paiement.montant_htg), Decimal("0.00"))).where(
            Paiement.id_etablissement == id_etablissement,
            Paiement.id_facture.in_(ids_factures),
            Paiement.statut == "CONFIRME",
        )
    ) or Decimal("0.00")

    total_avoirs = db.scalar(
        select(func.coalesce(func.sum(NoteCredit.montant_htg), Decimal("0.00"))).where(
            NoteCredit.id_etablissement == id_etablissement,
            NoteCredit.id_facture_origine.in_(ids_factures),
        )
    ) or Decimal("0.00")

    return (total_facture - total_paye - total_avoirs).quantize(Decimal("0.01"))


def enregistrer_depart(
    db: Session,
    *,
    etab: Etablissement,
    id_sejour: UUID,
    donnees: DepartRequete,
    ctx: ContexteUtilisateur,
) -> DepartReponse:
    sejour = db.get(Sejour, id_sejour)
    if not sejour or sejour.id_etablissement != etab.id:
        raise ErreurRessourceIntrouvable("Séjour introuvable.")
    if sejour.statut != "ACTIF":
        raise ErreurValidation("Ce séjour est déjà clôturé.")

    solde = _calculer_solde_sejour(db, id_etablissement=etab.id, sejour=sejour)
    if solde > Decimal("0.00") and not donnees.autoriser_solde_ouvert:
        raise ErreurValidation(
            f"Un solde de {solde} HTG reste dû avant la clôture du séjour.",
            details={"solde_restant_htg": str(solde), "devise": "HTG"},
        )

    maintenant = datetime.now(timezone.utc)
    sejour.statut = "CLOTURE"
    sejour.date_depart_reelle = maintenant
    sejour.operateur_depart_id = ctx.utilisateur.id
    if donnees.observations:
        sejour.observations = donnees.observations
    sejour.modifie_par = ctx.utilisateur.id
    sejour.version_ligne += 1

    reservation = db.get(Reservation, sejour.id_reservation)
    if reservation:
        reservation.statut = "TERMINEE"
        reservation.modifie_par = ctx.utilisateur.id
        reservation.version_ligne += 1
        db.add(
            HistoriqueReservation(
                id_etablissement=etab.id,
                id_reservation=reservation.id,
                ancien_statut="EN_COURS",
                nouveau_statut="TERMINEE",
                motif="Départ enregistré",
                cree_par=ctx.utilisateur.id,
            )
        )

    chambre = db.get(Chambre, sejour.id_chambre_actuelle)
    if chambre:
        chambre.etat_operationnel = "A_NETTOYER"
        chambre.version_ligne += 1

    # EF-REC-006 : création automatique de la tâche d'entretien après départ
    tache = TacheEntretien(
        id_etablissement=etab.id,
        id_chambre=sejour.id_chambre_actuelle,
        id_sejour=sejour.id,
        titre=f"Nettoyage après départ — Chambre {chambre.numero if chambre else ''}".strip(),
        priorite="HAUTE",
        statut="A_FAIRE",
        cree_par=ctx.utilisateur.id,
        modifie_par=ctx.utilisateur.id,
    )
    db.add(tache)
    db.flush()

    enregistrer_audit(
        db,
        action="DEPART_ENREGISTRE",
        ressource="sejour",
        id_entreprise=etab.id_entreprise,
        id_etablissement=etab.id,
        id_utilisateur=ctx.utilisateur.id,
        auteur_email=ctx.utilisateur.email,
        id_ressource=sejour.id,
        adresse_ip=ctx.adresse_ip,
        details={"solde_restant_htg": str(solde)},
    )
    db.commit()
    db.refresh(sejour)

    return DepartReponse(
        sejour=SejourLecture.model_validate(sejour),
        solde_restant_htg=solde,
        devise="HTG",
        id_tache_entretien=tache.id,
    )
