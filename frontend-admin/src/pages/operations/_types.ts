/* Ré-export des types depuis services/operations pour centralisation */
export type {
  ArticleStock,
  ChambreOption,
  CommandeResto,
  DemandeMaintenance,
  Employe,
  ProduitResto,
  TacheEntretien,
} from "../../services/operations";

export type OngletOperations =
  | "stocks"
  | "entretien"
  | "maintenance"
  | "personnel"
  | "restauration";

/** Retourne l'URL d'un onglet */
export function urlOnglet(onglet: OngletOperations): string {
  return `/operations?onglet=${onglet}`;
}