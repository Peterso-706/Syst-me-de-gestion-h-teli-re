"""Schémas et service du domaine Entretien et Maintenance (EF-OPS-004, EF-OPS-005)."""

from datetime import datetime, timezone
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.base_donnees.modeles.hebergement import Chambre
from app.base_donnees.modeles.operations import DemandeMaintenance, TacheEntretien
from app.base_donnees.modeles.organisation import Etablissement
from app.commun.contexte import ContexteUtilisateur
from app.commun.exceptions import ErreurRessourceIntrouvable
from app.commun.schemas import SchemaEntree


class TacheEntretienCreation(SchemaEntree):
    id_chambre: UUID
    titre: str = Field(..., min_length=2, max_length=200)
    description: str | None = None
    priorite: str = Field(default="NORMALE", pattern="^(BASSE|NORMALE|HAUTE|URGENTE)$")
    responsable_id: UUID | None = None
    echeance: datetime | None = None


class TacheEntretienStatut(SchemaEntree):
    statut: str = Field(..., pattern="^(A_FAIRE|EN_COURS|TERMINEE|VERIFIEE)$")


class TacheEntretienLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    id_etablissement: UUID
    id_chambre: UUID
    id_sejour: UUID | None
    titre: str
    priorite: str
    statut: str
    responsable_id: UUID | None
    echeance: datetime | None
    terminee_le: datetime | None


class DemandeMaintenanceCreation(SchemaEntree):
    id_chambre: UUID | None = None
    titre: str = Field(..., min_length=2, max_length=200)
    description: str = Field(..., min_length=3)
    priorite: str = Field(default="NORMALE", pattern="^(BASSE|NORMALE|HAUTE|URGENTE)$")
    cout_estime_htg: Decimal | None = Field(
        default=None, ge=Decimal("0.00"), max_digits=18, decimal_places=2
    )


class DemandeMaintenanceStatut(SchemaEntree):
    statut: str = Field(..., pattern="^(OUVERTE|EN_COURS|RESOLUE|CLOTUREE)$")


class DemandeMaintenanceLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    id_etablissement: UUID
    id_chambre: UUID | None
    titre: str
    description: str
    priorite: str
    statut: str
    cout_estime_htg: Decimal | None
    resolue_le: datetime | None


def creer_tache_entretien(
    db: Session, *, etab: Etablissement, donnees: TacheEntretienCreation, ctx: ContexteUtilisateur
) -> TacheEntretien:
    chambre = db.get(Chambre, donnees.id_chambre)
    if not chambre or chambre.id_etablissement != etab.id:
        raise ErreurRessourceIntrouvable("Chambre introuvable.")
    tache = TacheEntretien(
        id_etablissement=etab.id,
        **donnees.model_dump(),
        cree_par=ctx.utilisateur.id,
        modifie_par=ctx.utilisateur.id,
    )
    db.add(tache)
    db.commit()
    db.refresh(tache)
    return tache


def mettre_a_jour_statut_tache(
    db: Session,
    *,
    etab: Etablissement,
    id_tache: UUID,
    statut: str,
    ctx: ContexteUtilisateur,
) -> TacheEntretien:
    tache = db.get(TacheEntretien, id_tache)
    if not tache or tache.id_etablissement != etab.id:
        raise ErreurRessourceIntrouvable("Tâche d'entretien introuvable.")
    tache.statut = statut
    tache.modifie_par = ctx.utilisateur.id
    if statut in {"TERMINEE", "VERIFIEE"}:
        tache.terminee_le = datetime.now(timezone.utc)
        chambre = db.get(Chambre, tache.id_chambre)
        if chambre and chambre.etat_operationnel in {"A_NETTOYER", "EN_NETTOYAGE", "EN_INSPECTION"}:
            chambre.etat_operationnel = "PROPRE"
    db.commit()
    db.refresh(tache)
    return tache


def creer_demande_maintenance(
    db: Session, *, etab: Etablissement, donnees: DemandeMaintenanceCreation, ctx: ContexteUtilisateur
) -> DemandeMaintenance:
    if donnees.id_chambre is not None:
        chambre = db.get(Chambre, donnees.id_chambre)
        if not chambre or chambre.id_etablissement != etab.id:
            raise ErreurRessourceIntrouvable("Chambre introuvable.")
    demande = DemandeMaintenance(
        id_etablissement=etab.id,
        **donnees.model_dump(),
        cree_par=ctx.utilisateur.id,
        modifie_par=ctx.utilisateur.id,
    )
    db.add(demande)
    db.commit()
    db.refresh(demande)
    return demande


def mettre_a_jour_statut_maintenance(
    db: Session,
    *,
    etab: Etablissement,
    id_demande: UUID,
    statut: str,
    ctx: ContexteUtilisateur,
) -> DemandeMaintenance:
    demande = db.get(DemandeMaintenance, id_demande)
    if not demande or demande.id_etablissement != etab.id:
        raise ErreurRessourceIntrouvable("Demande de maintenance introuvable.")
    demande.statut = statut
    demande.modifie_par = ctx.utilisateur.id
    if statut in {"RESOLUE", "CLOTUREE"}:
        demande.resolue_le = datetime.now(timezone.utc)
    db.commit()
    db.refresh(demande)
    return demande
