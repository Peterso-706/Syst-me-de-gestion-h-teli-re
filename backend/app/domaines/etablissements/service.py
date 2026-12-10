"""Service du domaine Établissements (EF-ORG-002 à 006, RG-001, RG-025)."""

from uuid import UUID
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.base_donnees.modeles.organisation import (
    Entreprise,
    Etablissement,
    ParametreEtablissement,
)
from app.commun.contexte import ContexteUtilisateur
from app.commun.codes import generer_code_sequentiel
from app.commun.exceptions import ErreurRessourceIntrouvable, ErreurValidation
from app.domaines.audit.service import enregistrer_audit
from app.domaines.etablissements.schemas import (
    EtablissementCreation,
    EtablissementMiseAJour,
    ParametreEtablissementRequete,
)


def _valider_fuseau(fuseau: str) -> None:
    try:
        ZoneInfo(fuseau)
    except ZoneInfoNotFoundError:
        raise ErreurValidation(f"Le fuseau horaire '{fuseau}' est invalide.")


def creer_etablissement(
    db: Session,
    *,
    donnees: EtablissementCreation,
    ctx: ContexteUtilisateur,
) -> Etablissement:
    _valider_fuseau(donnees.fuseau_horaire)
    id_entreprise = donnees.id_entreprise or ctx.id_entreprise
    if not id_entreprise:
        raise ErreurValidation("L'identifiant de l'entreprise est requis.")
    if not db.get(Entreprise, id_entreprise):
        raise ErreurRessourceIntrouvable("Entreprise introuvable.")

    code = generer_code_sequentiel(
        db,
        nom="etablissement",
        prefixe="ETB",
        id_entreprise=id_entreprise,
        existe=lambda valeur: db.scalar(
            select(Etablissement.id).where(
                Etablissement.id_entreprise == id_entreprise,
                Etablissement.code == valeur,
            )
        )
        is not None,
    )

    donnees_dict = donnees.model_dump(exclude={"id_entreprise"})
    donnees_dict["code"] = code
    etab = Etablissement(
        id_entreprise=id_entreprise,
        **donnees_dict,
        cree_par=ctx.utilisateur.id,
        modifie_par=ctx.utilisateur.id,
    )
    db.add(etab)
    db.flush()
    enregistrer_audit(
        db,
        action="ETABLISSEMENT_CREE",
        ressource="etablissement",
        id_entreprise=id_entreprise,
        id_etablissement=etab.id,
        id_utilisateur=ctx.utilisateur.id,
        auteur_email=ctx.utilisateur.email,
        id_ressource=etab.id,
        adresse_ip=ctx.adresse_ip,
    )
    db.commit()
    db.refresh(etab)
    return etab


def lister_etablissements_autorises(
    db: Session,
    *,
    ctx: ContexteUtilisateur,
    statut: str | None = None,
) -> list[Etablissement]:
    requete = select(Etablissement)
    if not ctx.utilisateur.est_super_admin and ctx.id_entreprise is not None:
        requete = requete.where(Etablissement.id_entreprise == ctx.id_entreprise)
    if not ctx.est_central and not ctx.utilisateur.est_super_admin:
        if not ctx.etablissements_autorises:
            return []
        requete = requete.where(Etablissement.id.in_(ctx.etablissements_autorises))
    if statut:
        requete = requete.where(Etablissement.statut == statut)
    return list(db.scalars(requete.order_by(Etablissement.nom)).all())


def modifier_etablissement(
    db: Session,
    *,
    etab: Etablissement,
    donnees: EtablissementMiseAJour,
    ctx: ContexteUtilisateur,
) -> Etablissement:
    modifs = donnees.model_dump(exclude_unset=True)
    if "fuseau_horaire" in modifs and modifs["fuseau_horaire"]:
        _valider_fuseau(modifs["fuseau_horaire"])
    for champ, val in modifs.items():
        setattr(etab, champ, val)
    etab.modifie_par = ctx.utilisateur.id
    etab.version_ligne += 1
    enregistrer_audit(
        db,
        action="ETABLISSEMENT_MODIFIE",
        ressource="etablissement",
        id_entreprise=etab.id_entreprise,
        id_etablissement=etab.id,
        id_utilisateur=ctx.utilisateur.id,
        auteur_email=ctx.utilisateur.email,
        id_ressource=etab.id,
        adresse_ip=ctx.adresse_ip,
    )
    db.commit()
    db.refresh(etab)
    return etab


def changer_statut_etablissement(
    db: Session,
    *,
    etab: Etablissement,
    nouveau_statut: str,
    ctx: ContexteUtilisateur,
) -> Etablissement:
    """Active ou désactive un établissement sans effacer son historique (EF-ORG-004, RG-025)."""
    if nouveau_statut not in {"ACTIF", "INACTIF"}:
        raise ErreurValidation("Statut d'établissement invalide (ACTIF ou INACTIF).")
    etab.statut = nouveau_statut
    etab.modifie_par = ctx.utilisateur.id
    etab.version_ligne += 1
    enregistrer_audit(
        db,
        action=f"ETABLISSEMENT_{nouveau_statut}",
        ressource="etablissement",
        id_entreprise=etab.id_entreprise,
        id_etablissement=etab.id,
        id_utilisateur=ctx.utilisateur.id,
        auteur_email=ctx.utilisateur.email,
        id_ressource=etab.id,
        adresse_ip=ctx.adresse_ip,
    )
    db.commit()
    db.refresh(etab)
    return etab


def definir_parametre_etablissement(
    db: Session,
    *,
    etab: Etablissement,
    donnees: ParametreEtablissementRequete,
    ctx: ContexteUtilisateur,
) -> ParametreEtablissement:
    param = db.scalar(
        select(ParametreEtablissement).where(
            ParametreEtablissement.id_etablissement == etab.id,
            ParametreEtablissement.cle == donnees.cle,
        )
    )
    if param:
        param.valeur = donnees.valeur
        param.type_valeur = donnees.type_valeur
        param.description = donnees.description
        param.modifie_par = ctx.utilisateur.id
    else:
        param = ParametreEtablissement(
            id_etablissement=etab.id,
            cle=donnees.cle,
            valeur=donnees.valeur,
            type_valeur=donnees.type_valeur,
            description=donnees.description,
            cree_par=ctx.utilisateur.id,
            modifie_par=ctx.utilisateur.id,
        )
        db.add(param)
    enregistrer_audit(
        db,
        action="PARAMETRE_ETABLISSEMENT_DEFINI",
        ressource="parametre_etablissement",
        id_entreprise=etab.id_entreprise,
        id_etablissement=etab.id,
        id_utilisateur=ctx.utilisateur.id,
        auteur_email=ctx.utilisateur.email,
        details={"cle": donnees.cle},
        adresse_ip=ctx.adresse_ip,
    )
    db.commit()
    db.refresh(param)
    return param


def lister_parametres_etablissement(
    db: Session, *, id_etablissement: UUID
) -> list[ParametreEtablissement]:
    return list(
        db.scalars(
            select(ParametreEtablissement)
            .where(ParametreEtablissement.id_etablissement == id_etablissement)
            .order_by(ParametreEtablissement.cle)
        ).all()
    )
