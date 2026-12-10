/** Libellés français pour l'interface publique. */

const STATUTS: Record<string, string> = {
  BROUILLON: "Brouillon",
  EN_ATTENTE: "En attente de validation",
  CONFIRMEE: "Confirmée",
  EN_COURS: "Séjour en cours",
  TERMINEE: "Séjour terminé",
  ANNULEE: "Annulée",
  EXPIREE: "Expirée",
  NON_PRESENTE: "Non présentée",
};

export function libelleStatut(code: string): string {
  if (!code) return "-";
  return STATUTS[code] || code.replace(/_/g, " ").toLowerCase();
}
