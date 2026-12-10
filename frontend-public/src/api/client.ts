/** Client HTTP pour l'API publique (/api/v1/public). */

export interface EtablissementPublic {
  id: string;
  code: string;
  nom: string;
  adresse: string;
  ville: string | null;
  pays: string;
  telephone: string | null;
  email: string | null;
  fuseau_horaire: string;
  description_publique: string | null;
  politique_annulation: string | null;
  heure_arrivee_defaut: string;
  heure_depart_defaut: string;
}

export interface CategoriePublique {
  id: string;
  code: string;
  nom: string;
  description: string | null;
  capacite_adultes: number;
  capacite_enfants: number;
  capacite_max: number;
  superficie_m2: number | null;
  tarif_base_htg: string;
  tarif_base_heure_htg: string | null;
}

export interface DetailEtablissementPublic {
  etablissement: EtablissementPublic;
  categories: CategoriePublique[];
  equipements: Array<{ id: string; nom: string; description: string | null }>;
  devise: string;
}

export interface DisponibiliteChambre {
  id_chambre: string;
  numero: string;
  id_categorie: string;
  nom_categorie: string;
  capacite_max: number;
  tarif_moyen_nuit_htg: string | null;
  tarif_heure_htg: string | null;
  montant_total_htg: string;
  nb_nuits: number;
  nb_heures: number | null;
  mode_sejour: "JOUR" | "HEURE";
  devise: string;
}

export interface SuiviReservation {
  reference: string;
  statut: string;
  etablissement_nom: string;
  date_arrivee: string;
  date_depart: string;
  mode_sejour: "JOUR" | "HEURE";
  date_heure_arrivee: string | null;
  date_heure_depart: string | null;
  montant_total_htg: string;
  devise: string;
  message_statut: string;
}

export interface ErreurApi {
  code: string;
  message: string;
  details?: Array<{ champ: string; message: string }> | Record<string, unknown>;
  id_correlation?: string;
}

const BASE = "/api/v1/public";

async function requete<T>(chemin: string, options?: RequestInit): Promise<T> {
  const resp = await fetch(`${BASE}${chemin}`, {
    headers: { "Content-Type": "application/json", ...(options?.headers ?? {}) },
    ...options,
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const err = data as ErreurApi;
    throw new Error(err.message || "Une erreur est survenue lors de la communication avec le serveur.");
  }
  return data as T;
}

export function formaterHTG(valeur: string | number): string {
  const num = typeof valeur === "string" ? parseFloat(valeur) : valeur;
  if (Number.isNaN(num)) return `${valeur} HTG`;
  return `${new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num)} HTG`;
}

export const apiPublic = {
  listerEtablissements: () => requete<EtablissementPublic[]>("/etablissements"),
  obtenirEtablissement: (id: string) =>
    requete<DetailEtablissementPublic>(`/etablissements/${id}`),
  rechercherDisponibilites: (params: {
    id_etablissement: string;
    date_arrivee: string;
    date_depart: string;
    nb_occupants: number;
    id_categorie?: string;
    mode_sejour?: "JOUR" | "HEURE";
    date_heure_arrivee?: string;
    date_heure_depart?: string;
  }) => {
    const qs = new URLSearchParams({
      id_etablissement: params.id_etablissement,
      date_arrivee: params.date_arrivee,
      date_depart: params.date_depart,
      nb_occupants: String(params.nb_occupants),
      mode_sejour: params.mode_sejour ?? "JOUR",
    });
    if (params.id_categorie) qs.set("id_categorie", params.id_categorie);
    if (params.date_heure_arrivee) {
      qs.set("date_heure_arrivee", params.date_heure_arrivee);
    }
    if (params.date_heure_depart) {
      qs.set("date_heure_depart", params.date_heure_depart);
    }
    return requete<DisponibiliteChambre[]>(`/disponibilites?${qs.toString()}`);
  },
  creerReservation: (payload: {
    id_etablissement: string;
    ids_chambres: string[];
    date_arrivee: string;
    date_depart: string;
    mode_sejour: "JOUR" | "HEURE";
    date_heure_arrivee?: string;
    date_heure_depart?: string;
    nb_adultes: number;
    nb_enfants: number;
    nom: string;
    prenom: string;
    email: string;
    telephone: string;
    occupants: Array<{
      nom: string;
      prenom: string;
      telephone?: string;
      est_principal: boolean;
      est_enfant: boolean;
    }>;
    notes_client?: string;
    conditions_acceptees: boolean;
  }) =>
    requete<SuiviReservation>("/reservations", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  suivreReservation: (reference: string, email: string) =>
    requete<SuiviReservation>(
      `/reservations/${encodeURIComponent(reference)}?email=${encodeURIComponent(email)}`
    ),
};
