"""Configuration centralisée et externalisée de l'application (CT-08)."""

from functools import lru_cache
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Parametres(BaseSettings):
    """Paramètres de configuration chargés depuis l'environnement ou .env."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NOM: str = "Système de Gestion Hôtelière"
    APP_VERSION: str = "1.0.0"
    ENVIRONNEMENT: str = "developpement"
    DEBUG: bool = False

    DATABASE_URL: str = Field(..., min_length=1)
    TEST_DATABASE_URL: str | None = None

    SECRET_KEY: str = Field(..., min_length=32)
    SUPER_ADMIN_EMAIL: str = "admin@hotel.ht"
    SUPER_ADMIN_MOT_DE_PASSE: str | None = None
    SUPER_ADMIN_NOM: str = "Administrateur"
    SUPER_ADMIN_PRENOM: str = "Principal"
    ALGORITHME_JWT: str = "HS256"
    DUREE_JETON_ACCES_MINUTES: int = 30
    DUREE_JETON_RENOUVELLEMENT_JOURS: int = 7
    DUREE_JETON_RECUPERATION_MINUTES: int = 30

    MAX_TENTATIVES_CONNEXION: int = 5
    DUREE_BLOCAGE_CONNEXION_MINUTES: int = 15
    LIMITE_DEBIT_PUBLIC_PAR_MINUTE: int = 60

    DOSSIER_PIECES_JUSTIFICATIVES: str = "./stockage_prive/pieces"
    TAILLE_MAX_FICHIER_OCTETS: int = 5 * 1024 * 1024  # 5 Mo

    ORIGINS_AUTORISES: str = "http://localhost:5173,http://localhost:5174"

    DEVISE_DEFAUT: str = "HTG"
    FUSEAU_DEFAUT: str = "America/Port-au-Prince"
    DELAI_EXPIRATION_RESERVATION_PROVISOIRE_MINUTES: int = 30

    @property
    def liste_origins_cors(self) -> list[str]:
        return [o.strip() for o in self.ORIGINS_AUTORISES.split(",") if o.strip()]


@lru_cache
def obtenir_parametres() -> Parametres:
    """Retourne l'instance mise en cache des paramètres."""
    return Parametres()
