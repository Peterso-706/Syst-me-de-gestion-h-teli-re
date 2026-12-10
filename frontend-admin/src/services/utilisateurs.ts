import { apiRequete, ReponsePaginee } from "../api/client";

export interface Utilisateur {
  id: string;
  email: string;
  nom: string;
  prenom: string;
  telephone: string | null;
  statut: string;
}

export interface Affectation {
  id: string;
  id_role: string;
  id_etablissement: string | null;
  actif: boolean;
}

export interface UtilisateurDetail extends Utilisateur {
  affectations: Affectation[];
}

export interface Role {
  id: string;
  code: string;
  nom: string;
  niveau_central: boolean;
}

export const ROLES_LOCAUX_DEFAUT: Role[] = [
  { id: "loc1", code: "RECEPTIONNISTE", nom: "Réceptionniste", niveau_central: false },
  { id: "loc2", code: "COMPTABLE_CAISSIER", nom: "Comptable / Caissier", niveau_central: false },
  { id: "loc3", code: "RESPONSABLE_RH", nom: "Responsable RH", niveau_central: false },
  { id: "loc4", code: "RESPONSABLE_STOCK", nom: "Responsable stock", niveau_central: false },
  { id: "loc5", code: "RESPONSABLE_ENTRETIEN", nom: "Responsable entretien", niveau_central: false },
];

export async function listerUtilisateursEtRoles(
  estCentral: boolean,
  idEtablissement?: string
): Promise<{ utilisateurs: Utilisateur[]; roles: Role[] }> {
  if (estCentral) {
    const [us, rs] = await Promise.all([
      apiRequete<ReponsePaginee<Utilisateur>>("/admin/utilisateurs?taille=100"),
      apiRequete<Role[]>("/admin/utilisateurs/roles"),
    ]);
    return { utilisateurs: us.elements, roles: rs };
  }
  if (!idEtablissement) return { utilisateurs: [], roles: ROLES_LOCAUX_DEFAUT };
  const us = await apiRequete<Utilisateur[]>(
    `/admin/etablissements/${idEtablissement}/utilisateurs`
  );
  return { utilisateurs: us, roles: ROLES_LOCAUX_DEFAUT };
}

export async function lireUtilisateur(
  id: string,
  estCentral: boolean,
  idEtablissement?: string
): Promise<UtilisateurDetail> {
  if (estCentral) {
    return apiRequete<UtilisateurDetail>(`/admin/utilisateurs/${id}`);
  }
  const { utilisateurs } = await listerUtilisateursEtRoles(false, idEtablissement);
  const trouve = utilisateurs.find((u) => u.id === id);
  if (!trouve) throw new Error("Utilisateur introuvable dans cet établissement.");
  return { ...trouve, affectations: [] };
}

export async function creerUtilisateur(
  payload: { email: string; nom: string; prenom: string; mot_de_passe: string },
  estCentral: boolean,
  idEtablissement?: string
): Promise<Utilisateur> {
  const chemin = estCentral
    ? "/admin/utilisateurs"
    : `/admin/etablissements/${idEtablissement}/utilisateurs`;
  return apiRequete<Utilisateur>(chemin, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function modifierUtilisateur(
  id: string,
  payload: { nom: string; prenom: string; telephone?: string }
): Promise<Utilisateur> {
  return apiRequete<Utilisateur>(`/admin/utilisateurs/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function changerStatutUtilisateur(id: string, statut: string): Promise<void> {
  await apiRequete(`/admin/utilisateurs/${id}/statut`, {
    method: "PATCH",
    body: JSON.stringify({ statut }),
  });
}

export async function affecterRoleUtilisateur(
  idUser: string,
  payload: { code_role: string; id_etablissement: string | null },
  estCentral: boolean,
  idEtablissement?: string
): Promise<void> {
  if (estCentral) {
    await apiRequete(`/admin/utilisateurs/${idUser}/affectations`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  } else if (idEtablissement) {
    await apiRequete(`/admin/etablissements/${idEtablissement}/utilisateurs/${idUser}/affectations`, {
      method: "POST",
      body: JSON.stringify({ code_role: payload.code_role }),
    });
  }
}

export async function revoquerAffectationUtilisateur(
  idUser: string,
  idAff: string,
  estCentral: boolean,
  idEtablissement?: string
): Promise<void> {
  const chemin = estCentral
    ? `/admin/utilisateurs/${idUser}/affectations/${idAff}`
    : `/admin/etablissements/${idEtablissement}/utilisateurs/${idUser}/affectations/${idAff}`;
  await apiRequete(chemin, { method: "DELETE" });
}
