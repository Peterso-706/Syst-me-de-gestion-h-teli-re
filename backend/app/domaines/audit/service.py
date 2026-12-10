"""Service d'audit append-only (EF-RAP-005, EF-RAP-006, RG-023, DAC §14)."""

from typing import Any
from uuid import UUID

from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from app.base_donnees.modeles.gouvernance import JournalAudit
from app.configuration.journalisation import correlation_id_ctx


def enregistrer_audit(
    db: Session,
    *,
    action: str,
    ressource: str,
    resultat: str = "SUCCES",
    id_entreprise: UUID | None = None,
    id_etablissement: UUID | None = None,
    id_utilisateur: UUID | None = None,
    auteur_email: str | None = None,
    id_ressource: str | UUID | None = None,
    adresse_ip: str | None = None,
    details: dict[str, Any] | None = None,
) -> JournalAudit:
    """Enregistre un événement d'audit immuable (append-only)."""
    entree = JournalAudit(
        id_entreprise=id_entreprise,
        id_etablissement=id_etablissement,
        id_utilisateur=id_utilisateur,
        auteur_email=auteur_email,
        action=action,
        ressource=ressource,
        id_ressource=str(id_ressource) if id_ressource is not None else None,
        resultat=resultat,
        id_correlation=correlation_id_ctx.get("-"),
        adresse_ip=adresse_ip,
        details_json=details,
    )
    db.add(entree)
    db.flush()
    return entree


def lister_journaux_audit(
    db: Session,
    *,
    id_entreprise: UUID | None = None,
    id_etablissement: UUID | None = None,
    action: str | None = None,
    ressource: str | None = None,
    resultat: str | None = None,
    decalage: int = 0,
    limite: int = 20,
) -> tuple[list[JournalAudit], int]:
    """Consulte les journaux d'audit filtrés par périmètre."""
    requete = select(JournalAudit)
    compte = select(func.count()).select_from(JournalAudit)

    filtres = []
    if id_entreprise is not None:
        filtres.append(JournalAudit.id_entreprise == id_entreprise)
    if id_etablissement is not None:
        filtres.append(JournalAudit.id_etablissement == id_etablissement)
    if action:
        filtres.append(JournalAudit.action == action)
    if ressource:
        filtres.append(JournalAudit.ressource == ressource)
    if resultat:
        filtres.append(JournalAudit.resultat == resultat)

    if filtres:
        requete = requete.where(*filtres)
        compte = compte.where(*filtres)

    total = db.scalar(compte) or 0
    elements = list(
        db.scalars(
            requete.order_by(desc(JournalAudit.cree_le)).offset(decalage).limit(limite)
        ).all()
    )
    return elements, total
