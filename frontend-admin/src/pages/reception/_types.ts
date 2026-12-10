export interface Reservation {
  id: string;
  reference: string;
  date_arrivee: string;
  date_depart: string;
  montant_total_htg: string;
  nb_adultes: number;
  nb_enfants: number;
}

export interface Occupant {
  id: string;
  nom: string;
  prenom: string;
  telephone: string | null;
  est_enfant: boolean;
  type_piece: string | null;
  numero_piece: string | null;
  est_principal: boolean;
  identite_verifiee: boolean;
}

export interface Sejour {
  id: string;
  id_reservation: string;
  id_chambre_actuelle: string;
  statut: string;
  date_arrivee_reelle: string;
  date_depart_prevue: string;
}

export interface Chambre {
  id: string;
  numero: string;
  statut_commercial: string;
  etat_operationnel: string;
}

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

/** Trouve le numéro de chambre depuis une liste */
export function trouverNumeroChambre(
  chambres: Chambre[],
  idChambre: string
): string {
  return chambres.find((c) => c.id === idChambre)?.numero || idChambre.slice(0, 8);
}