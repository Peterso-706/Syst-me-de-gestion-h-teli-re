"""Adaptateur de paiement en ligne HTG isolé derrière une interface abstraite (DAC §14)."""

from dataclasses import dataclass
from decimal import Decimal
from typing import Protocol


@dataclass
class ResultatPaiementExterne:
    succes: bool
    reference_externe: str
    statut: str  # EN_ATTENTE, CONFIRME, ECHOUE
    message: str


class AdaptateurPaiement(Protocol):
    def initier_paiement(
        self,
        *,
        montant_htg: Decimal,
        reference: str,
        cle_idempotence: str,
    ) -> ResultatPaiementExterne: ...

    def rembourser(
        self,
        *,
        reference_origine: str,
        montant_htg: Decimal,
        cle_idempotence: str,
    ) -> ResultatPaiementExterne: ...


class AdaptateurPaiementLocal:
    """Implémentation de référence en attente de sélection du prestataire HTG (SEL Annexe A)."""

    def initier_paiement(
        self,
        *,
        montant_htg: Decimal,
        reference: str,
        cle_idempotence: str,
    ) -> ResultatPaiementExterne:
        return ResultatPaiementExterne(
            succes=True,
            reference_externe=f"EXT-{reference}",
            statut="EN_ATTENTE",
            message="Paiement initié en attente de confirmation serveur du prestataire.",
        )

    def rembourser(
        self,
        *,
        reference_origine: str,
        montant_htg: Decimal,
        cle_idempotence: str,
    ) -> ResultatPaiementExterne:
        return ResultatPaiementExterne(
            succes=True,
            reference_externe=f"REMB-{reference_origine}",
            statut="CONFIRME",
            message="Remboursement enregistré.",
        )
