"""Service du domaine Utilisateurs, Rôles et Affectations (EF-AUT-001, 004, 005, 007)."""

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.base_donnees.modeles.acces import Affectation, Role, Utilisateur
from app.base_donnees.modeles.organisation import Etablissement
from app.commun.contexte import ContexteUtilisateur
from app.commun.exceptions import (
    ErreurConflit,
    ErreurPermission,
    ErreurRessourceIntrouvable,
    ErreurValidation,
)
from app.configuration.securite import hacher_mot_de_passe
from app.domaines.audit.service import enregistrer_audit
from app.domaines.authentification.service import revoquer_toutes_sessions_utilisateur
from app.domaines.utilisateurs.schemas import (
    AffectationCreation,
    UtilisateurCreation,
    UtilisateurMiseAJour,
)


def creer_utilisateur(
    db: Session,
    *,
    donnees: UtilisateurCreation,
    ctx: ContexteUtilisateur,
) -> Utilisateur:
    email_normalise = donnees.email.strip().lower()
    existant = db.scalar(select(Utilisateur).where(Utilisateur.email == email_normalise))
    if existant:
        raise ErreurConflit("EMAIL_EXISTANT", "Un compte avec cette adresse courriel existe déjà.")

    id_entreprise = donnees.id_entreprise or ctx.id_entreprise
    utilisateur = Utilisateur(
        id_entreprise=id_entreprise,
        email=email_normalise,
        nom=donnees.nom.strip(),
        prenom=donnees.prenom.strip(),
        telephone=donnees.telephone,
        mot_de_passe_hache=hacher_mot_de_passe(donnees.mot_de_passe),
        cree_par=ctx.utilisateur.id,
        modifie_par=ctx.utilisateur.id,
    )
    db.add(utilisateur)
    db.flush()
    enregistrer_audit(
        db,
        action="UTILISATEUR_CREE",
        ressource="utilisateur",
        id_entreprise=id_entreprise,
        id_utilisateur=ctx.utilisateur.id,
        auteur_email=ctx.utilisateur.email,
        id_ressource=utilisateur.id,
        adresse_ip=ctx.adresse_ip,
    )
    db.commit()
    db.refresh(utilisateur)
    return utilisateur


def changer_statut_utilisateur(
    db: Session,
    *,
    id_utilisateur: UUID,
    statut: str,
    motif: str | None,
    ctx: ContexteUtilisateur,
) -> Utilisateur:
    utilisateur = db.get(Utilisateur, id_utilisateur)
    if not utilisateur:
        raise ErreurRessourceIntrouvable("Utilisateur introuvable.")
    if id_utilisateur == ctx.utilisateur.id and statut != "ACTIF":
        raise ErreurPermission("Vous ne pouvez pas désactiver votre propre compte.")
    if utilisateur.est_super_admin:
        raise ErreurValidation("Le super-administrateur est irrévocable et ne peut pas être désactivé.")
    if not ctx.utilisateur.est_super_admin and utilisateur.id_entreprise != ctx.id_entreprise:
        raise ErreurRessourceIntrouvable("Utilisateur introuvable.")

    ancien_statut = utilisateur.statut
    utilisateur.statut = statut
    utilisateur.modifie_par = ctx.utilisateur.id
    utilisateur.version_ligne += 1

    if statut in {"SUSPENDU", "DESACTIVE"}:
        revoquer_toutes_sessions_utilisateur(
            db,
            id_utilisateur=utilisateur.id,
            motif=motif or f"Compte passé au statut {statut}",
        )

    enregistrer_audit(
        db,
        action="UTILISATEUR_STATUT_MODIFIE",
        ressource="utilisateur",
        id_entreprise=utilisateur.id_entreprise,
        id_utilisateur=ctx.utilisateur.id,
        auteur_email=ctx.utilisateur.email,
        id_ressource=utilisateur.id,
        adresse_ip=ctx.adresse_ip,
        details={"ancien_statut": ancien_statut, "nouveau_statut": statut, "motif": motif},
    )
    db.commit()
    db.refresh(utilisateur)
    return utilisateur


def affecter_utilisateur(
    db: Session,
    *,
    id_utilisateur: UUID,
    donnees: AffectationCreation,
    ctx: ContexteUtilisateur,
) -> Affectation:
    utilisateur = db.get(Utilisateur, id_utilisateur)
    if not utilisateur:
        raise ErreurRessourceIntrouvable("Utilisateur introuvable.")
    if not ctx.utilisateur.est_super_admin and utilisateur.id_entreprise != ctx.id_entreprise:
        raise ErreurRessourceIntrouvable("Utilisateur introuvable.")

    role = db.scalar(select(Role).where(Role.code == donnees.code_role.strip().upper()))
    if not role:
        raise ErreurRessourceIntrouvable(f"Rôle '{donnees.code_role}' introuvable.")

    if not role.niveau_central and donnees.id_etablissement is None:
        raise ErreurValidation("Un rôle local exige un établissement d'affectation.")

    if donnees.id_etablissement is not None:
        etab = db.get(Etablissement, donnees.id_etablissement)
        if not etab or (
            not ctx.utilisateur.est_super_admin and etab.id_entreprise != ctx.id_entreprise
        ):
            raise ErreurRessourceIntrouvable("Établissement introuvable.")

    existante = db.scalar(
        select(Affectation).where(
            Affectation.id_utilisateur == utilisateur.id,
            Affectation.id_role == role.id,
            Affectation.id_etablissement == donnees.id_etablissement,
        )
    )
    if existante:
        existante.actif = True
        existante.modifie_par = ctx.utilisateur.id
        affectation = existante
    else:
        affectation = Affectation(
            id_utilisateur=utilisateur.id,
            id_role=role.id,
            id_etablissement=donnees.id_etablissement,
            actif=True,
            cree_par=ctx.utilisateur.id,
            modifie_par=ctx.utilisateur.id,
        )
        db.add(affectation)

    db.flush()
    enregistrer_audit(
        db,
        action="AFFECTATION_CREEE",
        ressource="affectation",
        id_entreprise=utilisateur.id_entreprise,
        id_etablissement=donnees.id_etablissement,
        id_utilisateur=ctx.utilisateur.id,
        auteur_email=ctx.utilisateur.email,
        id_ressource=affectation.id,
        adresse_ip=ctx.adresse_ip,
        details={"role": role.code, "utilisateur_cible": str(utilisateur.id)},
    )
    db.commit()
    db.refresh(affectation)
    return affectation


def lister_utilisateurs(
    db: Session,
    *,
    ctx: ContexteUtilisateur,
    decalage: int = 0,
    limite: int = 20,
) -> tuple[list[Utilisateur], int]:
    from sqlalchemy import func

    req = select(Utilisateur)
    cnt = select(func.count()).select_from(Utilisateur)
    if not ctx.utilisateur.est_super_admin and ctx.id_entreprise is not None:
        req = req.where(Utilisateur.id_entreprise == ctx.id_entreprise)
        cnt = cnt.where(Utilisateur.id_entreprise == ctx.id_entreprise)
    total = db.scalar(cnt) or 0
    elements = list(
        db.scalars(req.order_by(Utilisateur.nom, Utilisateur.prenom).offset(decalage).limit(limite)).all()
    )
    return elements, total


def obtenir_utilisateur(
    db: Session,
    *,
    id_utilisateur: UUID,
    ctx: ContexteUtilisateur,
) -> Utilisateur:
    utilisateur = db.scalar(
        select(Utilisateur)
        .options(joinedload(Utilisateur.affectations))
        .where(Utilisateur.id == id_utilisateur)
    )
    if not utilisateur:
        raise ErreurRessourceIntrouvable("Utilisateur introuvable.")
    if not ctx.utilisateur.est_super_admin and utilisateur.id_entreprise != ctx.id_entreprise:
        raise ErreurRessourceIntrouvable("Utilisateur introuvable.")
    return utilisateur


def modifier_utilisateur(
    db: Session,
    *,
    id_utilisateur: UUID,
    donnees: UtilisateurMiseAJour,
    ctx: ContexteUtilisateur,
) -> Utilisateur:
    utilisateur = obtenir_utilisateur(db, id_utilisateur=id_utilisateur, ctx=ctx)
    for champ, val in donnees.model_dump(exclude_unset=True).items():
        setattr(utilisateur, champ, val.strip() if isinstance(val, str) else val)
    utilisateur.modifie_par = ctx.utilisateur.id
    utilisateur.version_ligne += 1
    enregistrer_audit(
        db,
        action="UTILISATEUR_MODIFIE",
        ressource="utilisateur",
        id_entreprise=utilisateur.id_entreprise,
        id_utilisateur=ctx.utilisateur.id,
        auteur_email=ctx.utilisateur.email,
        id_ressource=utilisateur.id,
        adresse_ip=ctx.adresse_ip,
    )
    db.commit()
    db.refresh(utilisateur)
    return utilisateur


def revoquer_affectation(
    db: Session,
    *,
    id_utilisateur: UUID,
    id_affectation: UUID,
    ctx: ContexteUtilisateur,
    id_etablissement_limite: UUID | None = None,
) -> None:
    affectation = db.get(Affectation, id_affectation)
    if not affectation or affectation.id_utilisateur != id_utilisateur:
        raise ErreurRessourceIntrouvable("Affectation introuvable.")
    if id_etablissement_limite is not None and affectation.id_etablissement != id_etablissement_limite:
        raise ErreurPermission("Vous ne pouvez révoquer que les affectations de votre établissement.")
    affectation.actif = False
    affectation.modifie_par = ctx.utilisateur.id
    enregistrer_audit(
        db,
        action="AFFECTATION_REVOQUEE",
        ressource="affectation",
        id_entreprise=ctx.id_entreprise,
        id_etablissement=affectation.id_etablissement,
        id_utilisateur=ctx.utilisateur.id,
        auteur_email=ctx.utilisateur.email,
        id_ressource=affectation.id,
        adresse_ip=ctx.adresse_ip,
    )
    db.commit()


def lister_utilisateurs_etablissement(
    db: Session,
    *,
    id_etablissement: UUID,
) -> list[Utilisateur]:
    return list(
        db.scalars(
            select(Utilisateur)
            .join(Affectation, Affectation.id_utilisateur == Utilisateur.id)
            .where(
                Affectation.id_etablissement == id_etablissement,
                Affectation.actif.is_(True),
            )
            .order_by(Utilisateur.nom, Utilisateur.prenom)
        )
        .unique()
        .all()
    )


def affecter_utilisateur_etablissement(
    db: Session,
    *,
    id_utilisateur: UUID,
    id_etablissement: UUID,
    code_role: str,
    ctx: ContexteUtilisateur,
) -> Affectation:
    """Permet à un directeur d'hôtel d'attribuer uniquement un rôle local sur son propre hôtel (SEL §13)."""
    role = db.scalar(select(Role).where(Role.code == code_role.strip().upper()))
    if not role:
        raise ErreurRessourceIntrouvable(f"Rôle '{code_role}' introuvable.")
    if role.niveau_central:
        raise ErreurPermission("Un responsable d'établissement ne peut pas attribuer un rôle central.")
    return affecter_utilisateur(
        db,
        id_utilisateur=id_utilisateur,
        donnees=AffectationCreation(code_role=role.code, id_etablissement=id_etablissement),
        ctx=ctx,
    )
