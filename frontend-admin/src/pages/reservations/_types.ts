export interface Reservation {
  id: string;
  reference: string;
  canal: string;
  date_arrivee: string;
  date_depart: string;
  mode_sejour: "JOUR" | "HEURE";
  date_heure_arrivee: string | null;
  date_heure_depart: string | null;
  nb_adultes: number;
  nb_enfants: number;
  statut: string;
  montant_total_htg: string;
}

export interface Client {
  id: string;
  nom: string;
  prenom: string;
}

export interface Chambre {
  id: string;
  numero: string;
}

export interface Occupant {
  id: string;
  nom: string;
  prenom: string;
  telephone: string | null;
  type_piece: string | null;
  numero_piece: string | null;
  est_principal: boolean;
  est_enfant: boolean;
  identite_verifiee: boolean;
}

/** Statuts sur lesquels l'annulation est autorisée */
export const STATUTS_ANNULABLES = ["EN_ATTENTE", "CONFIRMEE"] as const;

/** Statuts sur lesquels la modification est autorisée */
export const STATUTS_MODIFIABLES = ["EN_ATTENTE", "CONFIRMEE"] as const;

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