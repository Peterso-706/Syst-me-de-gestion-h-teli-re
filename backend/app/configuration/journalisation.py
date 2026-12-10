"""Journalisation structurée avec identifiant de corrélation et masquage des secrets (ENF-013, ENF-018)."""

import contextvars
import json
import logging
import re
from datetime import datetime, timezone
from typing import Any

correlation_id_ctx: contextvars.ContextVar[str] = contextvars.ContextVar(
    "correlation_id", default="-"
)

CHAMPS_SENSIBLES = (
    "mot_de_passe",
    "password",
    "secret",
    "jeton",
    "token",
    "authorization",
    "carte",
    "cvv",
    "cle_api",
)

_PATTERN_MASQUE = re.compile(
    r'("(?:' + "|".join(CHAMPS_SENSIBLES) + r')"\s*:\s*)"[^"]*"',
    re.IGNORECASE,
)


def masquer_donnees_sensibles(texte: str) -> str:
    """Masque les valeurs associées aux champs sensibles dans les journaux."""
    return _PATTERN_MASQUE.sub(r'\1"***MASQUE***"', texte)


class FormateurJSON(logging.Formatter):
    """Formateur de journaux JSON horodatés en UTC avec identifiant de corrélation."""

    def format(self, record: logging.LogRecord) -> str:
        payload: dict[str, Any] = {
            "horodatage": datetime.now(timezone.utc).isoformat(),
            "niveau": record.levelname,
            "journal": record.name,
            "id_correlation": correlation_id_ctx.get("-"),
            "message": masquer_donnees_sensibles(record.getMessage()),
        }
        if record.exc_info:
            payload["exception"] = self.formatException(record.exc_info)
        return json.dumps(payload, ensure_ascii=False)


def configurer_journalisation(niveau: str = "INFO") -> None:
    """Configure le gestionnaire racine pour émettre des journaux JSON structurés."""
    racine = logging.getLogger()
    racine.setLevel(niveau)
    gestionnaire = logging.StreamHandler()
    gestionnaire.setFormatter(FormateurJSON())
    racine.handlers = [gestionnaire]
