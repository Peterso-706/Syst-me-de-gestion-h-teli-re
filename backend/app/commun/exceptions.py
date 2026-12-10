"""Exceptions métier et gestionnaires HTTP structurés en français (API-005, API-011, API-012, NT-004 à NT-006)."""

from datetime import datetime, timezone
from typing import Any

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.configuration.journalisation import correlation_id_ctx


class ErreurMetier(Exception):
    """Classe de base pour toutes les erreurs applicatives contrôlées."""

    def __init__(
        self,
        code: str,
        message: str,
        statut_http: int = status.HTTP_400_BAD_REQUEST,
        details: Any = None,
    ) -> None:
        self.code = code
        self.message = message
        self.statut_http = statut_http
        self.details = details
        super().__init__(message)


class ErreurValidation(ErreurMetier):
    def __init__(self, message: str = "Les données fournies sont invalides.", details: Any = None) -> None:
        super().__init__("VALIDATION_ERREUR", message, status.HTTP_422_UNPROCESSABLE_ENTITY, details)


class ErreurAuthentification(ErreurMetier):
    def __init__(self, message: str = "Authentification requise ou identifiants invalides.", details: Any = None) -> None:
        super().__init__("NON_AUTORISE", message, status.HTTP_401_UNAUTHORIZED, details)


class ErreurPermission(ErreurMetier):
    def __init__(self, message: str = "Vous n'avez pas les permissions nécessaires pour cette action.", details: Any = None) -> None:
        super().__init__("PERMISSION_REFUSEE", message, status.HTTP_403_FORBIDDEN, details)


class ErreurRessourceIntrouvable(ErreurMetier):
    def __init__(self, message: str = "La ressource demandée est introuvable.", details: Any = None) -> None:
        super().__init__("RESSOURCE_INTROUVABLE", message, status.HTTP_404_NOT_FOUND, details)


class ErreurConflit(ErreurMetier):
    def __init__(self, code: str = "CONFLIT_METIER", message: str = "L'opération entre en conflit avec l'état actuel.", details: Any = None) -> None:
        super().__init__(code, message, status.HTTP_409_CONFLICT, details)


class ErreurLimiteDebit(ErreurMetier):
    def __init__(self, message: str = "Trop de requêtes effectuées. Veuillez patienter avant de réessayer.", details: Any = None) -> None:
        super().__init__("LIMITE_DEBIT_ATTEINTE", message, status.HTTP_429_TOO_MANY_REQUESTS, details)


class ErreurIndisponibilite(ErreurMetier):
    def __init__(self, message: str = "Le service est temporairement indisponible. Veuillez réessayer ultérieurement.", details: Any = None) -> None:
        super().__init__("INDISPONIBILITE_TEMPORAIRE", message, status.HTTP_503_SERVICE_UNAVAILABLE, details)


def construire_enveloppe_erreur(
    code: str,
    message: str,
    details: Any = None,
) -> dict[str, Any]:
    """Construit l'enveloppe d'erreur standardisée conforme au DAC §9."""
    return {
        "code": code,
        "message": message,
        "details": details,
        "id_correlation": correlation_id_ctx.get("-"),
        "horodatage": datetime.now(timezone.utc).isoformat(),
    }


def enregistrer_gestionnaires_erreurs(app: FastAPI) -> None:
    """Enregistre les gestionnaires globaux d'exceptions sur l'application FastAPI."""

    @app.exception_handler(ErreurMetier)
    async def gerer_erreur_metier(_: Request, exc: ErreurMetier) -> JSONResponse:
        return JSONResponse(
            status_code=exc.statut_http,
            content=construire_enveloppe_erreur(exc.code, exc.message, exc.details),
        )

    @app.exception_handler(RequestValidationError)
    async def gerer_erreur_validation(_: Request, exc: RequestValidationError) -> JSONResponse:
        erreurs = []
        for err in exc.errors():
            champ = ".".join(str(loc) for loc in err.get("loc", []) if loc != "body")
            erreurs.append({
                "champ": champ or "requete",
                "message": err.get("msg", "Valeur invalide."),
            })
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content=construire_enveloppe_erreur(
                "VALIDATION_ERREUR",
                "Veuillez corriger les champs invalides dans votre saisie.",
                erreurs,
            ),
        )

    @app.exception_handler(Exception)
    async def gerer_erreur_inattendue(_: Request, __: Exception) -> JSONResponse:
        # API-011 & NT-005 : aucune trace technique, requête SQL ou secret exposé
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content=construire_enveloppe_erreur(
                "ERREUR_INTERNE",
                "Une erreur technique imprévue est survenue. Veuillez communiquer l'identifiant de corrélation au support.",
                None,
            ),
        )
