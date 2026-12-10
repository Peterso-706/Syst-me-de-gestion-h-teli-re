"""Tâches périodiques en arrière-plan (expiration des réservations provisoires)."""

import asyncio
import logging

from app.configuration.base_donnees import SessionLocale
from app.domaines.reservations.service import expirer_reservations_echues

journal = logging.getLogger("sgh.taches")


async def boucle_expiration_reservations(intervalle_secondes: int = 60) -> None:
    """Expire périodiquement les réservations provisoires échues (EF-RES-010, RG-012)."""
    while True:
        try:
            with SessionLocale() as db:
                nb = expirer_reservations_echues(db)
                if nb > 0:
                    journal.info("%d réservation(s) provisoire(s) expirée(s).", nb)
        except Exception:
            journal.exception("Erreur lors de l'expiration automatique des réservations.")
        await asyncio.sleep(intervalle_secondes)
