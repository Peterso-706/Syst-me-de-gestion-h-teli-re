"""Service du domaine Entreprises (EF-ORG-001)."""

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.base_donnees.modeles.organisation import Entreprise
from app.commun.contexte import ContexteUtilisateur
from app.commun.exceptions import ErreurRessourceIntrouvable
from app.domaines.audit.service import enregistrer_audit
from app.domaines.entreprises.schemas import EntrepriseCreation, EntrepriseMiseAJour


def creer_entreprise(
    db: Session,
    *,
    donnees: EntrepriseCreation,
    ctx: ContexteUtilisateur,
) -> Entreprise:
    entreprise = Entreprise(
        **donnees.model_dump(),
        cree_par=ctx.utilisateur.id,
        modifie_par=ctx.utilisateur.id,
    )
    db.add(entreprise)
    db.flush()
    enregistrer_audit(
        db,
        action="ENTREPRISE_CREEE",
        ressource="entreprise",
        id_entreprise=entreprise.id,
        id_utilisateur=ctx.utilisateur.id,
        auteur_email=ctx.utilisateur.email,
        id_ressource=entreprise.id,
        adresse_ip=ctx.adresse_ip,
    )
    db.commit()
    db.refresh(entreprise)
    return entreprise


def obtenir_entreprise(db: Session, id_entreprise: UUID) -> Entreprise:
    ent = db.get(Entreprise, id_entreprise)
    if not ent:
        raise ErreurRessourceIntrouvable("Entreprise introuvable.")
    return ent


def lister_entreprises(db: Session, ctx: ContexteUtilisateur) -> list[Entreprise]:
    if ctx.utilisateur.est_super_admin:
        return list(db.scalars(select(Entreprise).order_by(Entreprise.raison_sociale)).all())
    if ctx.id_entreprise is None:
        return []
    return list(db.scalars(select(Entreprise).where(Entreprise.id == ctx.id_entreprise)).all())


def modifier_entreprise(
    db: Session,
    *,
    id_entreprise: UUID,
    donnees: EntrepriseMiseAJour,
    ctx: ContexteUtilisateur,
) -> Entreprise:
    ent = obtenir_entreprise(db, id_entreprise)
    for champ, valeur in donnees.model_dump(exclude_unset=True).items():
        setattr(ent, champ, valeur)
    ent.modifie_par = ctx.utilisateur.id
    ent.version_ligne += 1
    enregistrer_audit(
        db,
        action="ENTREPRISE_MODIFIEE",
        ressource="entreprise",
        id_entreprise=ent.id,
        id_utilisateur=ctx.utilisateur.id,
        auteur_email=ctx.utilisateur.email,
        id_ressource=ent.id,
        adresse_ip=ctx.adresse_ip,
    )
    db.commit()
    db.refresh(ent)
    return ent
