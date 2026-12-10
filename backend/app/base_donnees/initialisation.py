"""Initialisation des rôles et permissions de référence conformes à SEL-GH-001 §3 et §13."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.base_donnees.modeles.acces import Permission, Role, RolePermission

PERMISSIONS_REFERENCE: list[tuple[str, str, str]] = [
    # Entreprise & Établissements
    ("entreprise.lire", "organisation", "Consulter la fiche entreprise"),
    ("entreprise.gerer", "organisation", "Créer et modifier la fiche entreprise"),
    ("etablissement.lire", "organisation", "Consulter les établissements autorisés"),
    ("etablissement.gerer", "organisation", "Créer, modifier et activer/désactiver un établissement"),
    ("etablissement.parametres", "organisation", "Gérer les paramètres d'un établissement"),
    # Utilisateurs & Rôles
    ("utilisateur.lire", "acces", "Consulter les comptes utilisateurs"),
    ("utilisateur.gerer", "acces", "Créer, suspendre, désactiver des comptes et affectations"),
    ("role.gerer", "acces", "Attribuer et gérer les rôles et permissions"),
    # Hébergement
    ("chambre.lire", "hebergement", "Consulter catégories, chambres, tarifs et disponibilités"),
    ("chambre.gerer", "hebergement", "Créer et modifier catégories, chambres, équipements, tarifs et blocages"),
    ("chambre.etat_operationnel", "hebergement", "Mettre à jour l'état opérationnel d'une chambre"),
    # Clients & Réservations
    ("client.lire", "clients", "Rechercher et consulter les dossiers clients"),
    ("client.gerer", "clients", "Créer et modifier les dossiers clients"),
    ("reservation.lire", "reservations", "Consulter les réservations et le calendrier"),
    ("reservation.gerer", "reservations", "Créer, modifier et annuler des réservations"),
    # Réception
    ("reception.lire", "reception", "Consulter les arrivées, séjours actifs et départs"),
    ("reception.gerer", "reception", "Enregistrer arrivées, changements de chambre, prestations et départs"),
    # Facturation, Paiements & Finances
    ("facture.lire", "finance", "Consulter les factures et notes de crédit"),
    ("facture.emettre", "finance", "Émettre des factures et notes de crédit"),
    ("paiement.lire", "finance", "Consulter les paiements et reçus"),
    ("paiement.encaisser", "finance", "Enregistrer des encaissements"),
    ("paiement.rembourser", "finance", "Effectuer des remboursements"),
    ("caisse.lire", "finance", "Consulter les caisses et mouvements"),
    ("caisse.gerer", "finance", "Ouvrir une caisse et enregistrer des mouvements"),
    ("caisse.cloturer", "finance", "Soumettre une clôture de caisse"),
    ("caisse.valider_cloture", "finance", "Valider une clôture de caisse"),
    ("depense.lire", "finance", "Consulter les dépenses"),
    ("depense.gerer", "finance", "Enregistrer les dépenses et justificatifs"),
    ("fiscalite.gerer", "finance", "Configurer les taux et règles fiscales"),
    # Opérations
    ("personnel.lire", "operations", "Consulter les fiches d'employés"),
    ("personnel.gerer", "operations", "Gérer le personnel et les affectations"),
    ("stock.lire", "operations", "Consulter les articles et mouvements de stock"),
    ("stock.gerer", "operations", "Gérer les articles, mouvements et inventaires"),
    ("entretien.lire", "operations", "Consulter les tâches d'entretien et demandes de maintenance"),
    ("entretien.gerer", "operations", "Créer et suivre tâches d'entretien et maintenance"),
    ("restauration.lire", "operations", "Consulter menus et commandes de restauration"),
    ("restauration.gerer", "operations", "Gérer produits et commandes de restauration"),
    # Rapports & Audit
    ("rapport.hotel", "rapports", "Consulter les tableaux de bord et rapports de l'hôtel"),
    ("rapport.consolide", "rapports", "Consulter les rapports consolidés multi-hôtels"),
    ("rapport.exporter", "rapports", "Exporter les rapports autorisés"),
    ("audit.lire", "gouvernance", "Consulter les journaux d'audit"),
    ("notification.lire", "gouvernance", "Consulter l'historique des notifications"),
    ("contenu_public.gerer", "public", "Gérer les contenus publics publiables"),
]

ROLES_REFERENCE: dict[str, dict] = {
    "SUPER_ADMIN": {
        "nom": "Super administrateur technique",
        "description": "Configuration technique et exploitation contrôlée",
        "niveau_central": True,
        "permissions": [p[0] for p in PERMISSIONS_REFERENCE],
    },
    "PROPRIETAIRE": {
        "nom": "Propriétaire",
        "description": "Supervision complète de l'entreprise et des hôtels autorisés",
        "niveau_central": True,
        "permissions": [p[0] for p in PERMISSIONS_REFERENCE],
    },
    "DIRECTION_GENERALE": {
        "nom": "Direction générale",
        "description": "Pilotage consolidé et paramètres centraux",
        "niveau_central": True,
        "permissions": [
            "entreprise.lire",
            "entreprise.gerer",
            "etablissement.lire",
            "etablissement.gerer",
            "etablissement.parametres",
            "utilisateur.lire",
            "chambre.lire",
            "client.lire",
            "reservation.lire",
            "reception.lire",
            "facture.lire",
            "paiement.lire",
            "caisse.lire",
            "depense.lire",
            "personnel.lire",
            "stock.lire",
            "entretien.lire",
            "restauration.lire",
            "rapport.hotel",
            "rapport.consolide",
            "rapport.exporter",
            "audit.lire",
            "notification.lire",
            "contenu_public.gerer",
        ],
    },
    "DIRECTEUR_HOTEL": {
        "nom": "Directeur d'hôtel",
        "description": "Gestion complète d'un établissement affecté",
        "niveau_central": False,
        "permissions": [
            "etablissement.lire",
            "etablissement.parametres",
            "utilisateur.lire",
            "utilisateur.gerer",
            "chambre.lire",
            "chambre.gerer",
            "chambre.etat_operationnel",
            "client.lire",
            "client.gerer",
            "reservation.lire",
            "reservation.gerer",
            "reception.lire",
            "reception.gerer",
            "facture.lire",
            "facture.emettre",
            "paiement.lire",
            "paiement.encaisser",
            "paiement.rembourser",
            "caisse.lire",
            "caisse.valider_cloture",
            "depense.lire",
            "depense.gerer",
            "fiscalite.gerer",
            "personnel.lire",
            "personnel.gerer",
            "stock.lire",
            "stock.gerer",
            "entretien.lire",
            "entretien.gerer",
            "restauration.lire",
            "restauration.gerer",
            "rapport.hotel",
            "rapport.exporter",
            "audit.lire",
            "notification.lire",
            "contenu_public.gerer",
        ],
    },
    "RECEPTIONNISTE": {
        "nom": "Réceptionniste",
        "description": "Gestion des réservations, arrivées, séjours et départs",
        "niveau_central": False,
        "permissions": [
            "etablissement.lire",
            "chambre.lire",
            "chambre.etat_operationnel",
            "client.lire",
            "client.gerer",
            "reservation.lire",
            "reservation.gerer",
            "reception.lire",
            "reception.gerer",
            "facture.lire",
            "facture.emettre",
            "paiement.lire",
            "entretien.lire",
            "entretien.gerer",
            "restauration.lire",
            "restauration.gerer",
            "notification.lire",
        ],
    },
    "COMPTABLE_CAISSIER": {
        "nom": "Comptable / Caissier",
        "description": "Facturation, encaissements, remboursements, dépenses et clôtures",
        "niveau_central": False,
        "permissions": [
            "etablissement.lire",
            "client.lire",
            "reservation.lire",
            "facture.lire",
            "facture.emettre",
            "paiement.lire",
            "paiement.encaisser",
            "paiement.rembourser",
            "caisse.lire",
            "caisse.gerer",
            "caisse.cloturer",
            "depense.lire",
            "depense.gerer",
            "stock.lire",
            "rapport.hotel",
            "rapport.exporter",
        ],
    },
    "RESPONSABLE_RH": {
        "nom": "Responsable RH",
        "description": "Gestion du personnel de l'établissement",
        "niveau_central": False,
        "permissions": [
            "etablissement.lire",
            "personnel.lire",
            "personnel.gerer",
        ],
    },
    "RESPONSABLE_STOCK": {
        "nom": "Responsable stock",
        "description": "Gestion des articles, mouvements et inventaires",
        "niveau_central": False,
        "permissions": [
            "etablissement.lire",
            "stock.lire",
            "stock.gerer",
            "rapport.hotel",
        ],
    },
    "RESPONSABLE_ENTRETIEN": {
        "nom": "Responsable entretien",
        "description": "Gestion des tâches d'entretien et maintenance",
        "niveau_central": False,
        "permissions": [
            "etablissement.lire",
            "chambre.lire",
            "chambre.etat_operationnel",
            "entretien.lire",
            "entretien.gerer",
        ],
    },
}


def initialiser_roles_et_permissions(db: Session) -> None:
    """Crée ou met à jour de façon idempotente les rôles et permissions de référence."""
    permissions_par_code: dict[str, Permission] = {}
    for p in db.scalars(select(Permission)).all():
        permissions_par_code[p.code] = p

    for code, domaine, description in PERMISSIONS_REFERENCE:
        if code not in permissions_par_code:
            perm = Permission(code=code, domaine=domaine, description=description)
            db.add(perm)
            db.flush()
            permissions_par_code[code] = perm

    roles_par_code: dict[str, Role] = {
        r.code: r for r in db.scalars(select(Role)).all()
    }

    for code_role, info in ROLES_REFERENCE.items():
        role = roles_par_code.get(code_role)
        if not role:
            role = Role(
                code=code_role,
                nom=info["nom"],
                description=info["description"],
                niveau_central=info["niveau_central"],
            )
            db.add(role)
            db.flush()
            roles_par_code[code_role] = role

        existants = {
            rp.id_permission
            for rp in db.scalars(
                select(RolePermission).where(RolePermission.id_role == role.id)
            ).all()
        }
        for code_perm in info["permissions"]:
            perm = permissions_par_code[code_perm]
            if perm.id not in existants:
                db.add(RolePermission(id_role=role.id, id_permission=perm.id))

    db.commit()
