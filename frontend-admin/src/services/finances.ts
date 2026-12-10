import { apiRequete, obtenirJetonAcces, ReponsePaginee } from "../api/client";

export interface Facture {
  id: string;
  id_reservation?: string | null;
  id_client?: string;
  numero: string;
  statut: string;
  montant_total_htg: string;
  date_emission: string;
}

export interface FactureDetail {
  facture: Facture & {
    lignes: Array<{
      id: string;
      description: string;
      quantite: string;
      prix_unitaire_htg: string;
      montant_total_htg: string;
    }>;
  };
  total_paye_confirme_htg: string;
  total_notes_credit_htg: string;
  solde_restant_htg: string;
}

export interface Paiement {
  id: string;
  id_facture: string;
  reference: string;
  moyen: string;
  statut: string;
  montant_htg: string;
  numero_recu: string | null;
  date_paiement: string;
}

export interface RecuPaiement {
  numero_recu: string;
  reference_paiement: string;
  numero_facture: string;
  montant_htg: string;
  devise: string;
  moyen: string;
  date_paiement: string;
  etablissement_nom: string;
}

export interface Caisse {
  id: string;
  code: string;
  nom: string;
  statut: string;
  solde_theorique_htg: string;
}

export interface MouvementCaisse {
  id: string;
  type_mouvement: string;
  sens: string;
  montant_htg: string;
  motif: string;
  cree_le: string;
}

export interface ClotureCaisse {
  id: string;
  id_caisse: string;
  solde_theorique_htg: string;
  montant_compte_htg: string;
  ecart_htg: string;
  commentaire_ecart: string | null;
  statut: string;
  soumise_le: string;
}

export interface Depense {
  id: string;
  categorie: string;
  montant_htg: string;
  date_depense: string;
  motif: string;
  id_piece_justificative: string | null;
}

export interface Taxe {
  id: string;
  code: string;
  nom: string;
  taux: string;
  actif: boolean;
}

export interface ClientOption {
  id: string;
  nom: string;
  prenom: string;
}

export async function chargerClientsOptions(idEtab: string): Promise<ClientOption[]> {
  const res = await apiRequete<ReponsePaginee<ClientOption>>(
    `/admin/etablissements/${idEtab}/clients?taille=100`
  );
  return res.elements;
}

export async function telechargerPieceJustificative(idEtab: string, idPiece: string): Promise<void> {
  const jeton = obtenirJetonAcces();
  const resp = await fetch(
    `/api/v1/admin/etablissements/${idEtab}/finances/pieces-justificatives/${idPiece}`,
    { headers: jeton ? { Authorization: `Bearer ${jeton}` } : {} }
  );
  if (!resp.ok) throw new Error("Impossible de télécharger la pièce justificative.");
  const blob = await resp.blob();
  const url = URL.createObjectURL(blob);
  window.open(url, "_blank");
}
