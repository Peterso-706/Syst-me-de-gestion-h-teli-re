/** Client HTTP centralisé pour l'API d'administration (/api/v1). */

export interface ProfilUtilisateur {
  id: string;
  email: string;
  nom: string;
  prenom: string;
  id_entreprise: string | null;
  est_super_admin: boolean;
  mfa_active: boolean;
  roles: string[];
  etablissements_autorises: string[];
  permissions_centrales: string[];
  permissions_par_etablissement: Record<string, string[]>;
}

export interface Etablissement {
  id: string;
  id_entreprise: string;
  code: string;
  nom: string;
  adresse: string;
  ville: string | null;
  pays: string;
  telephone: string | null;
  email: string | null;
  fuseau_horaire: string;
  statut: string;
  publie: boolean;
}

export interface Entreprise {
  id: string;
  raison_sociale: string;
  nom_commercial: string | null;
  nif: string | null;
  email: string | null;
  telephone: string | null;
  adresse: string | null;
  devise_defaut: string;
  statut: string;
}

export interface ReponsePaginee<T> {
  elements: T[];
  total: number;
  page: number;
  taille: number;
  total_pages: number;
}

const CLE_ACCES = "sgh_jeton_acces";
const CLE_RENOUV = "sgh_jeton_renouv";

export function obtenirJetonAcces(): string | null {
  return localStorage.getItem(CLE_ACCES);
}

export function sauvegarderJetons(acces: string, renouv: string): void {
  localStorage.setItem(CLE_ACCES, acces);
  localStorage.setItem(CLE_RENOUV, renouv);
}

export function effacerJetons(): void {
  localStorage.removeItem(CLE_ACCES);
  localStorage.removeItem(CLE_RENOUV);
}

export function formaterHTG(valeur: string | number): string {
  const num = typeof valeur === "string" ? parseFloat(valeur) : valeur;
  if (Number.isNaN(num)) return `${valeur} HTG`;
  return `${new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num)} HTG`;
}

export async function apiRequete<T>(
  chemin: string,
  options?: RequestInit
): Promise<T> {
  const jeton = obtenirJetonAcces();
  const estFormData = options?.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(estFormData ? {} : { "Content-Type": "application/json" }),
    ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}),
    ...((options?.headers as Record<string, string>) ?? {}),
  };

  let resp = await fetch(`/api/v1${chemin}`, { ...options, headers });

  if (resp.status === 401 && localStorage.getItem(CLE_RENOUV) && !chemin.startsWith("/auth/")) {
    const rRenouv = await fetch("/api/v1/auth/renouvellement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jeton_renouvellement: localStorage.getItem(CLE_RENOUV) }),
    });
    if (rRenouv.ok) {
      const jetons = await rRenouv.json();
      sauvegarderJetons(jetons.jeton_acces, jetons.jeton_renouvellement);
      headers.Authorization = `Bearer ${jetons.jeton_acces}`;
      resp = await fetch(`/api/v1${chemin}`, { ...options, headers });
    } else {
      effacerJetons();
    }
  }

  if (resp.headers.get("content-type")?.includes("text/csv")) {
    const texte = await resp.text();
    if (!resp.ok) throw new Error("Erreur lors de l'export CSV.");
    return texte as unknown as T;
  }

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const message =
      typeof data.message === "string"
        ? data.message
        : "Erreur lors de l'appel au serveur.";
    const details = Array.isArray(data.details)
      ? data.details
          .map((detail: { champ?: unknown; message?: unknown }) => {
            const champ =
              typeof detail.champ === "string" ? `${detail.champ} : ` : "";
            return typeof detail.message === "string"
              ? `${champ}${detail.message}`
              : "";
          })
          .filter(Boolean)
      : [];
    throw new Error(
      details.length > 0 ? `${message} ${details.join(" · ")}` : message
    );
  }
  return data as T;
}
