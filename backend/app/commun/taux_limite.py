"""Limitation de débit par fenêtre glissante pour les routes publiques et d'authentification (API-009, EF-AUT-002)."""

import time
from collections import defaultdict, deque
from threading import Lock

from fastapi import Request

from app.commun.exceptions import ErreurLimiteDebit
from app.configuration.parametres import obtenir_parametres


class LimiteurDebit:
    """Limiteur de débit en mémoire thread-safe par clé (IP / route)."""

    def __init__(self) -> None:
        self._requetes: dict[str, deque[float]] = defaultdict(deque)
        self._verrou = Lock()

    def verifier(self, cle: str, limite: int, fenetre_secondes: int = 60) -> None:
        maintenant = time.monotonic()
        seuil = maintenant - fenetre_secondes
        with self._verrou:
            file = self._requetes[cle]
            while file and file[0] < seuil:
                file.popleft()
            if len(file) >= limite:
                raise ErreurLimiteDebit()
            file.append(maintenant)

    def reinitialiser(self) -> None:
        with self._verrou:
            self._requetes.clear()


limiteur_debit = LimiteurDebit()


def verifier_limite_debit_public(request: Request) -> None:
    """Dépendance FastAPI appliquant la limitation de débit sur les API publiques (API-009)."""
    params = obtenir_parametres()
    ip = request.client.host if request.client else "inconnu"
    cle = f"public:{ip}:{request.url.path}"
    limiteur_debit.verifier(cle, limite=params.LIMITE_DEBIT_PUBLIC_PAR_MINUTE, fenetre_secondes=60)
