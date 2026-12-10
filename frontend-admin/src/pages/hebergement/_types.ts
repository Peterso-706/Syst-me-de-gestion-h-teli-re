export interface Categorie {
  id: string;
  code: string;
  nom: string;
  capacite_max: number;
  tarif_base_htg: string;
  tarif_base_heure_htg: string | null;
  publiee: boolean;
  actif: boolean;
}

export interface Chambre {
  id: string;
  id_categorie: string;
  numero: string;
  etage: string | null;
  statut_commercial: string;
  etat_operationnel: string;
  notes: string | null;
  actif: boolean;
}

export interface Equipement {
  id: string;
  code: string;
  nom: string;
  description: string | null;
  publiable: boolean;
}

export interface Tarif {
  id: string;
  id_categorie: string;
  nom: string;
  date_debut: string;
  date_fin: string;
  prix_nuit_htg: string;
  actif: boolean;
}

export interface Blocage {
  id: string;
  id_chambre: string;
  date_debut: string;
  date_fin: string;
  motif: string;
  actif: boolean;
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