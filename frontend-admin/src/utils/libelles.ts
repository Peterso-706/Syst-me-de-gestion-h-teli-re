/** Dictionnaires de libellés français professionnels pour remplacer les codes techniques. */

const ACTIONS_AUDIT: Record<string, string> = {
  CONNEXION_REUSSIE: "Connexion réussie",
  CONNEXION_ECHOUEE: "Échec de connexion",
  CONNEXION_COMPTE_INACTIF: "Connexion refusée sur compte inactif",
  CONNEXION_MFA_ECHOUEE: "Échec de vérification multifacteur",
  DECONNEXION: "Déconnexion",
  DEMANDE_RECUPERATION_MDP: "Demande de récupération de mot de passe",
  REINITIALISATION_MDP: "Réinitialisation de mot de passe",
  MFA_ACTIVEE: "Authentification multifacteur activée",
  ACCES_INTER_HOTEL_REFUSE: "Accès inter-établissements refusé",
  PERMISSION_REFUSEE: "Permission refusée",
  PERMISSION_CENTRALE_REFUSEE: "Permission centrale refusée",
  ENTREPRISE_CREEE: "Entreprise créée",
  ENTREPRISE_MODIFIEE: "Entreprise modifiée",
  ETABLISSEMENT_CREE: "Établissement créé",
  ETABLISSEMENT_MODIFIE: "Établissement modifié",
  ETABLISSEMENT_ACTIF: "Établissement activé",
  ETABLISSEMENT_INACTIF: "Établissement désactivé",
  PARAMETRE_ETABLISSEMENT_DEFINI: "Paramètre d'établissement défini",
  UTILISATEUR_CREE: "Utilisateur créé",
  UTILISATEUR_MODIFIE: "Utilisateur modifié",
  UTILISATEUR_STATUT_MODIFIE: "Statut utilisateur modifié",
  AFFECTATION_CREEE: "Affectation attribuée",
  AFFECTATION_REVOQUEE: "Affectation révoquée",
  CHAMBRE_CREEE: "Chambre créée",
  CHAMBRE_STATUT_MODIFIE: "Statut de chambre modifié",
  CHAMBRE_BLOQUEE: "Chambre bloquée",
  RESERVATION_CREEE: "Réservation créée",
  RESERVATION_MODIFIEE: "Réservation modifiée",
  RESERVATION_CONFIRMEE: "Réservation confirmée",
  RESERVATION_ANNULEE: "Réservation annulée",
  RESERVATION_EXPIREE: "Réservation expirée",
  RESERVATION_NON_PRESENTE: "Client non présenté",
  RESERVATION_EN_COURS: "Séjour démarré",
  RESERVATION_TERMINEE: "Réservation terminée",
  ARRIVEE_ENREGISTREE: "Arrivée enregistrée",
  SEJOUR_CHANGEMENT_CHAMBRE: "Changement de chambre effectué",
  DEPART_ENREGISTRE: "Départ enregistré",
  CONFIGURATION_FISCALE_MODIFIEE: "Configuration fiscale modifiée",
  FACTURE_EMISE: "Facture émise",
  NOTE_CREDIT_EMISE: "Note de crédit émise",
  PAIEMENT_ENREGISTRE: "Paiement enregistré",
  REMBOURSEMENT_ENREGISTRE: "Remboursement enregistré",
  CAISSE_OUVERTE: "Caisse ouverte",
  MOUVEMENT_CAISSE_ENREGISTRE: "Mouvement de caisse enregistré",
  CAISSE_CLOTUREE: "Caisse clôturée",
  CLOTURE_CAISSE_VALIDEE: "Clôture de caisse validée",
  DEPENSE_ENREGISTREE: "Dépense enregistrée",
};

const STATUTS: Record<string, string> = {
  ACTIF: "Actif",
  INACTIF: "Inactif",
  SUSPENDU: "Suspendu",
  DESACTIVE: "Désactivé",
  BROUILLON: "Brouillon",
  EN_ATTENTE: "En attente",
  CONFIRMEE: "Confirmée",
  EN_COURS: "En cours",
  TERMINEE: "Terminée",
  ANNULEE: "Annulée",
  EXPIREE: "Expirée",
  NON_PRESENTE: "Non présentée",
  DISPONIBLE: "Disponible",
  BLOQUEE: "Bloquée",
  HORS_SERVICE: "Hors service",
  PROPRE: "Propre",
  A_NETTOYER: "À nettoyer",
  EN_NETTOYAGE: "En nettoyage",
  EN_INSPECTION: "En inspection",
  OCCUPEE: "Occupée",
  MAINTENANCE: "En maintenance",
  EMISE: "Émise",
  PAYEE_PARTIELLEMENT: "Payée partiellement",
  PAYEE: "Payée",
  ANNULEE_PAR_AVOIR: "Annulée par avoir",
  CONFIRME: "Confirmé",
  ECHOUE: "Échoué",
  REMBOURSE: "Remboursé",
  OUVERTE: "Ouverte",
  FERMEE: "Fermée",
  SOUMISE: "Soumise",
  VALIDEE: "Validée",
  A_FAIRE: "À faire",
  VERIFIEE: "Vérifiée",
  RESOLUE: "Résolue",
  CLOTUREE: "Clôturée",
  FACTUREE: "Facturée",
  SERVIE: "Servie",
  EN_PREPARATION: "En préparation",
  CONGE: "En congé",
};

const RESULTATS_AUDIT: Record<string, string> = {
  SUCCES: "Succès",
  REFUS: "Refusé",
  ERREUR: "Erreur",
};

const MOYENS_PAIEMENT: Record<string, string> = {
  ESPECES: "Espèces",
  CARTE: "Carte bancaire",
  VIREMENT: "Virement bancaire",
  MOBILE_MONEY: "Mobile Money",
  CHEQUE: "Chèque",
};

const ROLES: Record<string, string> = {
  SUPER_ADMIN: "Super administrateur",
  PROPRIETAIRE: "Propriétaire",
  DIRECTION_GENERALE: "Direction générale",
  DIRECTEUR_HOTEL: "Directeur d'hôtel",
  RECEPTIONNISTE: "Réceptionniste",
  COMPTABLE_CAISSIER: "Comptable / Caissier",
  RESPONSABLE_RH: "Responsable RH",
  RESPONSABLE_STOCK: "Responsable stock",
  RESPONSABLE_ENTRETIEN: "Responsable entretien",
};

const PRIORITES: Record<string, string> = {
  BASSE: "Basse",
  NORMALE: "Normale",
  HAUTE: "Haute",
  URGENTE: "Urgente",
};

const CANAUX: Record<string, string> = {
  PUBLIC: "En ligne",
  RECEPTION: "Réception",
  TELEPHONE: "Téléphone",
};

const TYPES_MOUVEMENT: Record<string, string> = {
  ENCAISSEMENT: "Encaissement",
  DECAISSEMENT: "Décaissement",
  OUVERTURE: "Ouverture",
  CLOTURE: "Clôture",
  CORRECTION: "Correction",
  REMBOURSEMENT: "Remboursement",
  ENTREE: "Entrée",
  SORTIE: "Sortie",
  AJUSTEMENT: "Ajustement",
  INVENTAIRE: "Inventaire",
};

function formaterFallback(code: string): string {
  if (!code) return "-";
  const propre = code.replace(/_/g, " ").toLowerCase();
  return propre.charAt(0).toUpperCase() + propre.slice(1);
}

export function libelleActionAudit(code: string): string {
  return ACTIONS_AUDIT[code] || formaterFallback(code);
}

export function libelleStatut(code: string): string {
  return STATUTS[code] || formaterFallback(code);
}

export function libelleResultatAudit(code: string): string {
  return RESULTATS_AUDIT[code] || formaterFallback(code);
}

export function libelleMoyenPaiement(code: string): string {
  return MOYENS_PAIEMENT[code] || formaterFallback(code);
}

export function libelleRole(code: string): string {
  return ROLES[code] || formaterFallback(code);
}

export function libellePriorite(code: string): string {
  return PRIORITES[code] || formaterFallback(code);
}

export function libelleCanal(code: string): string {
  return CANAUX[code] || formaterFallback(code);
}

export function libelleTypeMouvement(code: string): string {
  return TYPES_MOUVEMENT[code] || formaterFallback(code);
}
