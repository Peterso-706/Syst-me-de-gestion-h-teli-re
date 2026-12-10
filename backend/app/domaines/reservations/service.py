"""Service du domaine Réservations avec verrouillage concurrent et machine à états (EF-RES-003 à 011, RG-005 à 012, TA-002)."""

from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from uuid import UUID
from zoneinfo import ZoneInfo

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.base_donnees.modeles.clients import Client, Occupant
from app.base_donnees.modeles.facturation import ConfigurationFiscale
from app.base_donnees.modeles.hebergement import CategorieChambre, Chambre
from app.base_donnees.modeles.organisation import Etablissement
from app.base_donnees.modeles.reservations import (
    ChambreReservee,
    HistoriqueReservation,
    Reservation,
)
from app.commun.contexte import ContexteUtilisateur
from app.commun.codes import generer_code_sequentiel
from app.commun.exceptions import (
    ErreurConflit,
    ErreurRessourceIntrouvable,
    ErreurValidation,
)
from app.domaines.audit.service import enregistrer_audit
from app.domaines.chambres.service import (
    calculer_prix_sejour_heure_categorie,
    calculer_prix_sejour_categorie,
    est_chambre_disponible,
)
from app.domaines.reservations.schemas import (
    OccupantSaisie,
    OccupantVerification,
    ReservationCreation,
    ReservationModification,
)

TRANSITIONS_AUTORISEES: dict[str, set[str]] = {
    "BROUILLON": {"EN_ATTENTE", "ANNULEE"},
    "EN_ATTENTE": {"CONFIRMEE", "EXPIREE", "ANNULEE"},
    "CONFIRMEE": {"EN_COURS", "ANNULEE", "NON_PRESENTE"},
    "EN_COURS": {"TERMINEE"},
    "TERMINEE": set(),
    "ANNULEE": set(),
    "EXPIREE": set(),
    "NON_PRESENTE": set(),
}


def _generer_reference_reservation(db: Session, etab: Etablissement) -> str:
    periode = datetime.now(timezone.utc).strftime("%y%m%d")
    return generer_code_sequentiel(
        db,
        nom="reservation",
        prefixe=f"RES-{etab.code[:6]}-{periode}",
        periode=periode,
        id_etablissement=etab.id,
        largeur=6,
        existe=lambda valeur: db.scalar(
            select(Reservation.id).where(
                Reservation.id_etablissement == etab.id,
                Reservation.reference == valeur,
            )
        )
        is not None,
    )


def _calculer_taxes_etablissement(
    db: Session, *, id_etablissement: UUID, montant_imposable: Decimal
) -> Decimal:
    taxes = db.scalars(
        select(ConfigurationFiscale).where(
            ConfigurationFiscale.id_etablissement == id_etablissement,
            ConfigurationFiscale.actif.is_(True),
        )
    ).all()
    total_taxes = Decimal("0.00")
    for t in taxes:
        total_taxes += (montant_imposable * t.taux).quantize(Decimal("0.01"))
    return total_taxes


def _verrouiller_et_verifier_chambres(
    db: Session,
    *,
    id_etablissement: UUID,
    ids_chambres: list[UUID],
    date_arrivee: date,
    date_depart: date,
    nb_personnes: int,
    mode_sejour: str = "JOUR",
    date_heure_arrivee: datetime | None = None,
    date_heure_depart: datetime | None = None,
    exclure_reservation_id: UUID | None = None,
) -> list[tuple[Chambre, CategorieChambre]]:
    """Verrouille les chambres cible (SELECT FOR UPDATE) et vérifie leur disponibilité atomiquement (TA-002)."""
    ids_uniques = sorted(set(ids_chambres))
    chambres = list(
        db.scalars(
            select(Chambre)
            .where(
                Chambre.id_etablissement == id_etablissement,
                Chambre.id.in_(ids_uniques),
            )
            .order_by(Chambre.id)
            .with_for_update()
        ).all()
    )
    if len(chambres) != len(ids_uniques):
        raise ErreurRessourceIntrouvable("Une ou plusieurs chambres sont introuvables dans cet établissement.")

    resultat: list[tuple[Chambre, CategorieChambre]] = []
    capacite_totale = 0
    for chambre in chambres:
        if not est_chambre_disponible(
            db,
            id_etablissement=id_etablissement,
            chambre=chambre,
            date_arrivee=date_arrivee,
            date_depart=date_depart,
            mode_sejour=mode_sejour,
            date_heure_arrivee=date_heure_arrivee,
            date_heure_depart=date_heure_depart,
            exclure_reservation_id=exclure_reservation_id,
        ):
            raise ErreurConflit(
                "CONFLIT_DISPONIBILITE",
                f"La chambre {chambre.numero} n'est pas disponible pour la période demandée.",
            )
        cat = db.get(CategorieChambre, chambre.id_categorie)
        if not cat:
            raise ErreurRessourceIntrouvable("Catégorie de chambre introuvable.")
        capacite_totale += cat.capacite_max
        resultat.append((chambre, cat))
    if nb_personnes > capacite_totale:
        raise ErreurValidation(
            f"La capacité des chambres sélectionnées est de {capacite_totale} personne(s), "
            f"mais {nb_personnes} sont indiquées."
        )
    return resultat


def _normaliser_periode_horaire(
    *,
    etab: Etablissement,
    date_heure_arrivee: datetime,
    date_heure_depart: datetime,
) -> tuple[datetime, datetime, date, date]:
    fuseau = ZoneInfo(etab.fuseau_horaire)

    def locale(value: datetime) -> datetime:
        if value.tzinfo is None:
            return value.replace(tzinfo=fuseau)
        return value.astimezone(fuseau)

    arrivee_locale = locale(date_heure_arrivee)
    depart_locale = locale(date_heure_depart)
    if depart_locale <= arrivee_locale:
        raise ErreurValidation("L'heure de départ doit être postérieure à l'heure d'arrivée.")
    if (depart_locale - arrivee_locale).total_seconds() < 3600:
        raise ErreurValidation("Un séjour à l'heure doit durer au moins une heure.")
    date_debut = arrivee_locale.date()
    date_fin = max(depart_locale.date(), date_debut + timedelta(days=1))
    return (
        arrivee_locale.astimezone(timezone.utc),
        depart_locale.astimezone(timezone.utc),
        date_debut,
        date_fin,
    )


def creer_reservation(
    db: Session,
    *,
    etab: Etablissement,
    donnees: ReservationCreation,
    ctx: ContexteUtilisateur | None = None,
) -> Reservation:
    if etab.statut != "ACTIF":
        raise ErreurValidation("Cet établissement est désactivé et n'accepte plus de réservations.")

    if donnees.mode_sejour == "JOUR" and donnees.date_depart <= donnees.date_arrivee:
        raise ErreurValidation("La date de départ doit être strictement postérieure à la date d'arrivée.")

    if donnees.mode_sejour == "HEURE":
        if not donnees.date_heure_arrivee or not donnees.date_heure_depart:
            raise ErreurValidation("La période horaire est obligatoire.")
        date_heure_arrivee, date_heure_depart, date_arrivee, date_depart = (
            _normaliser_periode_horaire(
                etab=etab,
                date_heure_arrivee=donnees.date_heure_arrivee,
                date_heure_depart=donnees.date_heure_depart,
            )
        )
    else:
        date_arrivee = donnees.date_arrivee
        date_depart = donnees.date_depart
        date_heure_arrivee = None
        date_heure_depart = None

    client = db.get(Client, donnees.id_client)
    if not client or client.id_etablissement != etab.id:
        raise ErreurRessourceIntrouvable("Client introuvable dans cet établissement.")

    chambres_cats = _verrouiller_et_verifier_chambres(
        db,
        id_etablissement=etab.id,
        ids_chambres=donnees.ids_chambres,
        date_arrivee=date_arrivee,
        date_depart=date_depart,
        nb_personnes=donnees.nb_adultes + donnees.nb_enfants,
        mode_sejour=donnees.mode_sejour,
        date_heure_arrivee=date_heure_arrivee,
        date_heure_depart=date_heure_depart,
    )

    nb_nuits = (date_depart - date_arrivee).days
    montant_ht = Decimal("0.00")
    lignes_chambres: list[ChambreReservee] = []

    for chambre, cat in chambres_cats:
        if donnees.mode_sejour == "HEURE":
            sous_total, tarif_heure, nb_heures, details = (
                calculer_prix_sejour_heure_categorie(
                    db,
                    id_etablissement=etab.id,
                    categorie=cat,
                    date_heure_arrivee=date_heure_arrivee,
                    date_heure_depart=date_heure_depart,
                )
            )
            tarif_moyen = Decimal("0.00")
        else:
            sous_total, details = calculer_prix_sejour_categorie(
                db,
                id_etablissement=etab.id,
                categorie=cat,
                date_arrivee=date_arrivee,
                date_depart=date_depart,
            )
            tarif_moyen = (sous_total / Decimal(nb_nuits)).quantize(
                Decimal("0.01")
            )
            tarif_heure = None
            nb_heures = None
        montant_ht += sous_total
        lignes_chambres.append(
            ChambreReservee(
                id_etablissement=etab.id,
                id_chambre=chambre.id,
                id_categorie=cat.id,
                date_arrivee=date_arrivee,
                date_depart=date_depart,
                mode_sejour=donnees.mode_sejour,
                date_heure_arrivee=date_heure_arrivee,
                date_heure_depart=date_heure_depart,
                tarif_nuit_htg=tarif_moyen,
                nb_nuits=nb_nuits if donnees.mode_sejour == "JOUR" else 0,
                tarif_heure_htg=tarif_heure,
                nb_heures=nb_heures,
                sous_total_htg=sous_total,
                detail_tarif_json={
                    "nuits" if donnees.mode_sejour == "JOUR" else "heures": details
                },
            )
        )

    remise = min(donnees.montant_remise_htg, montant_ht)
    imposable = max(Decimal("0.00"), montant_ht - remise)
    taxes = _calculer_taxes_etablissement(db, id_etablissement=etab.id, montant_imposable=imposable)
    total = (imposable + taxes).quantize(Decimal("0.01"))

    expire_le = None
    if donnees.statut_initial == "EN_ATTENTE":
        expire_le = datetime.now(timezone.utc) + timedelta(
            minutes=etab.delai_expiration_provisoire_min
        )

    reservation = Reservation(
        id_etablissement=etab.id,
        id_client=client.id,
        reference=_generer_reference_reservation(db, etab),
        canal=donnees.canal,
        date_arrivee=date_arrivee,
        date_depart=date_depart,
        mode_sejour=donnees.mode_sejour,
        date_heure_arrivee=date_heure_arrivee,
        date_heure_depart=date_heure_depart,
        nb_adultes=donnees.nb_adultes,
        nb_enfants=donnees.nb_enfants,
        statut=donnees.statut_initial,
        montant_ht_htg=montant_ht,
        montant_remise_htg=remise,
        montant_taxes_htg=taxes,
        montant_total_htg=total,
        devise="HTG",
        politique_annulation_figee=etab.politique_annulation,
        expire_le=expire_le,
        notes_client=donnees.notes_client,
        notes_internes=donnees.notes_internes,
        cree_par=ctx.utilisateur.id if ctx else None,
        modifie_par=ctx.utilisateur.id if ctx else None,
    )
    db.add(reservation)
    db.flush()

    for cr in lignes_chambres:
        cr.id_reservation = reservation.id
        db.add(cr)

    occupants = list(donnees.occupants)
    if not occupants:
        occupants = [
            OccupantSaisie(
                nom=client.nom,
                prenom=client.prenom,
                telephone=client.telephone,
                type_piece=client.type_piece,
                numero_piece=client.numero_piece,
                est_principal=True,
            )
        ]
    if len(occupants) > donnees.nb_adultes + donnees.nb_enfants:
        raise ErreurValidation(
            "Le nombre d'occupants ne peut pas dépasser le nombre de voyageurs réservé."
        )
    for occ in occupants:
        db.add(
            Occupant(
                id_etablissement=etab.id,
                id_reservation=reservation.id,
                identite_verifiee=False,
                **occ.model_dump(),
            )
        )

    db.add(
        HistoriqueReservation(
            id_etablissement=etab.id,
            id_reservation=reservation.id,
            ancien_statut=None,
            nouveau_statut=reservation.statut,
            motif="Création de la réservation",
            cree_par=ctx.utilisateur.id if ctx else None,
        )
    )

    enregistrer_audit(
        db,
        action="RESERVATION_CREEE",
        ressource="reservation",
        id_entreprise=etab.id_entreprise,
        id_etablissement=etab.id,
        id_utilisateur=ctx.utilisateur.id if ctx else None,
        auteur_email=ctx.utilisateur.email if ctx else None,
        id_ressource=reservation.id,
        adresse_ip=ctx.adresse_ip if ctx else None,
        details={"reference": reservation.reference, "statut": reservation.statut, "total_htg": str(total)},
    )
    db.commit()
    db.refresh(reservation)
    return reservation


def modifier_reservation(
    db: Session,
    *,
    etab: Etablissement,
    id_reservation: UUID,
    donnees: ReservationModification,
    ctx: ContexteUtilisateur,
) -> Reservation:
    reservation = db.scalar(
        select(Reservation)
        .options(joinedload(Reservation.chambres_reservees))
        .where(
            Reservation.id == id_reservation,
            Reservation.id_etablissement == etab.id,
        )
    )
    if not reservation:
        raise ErreurRessourceIntrouvable("Réservation introuvable.")
    if reservation.statut in {"TERMINEE", "ANNULEE", "EXPIREE", "NON_PRESENTE"}:
        raise ErreurValidation("Cette réservation ne peut plus être modifiée.")

    mode_sejour = donnees.mode_sejour or reservation.mode_sejour
    if mode_sejour == "HEURE":
        arrivee_source = donnees.date_heure_arrivee or reservation.date_heure_arrivee
        depart_source = donnees.date_heure_depart or reservation.date_heure_depart
        if arrivee_source is None or depart_source is None:
            raise ErreurValidation("La période horaire est obligatoire.")
        date_heure_arrivee, date_heure_depart, nouvelle_arrivee, nouveau_depart = (
            _normaliser_periode_horaire(
                etab=etab,
                date_heure_arrivee=arrivee_source,
                date_heure_depart=depart_source,
            )
        )
    else:
        nouvelle_arrivee = donnees.date_arrivee or reservation.date_arrivee
        nouveau_depart = donnees.date_depart or reservation.date_depart
        if nouveau_depart <= nouvelle_arrivee:
            raise ErreurValidation(
                "La date de départ doit être strictement postérieure à la date d'arrivée."
            )
        date_heure_arrivee = None
        date_heure_depart = None

    ids_chambres = donnees.ids_chambres or [cr.id_chambre for cr in reservation.chambres_reservees]
    nb_adultes = donnees.nb_adultes or reservation.nb_adultes
    nb_enfants = (
        donnees.nb_enfants
        if donnees.nb_enfants is not None
        else reservation.nb_enfants
    )

    if (
        donnees.date_arrivee is not None
        or donnees.date_depart is not None
        or donnees.mode_sejour is not None
        or donnees.date_heure_arrivee is not None
        or donnees.date_heure_depart is not None
        or donnees.ids_chambres is not None
        or donnees.montant_remise_htg is not None
        or donnees.nb_adultes is not None
        or donnees.nb_enfants is not None
    ):
        chambres_cats = _verrouiller_et_verifier_chambres(
            db,
            id_etablissement=etab.id,
            ids_chambres=ids_chambres,
            date_arrivee=nouvelle_arrivee,
            date_depart=nouveau_depart,
            nb_personnes=nb_adultes + nb_enfants,
            mode_sejour=mode_sejour,
            date_heure_arrivee=date_heure_arrivee,
            date_heure_depart=date_heure_depart,
            exclure_reservation_id=reservation.id,
        )
        for cr in list(reservation.chambres_reservees):
            db.delete(cr)
        db.flush()

        nb_nuits = (nouveau_depart - nouvelle_arrivee).days
        montant_ht = Decimal("0.00")
        for chambre, cat in chambres_cats:
            if mode_sejour == "HEURE":
                sous_total, tarif_heure, nb_heures, details = (
                    calculer_prix_sejour_heure_categorie(
                        db,
                        id_etablissement=etab.id,
                        categorie=cat,
                        date_heure_arrivee=date_heure_arrivee,
                        date_heure_depart=date_heure_depart,
                    )
                )
                tarif_moyen = Decimal("0.00")
            else:
                sous_total, details = calculer_prix_sejour_categorie(
                    db,
                    id_etablissement=etab.id,
                    categorie=cat,
                    date_arrivee=nouvelle_arrivee,
                    date_depart=nouveau_depart,
                )
                tarif_moyen = (sous_total / Decimal(nb_nuits)).quantize(
                    Decimal("0.01")
                )
                tarif_heure = None
                nb_heures = None
            montant_ht += sous_total
            db.add(
                ChambreReservee(
                    id_etablissement=etab.id,
                    id_reservation=reservation.id,
                    id_chambre=chambre.id,
                    id_categorie=cat.id,
                    date_arrivee=nouvelle_arrivee,
                    date_depart=nouveau_depart,
                    mode_sejour=mode_sejour,
                    date_heure_arrivee=date_heure_arrivee,
                    date_heure_depart=date_heure_depart,
                    tarif_nuit_htg=tarif_moyen,
                    nb_nuits=nb_nuits if mode_sejour == "JOUR" else 0,
                    tarif_heure_htg=tarif_heure,
                    nb_heures=nb_heures,
                    sous_total_htg=sous_total,
                    detail_tarif_json={
                        "nuits" if mode_sejour == "JOUR" else "heures": details
                    },
                )
            )

        remise = (
            donnees.montant_remise_htg
            if donnees.montant_remise_htg is not None
            else reservation.montant_remise_htg
        )
        remise = min(remise, montant_ht)
        imposable = max(Decimal("0.00"), montant_ht - remise)
        taxes = _calculer_taxes_etablissement(db, id_etablissement=etab.id, montant_imposable=imposable)
        reservation.date_arrivee = nouvelle_arrivee
        reservation.date_depart = nouveau_depart
        reservation.mode_sejour = mode_sejour
        reservation.date_heure_arrivee = date_heure_arrivee
        reservation.date_heure_depart = date_heure_depart
        reservation.montant_ht_htg = montant_ht
        reservation.montant_remise_htg = remise
        reservation.montant_taxes_htg = taxes
        reservation.montant_total_htg = (imposable + taxes).quantize(Decimal("0.01"))

    if donnees.nb_adultes is not None:
        reservation.nb_adultes = donnees.nb_adultes
    if donnees.nb_enfants is not None:
        reservation.nb_enfants = donnees.nb_enfants
    if donnees.notes_client is not None:
        reservation.notes_client = donnees.notes_client
    if donnees.notes_internes is not None:
        reservation.notes_internes = donnees.notes_internes

    reservation.modifie_par = ctx.utilisateur.id
    reservation.version_ligne += 1

    enregistrer_audit(
        db,
        action="RESERVATION_MODIFIEE",
        ressource="reservation",
        id_entreprise=etab.id_entreprise,
        id_etablissement=etab.id,
        id_utilisateur=ctx.utilisateur.id,
        auteur_email=ctx.utilisateur.email,
        id_ressource=reservation.id,
        adresse_ip=ctx.adresse_ip,
    )
    db.commit()
    db.refresh(reservation)
    return reservation


def transitionner_statut_reservation(
    db: Session,
    *,
    etab: Etablissement,
    id_reservation: UUID,
    nouveau_statut: str,
    motif: str | None,
    ctx: ContexteUtilisateur,
) -> Reservation:
    reservation = db.scalar(
        select(Reservation)
        .options(joinedload(Reservation.chambres_reservees))
        .where(
            Reservation.id == id_reservation,
            Reservation.id_etablissement == etab.id,
        )
    )
    if not reservation:
        raise ErreurRessourceIntrouvable("Réservation introuvable.")

    autorises = TRANSITIONS_AUTORISEES.get(reservation.statut, set())
    if nouveau_statut not in autorises:
        raise ErreurValidation(
            f"Transition de statut interdite : {reservation.statut} -> {nouveau_statut}."
        )

    if nouveau_statut == "CONFIRMEE":
        ids_chambres = [cr.id_chambre for cr in reservation.chambres_reservees]
        _verrouiller_et_verifier_chambres(
            db,
            id_etablissement=etab.id,
            ids_chambres=ids_chambres,
            date_arrivee=reservation.date_arrivee,
            date_depart=reservation.date_depart,
            nb_personnes=reservation.nb_adultes + reservation.nb_enfants,
            mode_sejour=reservation.mode_sejour,
            date_heure_arrivee=reservation.date_heure_arrivee,
            date_heure_depart=reservation.date_heure_depart,
            exclure_reservation_id=reservation.id,
        )
        reservation.expire_le = None

    ancien = reservation.statut
    reservation.statut = nouveau_statut
    if nouveau_statut == "ANNULEE":
        reservation.motif_annulation = motif
    reservation.modifie_par = ctx.utilisateur.id
    reservation.version_ligne += 1

    db.add(
        HistoriqueReservation(
            id_etablissement=etab.id,
            id_reservation=reservation.id,
            ancien_statut=ancien,
            nouveau_statut=nouveau_statut,
            motif=motif,
            cree_par=ctx.utilisateur.id,
        )
    )
    enregistrer_audit(
        db,
        action=f"RESERVATION_{nouveau_statut}",
        ressource="reservation",
        id_entreprise=etab.id_entreprise,
        id_etablissement=etab.id,
        id_utilisateur=ctx.utilisateur.id,
        auteur_email=ctx.utilisateur.email,
        id_ressource=reservation.id,
        adresse_ip=ctx.adresse_ip,
        details={"ancien_statut": ancien, "nouveau_statut": nouveau_statut, "motif": motif},
    )
    db.commit()
    db.refresh(reservation)
    return reservation


def ajouter_occupants_reservation(
    db: Session,
    *,
    id_etablissement: UUID,
    id_reservation: UUID,
    occupants: list[OccupantSaisie],
) -> list[Occupant]:
    reservation = db.get(Reservation, id_reservation)
    if not reservation or reservation.id_etablissement != id_etablissement:
        raise ErreurRessourceIntrouvable("Réservation introuvable.")
    existants = list(
        db.scalars(
            select(Occupant).where(
                Occupant.id_etablissement == id_etablissement,
                Occupant.id_reservation == id_reservation,
            )
        ).all()
    )
    nombre_voyageurs = reservation.nb_adultes + reservation.nb_enfants
    if len(existants) + len(occupants) > nombre_voyageurs:
        raise ErreurValidation(
            f"La réservation prévoit {nombre_voyageurs} voyageur(s) au total."
        )
    if any(occ.est_principal for occ in existants) and any(
        occ.est_principal for occ in occupants
    ):
        raise ErreurValidation("Un seul occupant peut être désigné comme principal.")
    crees = []
    for occ in occupants:
        o = Occupant(
            id_etablissement=id_etablissement,
            id_reservation=reservation.id,
            **occ.model_dump(),
        )
        db.add(o)
        crees.append(o)
    db.commit()
    for o in crees:
        db.refresh(o)
    return crees


def verifier_identite_occupant(
    db: Session,
    *,
    id_etablissement: UUID,
    id_reservation: UUID,
    id_occupant: UUID,
    donnees: OccupantVerification,
) -> Occupant:
    reservation = db.get(Reservation, id_reservation)
    if not reservation or reservation.id_etablissement != id_etablissement:
        raise ErreurRessourceIntrouvable("Réservation introuvable.")
    occupant = db.get(Occupant, id_occupant)
    if (
        not occupant
        or occupant.id_etablissement != id_etablissement
        or occupant.id_reservation != id_reservation
    ):
        raise ErreurRessourceIntrouvable("Occupant introuvable.")
    occupant.type_piece = donnees.type_piece
    occupant.numero_piece = donnees.numero_piece
    occupant.identite_verifiee = donnees.identite_verifiee
    db.commit()
    db.refresh(occupant)
    return occupant


def expirer_reservations_echues(db: Session) -> int:
    """Fait expirer les réservations provisoires EN_ATTENTE dont le délai est dépassé (EF-RES-010, RG-012)."""
    maintenant = datetime.now(timezone.utc)
    echues = db.scalars(
        select(Reservation).where(
            Reservation.statut == "EN_ATTENTE",
            Reservation.expire_le.is_not(None),
            Reservation.expire_le <= maintenant,
        )
    ).all()
    for r in echues:
        r.statut = "EXPIREE"
        r.version_ligne += 1
        db.add(
            HistoriqueReservation(
                id_etablissement=r.id_etablissement,
                id_reservation=r.id,
                ancien_statut="EN_ATTENTE",
                nouveau_statut="EXPIREE",
                motif="Expiration automatique du délai provisoire",
            )
        )
    if echues:
        db.commit()
    return len(echues)


def lister_reservations(
    db: Session,
    *,
    id_etablissement: UUID,
    statut: str | None = None,
    date_debut: date | None = None,
    date_fin: date | None = None,
    decalage: int = 0,
    limite: int = 20,
) -> tuple[list[Reservation], int]:
    req = select(Reservation).options(joinedload(Reservation.chambres_reservees)).where(
        Reservation.id_etablissement == id_etablissement
    )
    cnt = select(func.count()).select_from(Reservation).where(
        Reservation.id_etablissement == id_etablissement
    )
    if statut:
        req = req.where(Reservation.statut == statut)
        cnt = cnt.where(Reservation.statut == statut)
    if date_debut:
        req = req.where(Reservation.date_arrivee >= date_debut)
        cnt = cnt.where(Reservation.date_arrivee >= date_debut)
    if date_fin:
        req = req.where(Reservation.date_depart <= date_fin)
        cnt = cnt.where(Reservation.date_depart <= date_fin)

    total = db.scalar(cnt) or 0
    elements = list(
        db.scalars(req.order_by(Reservation.date_arrivee.desc()).offset(decalage).limit(limite))
        .unique()
        .all()
    )
    return elements, total
