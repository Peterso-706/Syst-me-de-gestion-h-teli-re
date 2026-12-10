"""Service du domaine Hébergement : Chambres, Tarifs, Blocages et Disponibilité (EF-CHB-001 à 007)."""

from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal
from math import ceil
from uuid import UUID
from zoneinfo import ZoneInfo

from sqlalchemy import and_, or_, select
from sqlalchemy.orm import Session

from app.base_donnees.modeles.hebergement import (
    BlocageChambre,
    CategorieChambre,
    Chambre,
    ChambreEquipement,
    Equipement,
    HistoriqueStatutChambre,
    Tarif,
)
from app.base_donnees.modeles.organisation import Etablissement
from app.base_donnees.modeles.reservations import ChambreReservee, Reservation
from app.commun.contexte import ContexteUtilisateur
from app.commun.codes import generer_code_sequentiel, prochain_numero_chambre
from app.commun.exceptions import ErreurPermission, ErreurRessourceIntrouvable, ErreurValidation
from app.domaines.audit.service import enregistrer_audit
from app.domaines.chambres.schemas import (
    BlocageChambreCreation,
    BlocageChambreMiseAJour,
    CategorieChambreCreation,
    CategorieChambreMiseAJour,
    ChambreCreation,
    ChambreMiseAJour,
    ChambreStatutMiseAJour,
    DisponibiliteChambreReponse,
    EquipementCreation,
    EquipementMiseAJour,
    TarifCreation,
    TarifMiseAJour,
)

STATUTS_RESERVATION_BLOQUANTS = {"CONFIRMEE", "EN_COURS"}


def creer_categorie(
    db: Session,
    *,
    id_etablissement: UUID,
    donnees: CategorieChambreCreation,
    ctx: ContexteUtilisateur,
) -> CategorieChambre:
    etab = db.get(Etablissement, id_etablissement)
    if not etab:
        raise ErreurRessourceIntrouvable("Établissement introuvable.")
    code = generer_code_sequentiel(
        db,
        nom="categorie_chambre",
        prefixe=f"CAT-{etab.code[:8]}",
        id_etablissement=id_etablissement,
        existe=lambda valeur: db.scalar(
            select(CategorieChambre.id).where(
                CategorieChambre.id_etablissement == id_etablissement,
                CategorieChambre.code == valeur,
            )
        )
        is not None,
    )

    cat = CategorieChambre(
        id_etablissement=id_etablissement,
        **donnees.model_dump(),
        code=code,
        cree_par=ctx.utilisateur.id,
        modifie_par=ctx.utilisateur.id,
    )
    db.add(cat)
    db.commit()
    db.refresh(cat)
    return cat


def modifier_categorie(
    db: Session,
    *,
    id_etablissement: UUID,
    id_categorie: UUID,
    donnees: CategorieChambreMiseAJour,
    ctx: ContexteUtilisateur,
) -> CategorieChambre:
    cat = db.get(CategorieChambre, id_categorie)
    if not cat or cat.id_etablissement != id_etablissement:
        raise ErreurRessourceIntrouvable("Catégorie introuvable.")
    modifs = donnees.model_dump(exclude_unset=True)
    capacite_adultes = modifs.get("capacite_adultes", cat.capacite_adultes)
    capacite_enfants = modifs.get("capacite_enfants", cat.capacite_enfants)
    capacite_max = modifs.get("capacite_max", cat.capacite_max)
    if capacite_adultes + capacite_enfants > capacite_max:
        raise ErreurValidation(
            "La capacité maximale doit couvrir les capacités adultes et enfants."
        )
    for champ, val in modifs.items():
        setattr(cat, champ, val)
    cat.modifie_par = ctx.utilisateur.id
    cat.version_ligne += 1
    db.commit()
    db.refresh(cat)
    return cat


def modifier_equipement(
    db: Session,
    *,
    id_etablissement: UUID,
    id_equipement: UUID,
    donnees: EquipementMiseAJour,
) -> Equipement:
    eq = db.get(Equipement, id_equipement)
    if not eq or eq.id_etablissement != id_etablissement:
        raise ErreurRessourceIntrouvable("Équipement introuvable.")
    for champ, val in donnees.model_dump(exclude_unset=True).items():
        setattr(eq, champ, val)
    db.commit()
    db.refresh(eq)
    return eq


def associer_equipement_chambre(
    db: Session,
    *,
    id_etablissement: UUID,
    id_chambre: UUID,
    id_equipement: UUID,
) -> None:
    chambre = db.get(Chambre, id_chambre)
    if not chambre or chambre.id_etablissement != id_etablissement:
        raise ErreurRessourceIntrouvable("Chambre introuvable.")
    eq = db.get(Equipement, id_equipement)
    if not eq or eq.id_etablissement != id_etablissement:
        raise ErreurRessourceIntrouvable("Équipement introuvable.")
    existant = db.get(ChambreEquipement, (chambre.id, eq.id))
    if not existant:
        db.add(ChambreEquipement(id_chambre=chambre.id, id_equipement=eq.id))
        db.commit()


def modifier_chambre(
    db: Session,
    *,
    id_etablissement: UUID,
    id_chambre: UUID,
    donnees: ChambreMiseAJour,
    ctx: ContexteUtilisateur,
) -> Chambre:
    chambre = db.get(Chambre, id_chambre)
    if not chambre or chambre.id_etablissement != id_etablissement:
        raise ErreurRessourceIntrouvable("Chambre introuvable.")
    modifs = donnees.model_dump(exclude_unset=True)
    if "id_categorie" in modifs and modifs["id_categorie"] is not None:
        cat = db.get(CategorieChambre, modifs["id_categorie"])
        if not cat or cat.id_etablissement != id_etablissement:
            raise ErreurRessourceIntrouvable("Catégorie introuvable dans cet établissement.")
    for champ, val in modifs.items():
        setattr(chambre, champ, val)
    chambre.modifie_par = ctx.utilisateur.id
    chambre.version_ligne += 1
    db.commit()
    db.refresh(chambre)
    return chambre


def modifier_tarif(
    db: Session,
    *,
    id_etablissement: UUID,
    id_tarif: UUID,
    donnees: TarifMiseAJour,
    ctx: ContexteUtilisateur,
) -> Tarif:
    tarif = db.get(Tarif, id_tarif)
    if not tarif or tarif.id_etablissement != id_etablissement:
        raise ErreurRessourceIntrouvable("Tarif introuvable.")
    modifs = donnees.model_dump(exclude_unset=True)
    debut = modifs.get("date_debut", tarif.date_debut)
    fin = modifs.get("date_fin", tarif.date_fin)
    if fin <= debut:
        raise ErreurValidation("La date de fin doit être strictement postérieure à la date de début.")
    for champ, val in modifs.items():
        setattr(tarif, champ, val)
    tarif.modifie_par = ctx.utilisateur.id
    db.commit()
    db.refresh(tarif)
    return tarif


def modifier_blocage_chambre(
    db: Session,
    *,
    id_etablissement: UUID,
    id_blocage: UUID,
    donnees: BlocageChambreMiseAJour,
    ctx: ContexteUtilisateur,
) -> BlocageChambre:
    blocage = db.get(BlocageChambre, id_blocage)
    if not blocage or blocage.id_etablissement != id_etablissement:
        raise ErreurRessourceIntrouvable("Blocage introuvable.")
    modifs = donnees.model_dump(exclude_unset=True)
    debut = modifs.get("date_debut", blocage.date_debut)
    fin = modifs.get("date_fin", blocage.date_fin)
    if fin <= debut:
        raise ErreurValidation("La date de fin doit être strictement postérieure à la date de début.")
    for champ, val in modifs.items():
        setattr(blocage, champ, val)
    blocage.modifie_par = ctx.utilisateur.id
    db.commit()
    db.refresh(blocage)
    return blocage


def creer_equipement(
    db: Session,
    *,
    id_etablissement: UUID,
    donnees: EquipementCreation,
) -> Equipement:
    etab = db.get(Etablissement, id_etablissement)
    if not etab:
        raise ErreurRessourceIntrouvable("Établissement introuvable.")
    code = generer_code_sequentiel(
        db,
        nom="equipement",
        prefixe=f"EQP-{etab.code[:8]}",
        id_etablissement=id_etablissement,
        existe=lambda valeur: db.scalar(
            select(Equipement.id).where(
                Equipement.id_etablissement == id_etablissement,
                Equipement.code == valeur,
            )
        )
        is not None,
    )
    eq = Equipement(
        id_etablissement=id_etablissement,
        code=code,
        nom=donnees.nom,
        description=donnees.description,
        publiable=donnees.publiable,
    )
    db.add(eq)
    db.commit()
    db.refresh(eq)
    return eq


def creer_chambre(
    db: Session,
    *,
    id_etablissement: UUID,
    donnees: ChambreCreation,
    ctx: ContexteUtilisateur,
) -> Chambre:
    categorie = db.get(CategorieChambre, donnees.id_categorie)
    if not categorie or categorie.id_etablissement != id_etablissement:
        raise ErreurRessourceIntrouvable("Catégorie de chambre introuvable dans cet établissement.")

    numero = prochain_numero_chambre(db, id_etablissement=id_etablissement)
    chambre = Chambre(
        id_etablissement=id_etablissement,
        **donnees.model_dump(),
        numero=numero,
        cree_par=ctx.utilisateur.id,
        modifie_par=ctx.utilisateur.id,
    )
    db.add(chambre)
    db.flush()
    enregistrer_audit(
        db,
        action="CHAMBRE_CREEE",
        ressource="chambre",
        id_entreprise=ctx.id_entreprise,
        id_etablissement=id_etablissement,
        id_utilisateur=ctx.utilisateur.id,
        auteur_email=ctx.utilisateur.email,
        id_ressource=chambre.id,
        adresse_ip=ctx.adresse_ip,
    )
    db.commit()
    db.refresh(chambre)
    return chambre


def changer_statut_chambre(
    db: Session,
    *,
    id_etablissement: UUID,
    id_chambre: UUID,
    donnees: ChambreStatutMiseAJour,
    ctx: ContexteUtilisateur,
) -> Chambre:
    chambre = db.get(Chambre, id_chambre)
    if not chambre or chambre.id_etablissement != id_etablissement:
        raise ErreurRessourceIntrouvable("Chambre introuvable.")

    peut_modifier_commercial = ctx.a_permission_etablissement(
        id_etablissement, "chambre.gerer"
    )
    peut_modifier_operationnel = ctx.a_permission_etablissement(
        id_etablissement, "chambre.etat_operationnel"
    )
    if donnees.statut_commercial is not None and not peut_modifier_commercial:
        enregistrer_audit(
            db,
            action="PERMISSION_REFUSEE",
            ressource="chambre",
            id_ressource=chambre.id,
            resultat="REFUS",
            id_entreprise=ctx.id_entreprise,
            id_etablissement=id_etablissement,
            id_utilisateur=ctx.utilisateur.id,
            auteur_email=ctx.utilisateur.email,
            adresse_ip=ctx.adresse_ip,
            details={"permission_requise": "chambre.gerer"},
        )
        db.commit()
        raise ErreurPermission("Vous n'avez pas la permission de modifier le statut commercial.")
    if donnees.etat_operationnel is not None and not peut_modifier_operationnel:
        enregistrer_audit(
            db,
            action="PERMISSION_REFUSEE",
            ressource="chambre",
            id_ressource=chambre.id,
            resultat="REFUS",
            id_entreprise=ctx.id_entreprise,
            id_etablissement=id_etablissement,
            id_utilisateur=ctx.utilisateur.id,
            auteur_email=ctx.utilisateur.email,
            adresse_ip=ctx.adresse_ip,
            details={"permission_requise": "chambre.etat_operationnel"},
        )
        db.commit()
        raise ErreurPermission("Vous n'avez pas la permission de modifier l'état opérationnel.")

    ancien_com = chambre.statut_commercial
    ancien_op = chambre.etat_operationnel

    if donnees.statut_commercial is not None:
        chambre.statut_commercial = donnees.statut_commercial
    if donnees.etat_operationnel is not None:
        chambre.etat_operationnel = donnees.etat_operationnel
    chambre.modifie_par = ctx.utilisateur.id
    chambre.version_ligne += 1

    db.add(
        HistoriqueStatutChambre(
            id_etablissement=id_etablissement,
            id_chambre=chambre.id,
            ancien_statut_commercial=ancien_com,
            nouveau_statut_commercial=chambre.statut_commercial,
            ancien_etat_operationnel=ancien_op,
            nouvel_etat_operationnel=chambre.etat_operationnel,
            motif=donnees.motif,
            cree_par=ctx.utilisateur.id,
        )
    )
    enregistrer_audit(
        db,
        action="CHAMBRE_STATUT_MODIFIE",
        ressource="chambre",
        id_entreprise=ctx.id_entreprise,
        id_etablissement=id_etablissement,
        id_utilisateur=ctx.utilisateur.id,
        auteur_email=ctx.utilisateur.email,
        id_ressource=chambre.id,
        adresse_ip=ctx.adresse_ip,
        details={
            "nouveau_statut_commercial": chambre.statut_commercial,
            "nouvel_etat_operationnel": chambre.etat_operationnel,
            "motif": donnees.motif,
        },
    )
    db.commit()
    db.refresh(chambre)
    return chambre


def creer_tarif(
    db: Session,
    *,
    id_etablissement: UUID,
    donnees: TarifCreation,
    ctx: ContexteUtilisateur,
) -> Tarif:
    categorie = db.get(CategorieChambre, donnees.id_categorie)
    if not categorie or categorie.id_etablissement != id_etablissement:
        raise ErreurRessourceIntrouvable("Catégorie introuvable dans cet établissement.")
    tarif = Tarif(
        id_etablissement=id_etablissement,
        **donnees.model_dump(),
        cree_par=ctx.utilisateur.id,
        modifie_par=ctx.utilisateur.id,
    )
    db.add(tarif)
    db.commit()
    db.refresh(tarif)
    return tarif


def creer_blocage_chambre(
    db: Session,
    *,
    id_etablissement: UUID,
    donnees: BlocageChambreCreation,
    ctx: ContexteUtilisateur,
) -> BlocageChambre:
    chambre = db.get(Chambre, donnees.id_chambre)
    if not chambre or chambre.id_etablissement != id_etablissement:
        raise ErreurRessourceIntrouvable("Chambre introuvable.")
    blocage = BlocageChambre(
        id_etablissement=id_etablissement,
        **donnees.model_dump(),
        cree_par=ctx.utilisateur.id,
        modifie_par=ctx.utilisateur.id,
    )
    db.add(blocage)
    enregistrer_audit(
        db,
        action="CHAMBRE_BLOQUEE",
        ressource="chambre",
        id_entreprise=ctx.id_entreprise,
        id_etablissement=id_etablissement,
        id_utilisateur=ctx.utilisateur.id,
        auteur_email=ctx.utilisateur.email,
        id_ressource=chambre.id,
        adresse_ip=ctx.adresse_ip,
        details={"motif": donnees.motif, "debut": str(donnees.date_debut), "fin": str(donnees.date_fin)},
    )
    db.commit()
    db.refresh(blocage)
    return blocage


def calculer_prix_sejour_categorie(
    db: Session,
    *,
    id_etablissement: UUID,
    categorie: CategorieChambre,
    date_arrivee: date,
    date_depart: date,
) -> tuple[Decimal, list[dict]]:
    """Calcule le montant exact nuit par nuit selon les tarifs actifs ou le tarif de base."""
    tarifs = list(
        db.scalars(
            select(Tarif)
            .where(
                Tarif.id_etablissement == id_etablissement,
                Tarif.id_categorie == categorie.id,
                Tarif.actif.is_(True),
                Tarif.date_debut < date_depart,
                Tarif.date_fin > date_arrivee,
            )
            .order_by(Tarif.priorite.desc())
        ).all()
    )

    total = Decimal("0.00")
    details: list[dict] = []
    courant = date_arrivee
    while courant < date_depart:
        prix_nuit = categorie.tarif_base_htg
        nom_tarif = "Tarif de base"
        for t in tarifs:
            if t.date_debut <= courant < t.date_fin:
                prix_nuit = t.prix_nuit_htg
                nom_tarif = t.nom
                break
        total += prix_nuit
        details.append({"date": courant.isoformat(), "tarif": nom_tarif, "montant_htg": str(prix_nuit)})
        courant += timedelta(days=1)

    return total.quantize(Decimal("0.01")), details


def calculer_prix_sejour_heure_categorie(
    db: Session,
    *,
    id_etablissement: UUID,
    categorie: CategorieChambre,
    date_heure_arrivee: datetime,
    date_heure_depart: datetime,
) -> tuple[Decimal, Decimal, int, list[dict]]:
    """Facture toute heure commencée au tarif horaire applicable."""
    duree_secondes = (date_heure_depart - date_heure_arrivee).total_seconds()
    if duree_secondes < 3600:
        raise ErreurValidation("Un séjour à l'heure doit durer au moins une heure.")
    nb_heures = ceil(duree_secondes / 3600)
    date_tarif = date_heure_arrivee.date()
    tarifs = list(
        db.scalars(
            select(Tarif)
            .where(
                Tarif.id_etablissement == id_etablissement,
                Tarif.id_categorie == categorie.id,
                Tarif.actif.is_(True),
                Tarif.prix_heure_htg.is_not(None),
                Tarif.date_debut <= date_tarif,
                Tarif.date_fin > date_tarif,
            )
            .order_by(Tarif.priorite.desc())
        ).all()
    )
    tarif_heure = (
        tarifs[0].prix_heure_htg
        if tarifs
        else categorie.tarif_base_heure_htg
    )
    if tarif_heure is None:
        raise ErreurValidation(
            f"Aucun tarif horaire n'est configuré pour la catégorie {categorie.nom}."
        )
    total = (tarif_heure * nb_heures).quantize(Decimal("0.01"))
    details = [
        {
            "debut": date_heure_arrivee.isoformat(),
            "fin": date_heure_depart.isoformat(),
            "heures_facturees": nb_heures,
            "tarif": tarifs[0].nom if tarifs else "Tarif horaire de base",
            "tarif_heure_htg": str(tarif_heure),
            "montant_htg": str(total),
        }
    ]
    return total, tarif_heure, nb_heures, details


def _vers_utc(date_heure: datetime, fuseau: ZoneInfo) -> datetime:
    if date_heure.tzinfo is None:
        date_heure = date_heure.replace(tzinfo=fuseau)
    return date_heure.astimezone(timezone.utc)


def _intervalle_reservation_utc(
    reservation: Reservation, etab: Etablissement
) -> tuple[datetime, datetime]:
    fuseau = ZoneInfo(etab.fuseau_horaire)
    if (
        reservation.mode_sejour == "HEURE"
        and reservation.date_heure_arrivee
        and reservation.date_heure_depart
    ):
        return (
            _vers_utc(reservation.date_heure_arrivee, fuseau),
            _vers_utc(reservation.date_heure_depart, fuseau),
        )
    arrivee = time.fromisoformat(etab.heure_arrivee_defaut)
    depart = time.fromisoformat(etab.heure_depart_defaut)
    debut_local = datetime.combine(reservation.date_arrivee, arrivee, tzinfo=fuseau)
    fin_local = datetime.combine(reservation.date_depart, depart, tzinfo=fuseau)
    return debut_local.astimezone(timezone.utc), fin_local.astimezone(timezone.utc)


def est_chambre_disponible(
    db: Session,
    *,
    id_etablissement: UUID,
    chambre: Chambre,
    date_arrivee: date,
    date_depart: date,
    mode_sejour: str = "JOUR",
    date_heure_arrivee: datetime | None = None,
    date_heure_depart: datetime | None = None,
    exclure_reservation_id: UUID | None = None,
) -> bool:
    """Vérifie la disponibilité d'une chambre sur [date_arrivee, date_depart) (RG-006 à RG-008)."""
    if not chambre.actif or chambre.statut_commercial != "DISPONIBLE":
        return False

    blocage = db.scalar(
        select(BlocageChambre.id).where(
            BlocageChambre.id_etablissement == id_etablissement,
            BlocageChambre.id_chambre == chambre.id,
            BlocageChambre.actif.is_(True),
            BlocageChambre.date_debut < date_depart,
            BlocageChambre.date_fin > date_arrivee,
        )
    )
    if blocage is not None:
        return False

    etab = db.get(Etablissement, id_etablissement)
    if not etab:
        raise ErreurRessourceIntrouvable("Établissement introuvable.")
    fuseau = ZoneInfo(etab.fuseau_horaire)
    if mode_sejour == "HEURE":
        if date_heure_arrivee is None or date_heure_depart is None:
            raise ErreurValidation("La période horaire est incomplète.")
        debut_demande = _vers_utc(date_heure_arrivee, fuseau)
        fin_demande = _vers_utc(date_heure_depart, fuseau)
    else:
        debut_demande = _vers_utc(
            datetime.combine(
                date_arrivee,
                time.fromisoformat(etab.heure_arrivee_defaut),
                tzinfo=fuseau,
            ),
            fuseau,
        )
        fin_demande = _vers_utc(
            datetime.combine(
                date_depart,
                time.fromisoformat(etab.heure_depart_defaut),
                tzinfo=fuseau,
            ),
            fuseau,
        )

    maintenant = datetime.now(timezone.utc)
    cond_resa = [
        ChambreReservee.id_etablissement == id_etablissement,
        ChambreReservee.id_chambre == chambre.id,
        ChambreReservee.date_arrivee < date_depart,
        ChambreReservee.date_depart > date_arrivee,
        or_(
            Reservation.statut.in_(STATUTS_RESERVATION_BLOQUANTS),
            and_(
                Reservation.statut == "EN_ATTENTE",
                or_(Reservation.expire_le.is_(None), Reservation.expire_le > maintenant),
            ),
        ),
    ]
    if exclure_reservation_id is not None:
        cond_resa.append(Reservation.id != exclure_reservation_id)

    reservations_existantes = db.scalars(
        select(Reservation)
        .join(ChambreReservee, Reservation.id == ChambreReservee.id_reservation)
        .where(*cond_resa)
    ).all()
    for existante in reservations_existantes:
        debut_existant, fin_existant = _intervalle_reservation_utc(existante, etab)
        if debut_demande < fin_existant and fin_demande > debut_existant:
            return False
    return True


def rechercher_chambres_disponibles(
    db: Session,
    *,
    id_etablissement: UUID,
    date_arrivee: date,
    date_depart: date,
    capacite_min: int = 1,
    id_categorie: UUID | None = None,
    uniquement_publiees: bool = False,
    mode_sejour: str = "JOUR",
    date_heure_arrivee: datetime | None = None,
    date_heure_depart: datetime | None = None,
) -> list[DisponibiliteChambreReponse]:
    if mode_sejour == "JOUR" and date_depart <= date_arrivee:
        raise ErreurValidation("La date de départ doit être strictement postérieure à la date d'arrivée.")
    if mode_sejour == "HEURE" and (
        date_heure_arrivee is None
        or date_heure_depart is None
        or date_heure_depart <= date_heure_arrivee
    ):
        raise ErreurValidation("La période du séjour à l'heure est invalide.")
    if (
        mode_sejour == "HEURE"
        and (date_heure_depart - date_heure_arrivee).total_seconds() < 3600
    ):
        raise ErreurValidation("Un séjour à l'heure doit durer au moins une heure.")

    nb_nuits = (date_depart - date_arrivee).days
    req = (
        select(Chambre, CategorieChambre)
        .join(CategorieChambre, CategorieChambre.id == Chambre.id_categorie)
        .where(
            Chambre.id_etablissement == id_etablissement,
            Chambre.actif.is_(True),
            Chambre.statut_commercial == "DISPONIBLE",
            CategorieChambre.actif.is_(True),
            CategorieChambre.capacite_max >= capacite_min,
        )
    )
    if id_categorie is not None:
        req = req.where(Chambre.id_categorie == id_categorie)
    if uniquement_publiees:
        req = req.where(CategorieChambre.publiee.is_(True))

    resultats: list[DisponibiliteChambreReponse] = []
    cache_tarifs: dict[UUID, Decimal] = {}

    for chambre, cat in db.execute(req.order_by(CategorieChambre.tarif_base_htg, Chambre.numero)).all():
        if not est_chambre_disponible(
            db,
            id_etablissement=id_etablissement,
            chambre=chambre,
            date_arrivee=date_arrivee,
            date_depart=date_depart,
            mode_sejour=mode_sejour,
            date_heure_arrivee=date_heure_arrivee,
            date_heure_depart=date_heure_depart,
        ):
            continue

        if mode_sejour == "HEURE":
            try:
                montant, tarif_heure, nb_heures, _ = (
                    calculer_prix_sejour_heure_categorie(
                        db,
                        id_etablissement=id_etablissement,
                        categorie=cat,
                        date_heure_arrivee=date_heure_arrivee,
                        date_heure_depart=date_heure_depart,
                    )
                )
            except ErreurValidation as error:
                if "Aucun tarif horaire" in str(error):
                    continue
                raise
            resultats.append(
                DisponibiliteChambreReponse(
                    id_chambre=chambre.id,
                    numero=chambre.numero,
                    id_categorie=cat.id,
                    nom_categorie=cat.nom,
                    capacite_max=cat.capacite_max,
                    tarif_heure_htg=tarif_heure,
                    montant_total_htg=montant,
                    nb_nuits=0,
                    nb_heures=nb_heures,
                    mode_sejour="HEURE",
                )
            )
            continue

        if cat.id not in cache_tarifs:
            total, _ = calculer_prix_sejour_categorie(
                db,
                id_etablissement=id_etablissement,
                categorie=cat,
                date_arrivee=date_arrivee,
                date_depart=date_depart,
            )
            cache_tarifs[cat.id] = total

        total_htg = cache_tarifs[cat.id]
        moyenne = (total_htg / Decimal(nb_nuits)).quantize(Decimal("0.01"))
        resultats.append(
            DisponibiliteChambreReponse(
                id_chambre=chambre.id,
                numero=chambre.numero,
                id_categorie=cat.id,
                nom_categorie=cat.nom,
                capacite_max=cat.capacite_max,
                tarif_moyen_nuit_htg=moyenne,
                montant_total_htg=total_htg,
                nb_nuits=nb_nuits,
                mode_sejour="JOUR",
            )
        )
    return resultats
