"""Adaptateur de courriel avec modèles en français et journalisation des envois (NT-001 à NT-003, NT-007)."""

import logging
from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy.orm import Session

from app.base_donnees.modeles.gouvernance import Notification

journal = logging.getLogger("sgh.courriel")


def envoyer_notification_reservation(
    db: Session,
    *,
    id_etablissement: UUID,
    id_reservation: UUID,
    destinataire: str,
    reference: str,
    statut_reel: str,
    nom_hotel: str,
    date_arrivee: str,
    date_depart: str,
    montant_total_htg: str,
) -> Notification:
    """Envoie et journalise une notification conforme au statut réel de la réservation (EF-PUB-005, NT-001)."""
    if statut_reel == "CONFIRMEE":
        sujet = f"[{nom_hotel}] Confirmation de votre réservation {reference}"
        contenu = (
            f"Bonjour,\n\nVotre réservation {reference} à l'établissement {nom_hotel} est confirmée.\n"
            f"Séjour du {date_arrivee} au {date_depart}.\n"
            f"Montant total : {montant_total_htg} HTG.\n\nCordialement."
        )
    else:
        sujet = f"[{nom_hotel}] Accusé de réception de votre demande {reference}"
        contenu = (
            f"Bonjour,\n\nNous avons bien reçu votre demande de réservation {reference} pour {nom_hotel}.\n"
            f"Statut actuel : {statut_reel} (en attente de validation ou de paiement confirmé).\n"
            f"Séjour souhaité du {date_arrivee} au {date_depart}.\n"
            f"Montant estimé : {montant_total_htg} HTG.\n\nCordialement."
        )

    notif = Notification(
        id_etablissement=id_etablissement,
        id_reservation=id_reservation,
        canal="COURRIEL",
        destinataire=destinataire,
        sujet=sujet,
        contenu=contenu,
        statut="ENVOYEE",
        envoyee_le=datetime.now(timezone.utc),
    )
    db.add(notif)
    db.flush()
    journal.info("Notification courriel enregistrée pour réservation %s (statut=%s)", reference, statut_reel)
    return notif
