/* Ré-export des types depuis services/finances */
export type {
  Caisse,
  ClotureCaisse,
  Depense,
  Facture,
  FactureDetail,
  MouvementCaisse,
  Paiement,
  RecuPaiement,
  Taxe,
  ClientOption,
} from "../../services/finances";

/* Helpers de formatage partagés */

/** Formate une date ISO en JJ/MM/AAAA */
export function formaterDate(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

/** Formate une date-heure ISO en JJ/MM/AAAA HH:MM */
export function formaterDateHeure(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Formate un taux décimal en pourcentage */
export function formaterTaux(taux: string): string {
  const n = Number(taux);
  if (Number.isNaN(n)) return taux;
  return `${(n * 100).toFixed(2)} %`;
}