export interface ArticleStock {
  id: string;
  code: string;
  nom: string;
  unite: string;
  quantite_actuelle: string;
  seuil_alerte: string;
}

export interface TacheEntretien {
  id: string;
  id_chambre: string;
  titre: string;
  priorite: string;
  statut: string;
}

export interface DemandeMaintenance {
  id: string;
  titre: string;
  description: string;
  priorite: string;
  statut: string;
}

export interface Employe {
  id: string;
  matricule: string;
  nom: string;
  prenom: string;
  poste: string;
  departement: string;
  statut: string;
}

export interface ProduitResto {
  id: string;
  code: string;
  nom: string;
  categorie: string;
  prix_htg: string;
}

export interface CommandeResto {
  id: string;
  numero: string;
  statut: string;
  montant_total_htg: string;
}

export interface ChambreOption {
  id: string;
  numero: string;
}
