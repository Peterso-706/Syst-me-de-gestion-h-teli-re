"""Utilitaires cryptographiques : Argon2id, JWT, MFA TOTP et jetons sécurisés (DAC §10)."""

import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID

import jwt
import pyotp
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError, VerificationError, InvalidHashError

from app.configuration.parametres import obtenir_parametres

_hasher_argon2 = PasswordHasher(
    time_cost=3,
    memory_cost=65536,
    parallelism=4,
    hash_len=32,
    salt_len=16,
)


def hacher_mot_de_passe(mot_de_passe: str) -> str:
    """Hache un mot de passe avec Argon2id."""
    return _hasher_argon2.hash(mot_de_passe)


def verifier_mot_de_passe(mot_de_passe: str, empreinte: str) -> bool:
    """Vérifie un mot de passe contre son empreinte Argon2id."""
    try:
        return _hasher_argon2.verify(empreinte, mot_de_passe)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def besoin_rehachage(empreinte: str) -> bool:
    """Indique si l'empreinte doit être recalculée selon les paramètres actuels."""
    return _hasher_argon2.check_needs_rehash(empreinte)


def hacher_jeton(jeton: str) -> str:
    """Calcule une empreinte SHA-256 pour stocker les jetons révocables de façon sûre."""
    return hashlib.sha256(jeton.encode("utf-8")).hexdigest()


def generer_jeton_aleatoire(nb_octets: int = 32) -> str:
    """Génère un jeton aléatoire URL-safe."""
    return secrets.token_urlsafe(nb_octets)


def creer_jeton_acces(
    id_utilisateur: UUID,
    id_session: UUID,
    id_entreprise: UUID | None,
    roles: list[str],
    mfa_verifie: bool = False,
) -> str:
    """Crée un JWT d'accès à durée de vie limitée."""
    params = obtenir_parametres()
    maintenant = datetime.now(timezone.utc)
    expiration = maintenant + timedelta(minutes=params.DUREE_JETON_ACCES_MINUTES)
    charge = {
        "sub": str(id_utilisateur),
        "sid": str(id_session),
        "ent": str(id_entreprise) if id_entreprise else None,
        "roles": roles,
        "mfa": mfa_verifie,
        "type": "acces",
        "iat": int(maintenant.timestamp()),
        "exp": int(expiration.timestamp()),
    }
    return jwt.encode(charge, params.SECRET_KEY, algorithm=params.ALGORITHME_JWT)


def decoder_jeton_acces(jeton: str) -> dict[str, Any]:
    """Décode et valide un JWT d'accès."""
    params = obtenir_parametres()
    charge = jwt.decode(
        jeton,
        params.SECRET_KEY,
        algorithms=[params.ALGORITHME_JWT],
    )
    if charge.get("type") != "acces":
        raise jwt.InvalidTokenError("Type de jeton invalide.")
    return charge


def generer_secret_mfa() -> str:
    """Génère un secret TOTP base32 pour l'authentification multifacteur (EF-AUT-006)."""
    return pyotp.random_base32()


def obtenir_uri_mfa(secret: str, email: str, emetteur: str = "SGH") -> str:
    """Génère l'URI otpauth:// pour application d'authentification."""
    return pyotp.TOTP(secret).provisioning_uri(name=email, issuer_name=emetteur)


def verifier_code_mfa(secret: str, code: str) -> bool:
    """Vérifie un code TOTP à 6 chiffres avec tolérance d'une fenêtre."""
    if not secret or not code:
        return False
    return pyotp.TOTP(secret).verify(code.strip(), valid_window=1)
