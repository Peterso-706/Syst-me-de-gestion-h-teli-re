"""Export centralisé de tous les modèles SQLAlchemy pour Alembic et l'application."""

from app.base_donnees.base import Base
from app.base_donnees.modeles.acces import (
    Affectation,
    JetonRecuperation,
    Permission,
    Role,
    RolePermission,
    SessionUtilisateur,
    Utilisateur,
)
from app.base_donnees.modeles.clients import Client, Occupant
from app.base_donnees.modeles.facturation import (
    ConfigurationFiscale,
    Facture,
    LigneFacture,
    NoteCredit,
)
from app.base_donnees.modeles.finances import (
    Caisse,
    ClotureCaisse,
    Depense,
    MouvementCaisse,
)
from app.base_donnees.modeles.gouvernance import (
    JournalAudit,
    Notification,
    PieceJustificative,
)
from app.base_donnees.modeles.hebergement import (
    BlocageChambre,
    CategorieChambre,
    CategorieEquipement,
    Chambre,
    ChambreEquipement,
    Equipement,
    HistoriqueStatutChambre,
    Tarif,
)
from app.base_donnees.modeles.operations import (
    ArticleStock,
    CommandeRestauration,
    DemandeMaintenance,
    Employe,
    LigneCommandeRestauration,
    MouvementStock,
    ProduitRestauration,
    TacheEntretien,
)
from app.base_donnees.modeles.paiements import CleIdempotence, Paiement, Remboursement
from app.base_donnees.modeles.reception import (
    ChangementChambre,
    PrestationSejour,
    Sejour,
)
from app.base_donnees.modeles.reservations import (
    ChambreReservee,
    HistoriqueReservation,
    Reservation,
)
from app.base_donnees.modeles.organisation import (
    CompteurSequence,
    Entreprise,
    Etablissement,
    ParametreEtablissement,
)

__all__ = [
    "Base",
    "Entreprise",
    "Etablissement",
    "CompteurSequence",
    "ParametreEtablissement",
    "Utilisateur",
    "Role",
    "Permission",
    "RolePermission",
    "Affectation",
    "SessionUtilisateur",
    "JetonRecuperation",
    "CategorieChambre",
    "Equipement",
    "CategorieEquipement",
    "ChambreEquipement",
    "Chambre",
    "Tarif",
    "BlocageChambre",
    "HistoriqueStatutChambre",
    "Client",
    "Occupant",
    "Reservation",
    "ChambreReservee",
    "HistoriqueReservation",
    "Sejour",
    "ChangementChambre",
    "PrestationSejour",
    "ConfigurationFiscale",
    "Facture",
    "LigneFacture",
    "NoteCredit",
    "Paiement",
    "Remboursement",
    "CleIdempotence",
    "Caisse",
    "MouvementCaisse",
    "ClotureCaisse",
    "Depense",
    "Employe",
    "ArticleStock",
    "MouvementStock",
    "TacheEntretien",
    "DemandeMaintenance",
    "ProduitRestauration",
    "CommandeRestauration",
    "LigneCommandeRestauration",
    "JournalAudit",
    "Notification",
    "PieceJustificative",
]
