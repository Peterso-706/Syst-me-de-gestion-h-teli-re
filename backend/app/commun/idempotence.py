"""Gestion de l'idempotence des opérations sensibles (EF-FIN-006, API-008, TA-004)."""

from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.base_donnees.modeles.paiements import CleIdempotence


def rechercher_reponse_idempotente(
    db: Session,
    *,
    id_etablissement: UUID,
    cle: str | None,
    operation: str,
) -> CleIdempotence | None:
    """Retourne la réponse déjà enregistrée si la clé d'idempotence existe déjà."""
    if not cle:
        return None
    return db.scalar(
        select(CleIdempotence).where(
            CleIdempotence.id_etablissement == id_etablissement,
            CleIdempotence.cle == cle,
            CleIdempotence.operation == operation,
        )
    )


def enregistrer_reponse_idempotente(
    db: Session,
    *,
    id_etablissement: UUID,
    cle: str | None,
    operation: str,
    code_statut_http: int,
    reponse_json: dict[str, Any],
) -> None:
    """Enregistre la réponse associée à une clé d'idempotence dans la même transaction."""
    if not cle:
        return
    entree = CleIdempotence(
        id_etablissement=id_etablissement,
        cle=cle,
        operation=operation,
        code_statut_http=code_statut_http,
        reponse_json=reponse_json,
    )
    db.add(entree)
    db.flush()
