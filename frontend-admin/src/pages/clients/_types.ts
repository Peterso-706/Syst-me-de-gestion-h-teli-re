export interface Client {
  id: string;
  nom: string;
  prenom: string;
  email: string | null;
  telephone: string | null;
  nationalite: string | null;
  adresse: string | null;
}

export interface ResultatCreationClient {
  client: Client;
  doublons_potentiels: string[];
}