import { ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { LayoutAdmin } from "./components/LayoutAdmin";
import { FournisseurAuth, utiliserAuth } from "./context/AuthContext";
import { ConnexionPage } from "./pages/authentification/Actions";
import { ListePage as TableauBordPage } from "./pages/tableau-bord/ListePage";
import { ListePage as HotelPage } from "./pages/hotel/ListePage";
import { DetailPage as DetailHotelPage } from "./pages/hotel/DetailPage";
import { ModifierPage as ModifierHotelPage } from "./pages/hotel/ModifierPage";
import { ListePage as HebergementPage } from "./pages/hebergement/ListePage";
import { CreerPage as CreerChambrePage } from "./pages/hebergement/CreerPage";
import { DetailPage as DetailChambrePage } from "./pages/hebergement/DetailPage";
import { ModifierPage as ModifierChambrePage } from "./pages/hebergement/ModifierPage";
import { SupprimerPage as DesactiverChambrePage } from "./pages/hebergement/SupprimerPage";
import { ListePage as ReservationsPage } from "./pages/reservations/ListePage";
import { CreerPage as CreerReservationPage } from "./pages/reservations/CreerPage";
import { DetailPage as DetailReservationPage } from "./pages/reservations/DetailPage";
import { ModifierPage as ModifierReservationPage } from "./pages/reservations/ModifierPage";
import { SupprimerPage as AnnulerReservationPage } from "./pages/reservations/SupprimerPage";
import { ListePage as ReceptionPage } from "./pages/reception/ListePage";
import { CreerPage as EnregistrerArriveePage } from "./pages/reception/CreerPage";
import { DetailPage as DetailSejourPage } from "./pages/reception/DetailPage";
import { ModifierPage as ChangerChambrePage } from "./pages/reception/ModifierPage";
import { PrestationPage as AjouterPrestationPage } from "./pages/reception/PrestationPage";
import { SupprimerPage as EnregistrerDepartPage } from "./pages/reception/SupprimerPage";
import { ListePage as ClientsPage } from "./pages/clients/ListePage";
import { CreerPage as CreerClientPage } from "./pages/clients/CreerPage";
import { DetailPage as DetailClientPage } from "./pages/clients/DetailPage";
import { ModifierPage as ModifierClientPage } from "./pages/clients/ModifierPage";
import { SupprimerPage as SupprimerClientPage } from "./pages/clients/SupprimerPage";

/* ============================================================
   ✅ FINANCES — fichiers séparés (remplace les 4 monolityes)
   ============================================================ */
import { ListePage as FinancesPage } from "./pages/finances/ListePage";
import { CreerFacturePage } from "./pages/finances/CreerFacturePage";
import { DetailFacturePage } from "./pages/finances/DetailFacturePage";
import { AvoirFacturePage } from "./pages/finances/AvoirFacturePage";
import { CreerPaiementPage } from "./pages/finances/CreerPaiementPage";
import { DetailPaiementPage } from "./pages/finances/DetailPaiementPage";
import { RembourserPaiementPage } from "./pages/finances/RembourserPaiementPage";
import { CreerCaissePage } from "./pages/finances/CreerCaissePage";
import { DetailCaissePage } from "./pages/finances/DetailCaissePage";
import { OuvrirCaissePage } from "./pages/finances/OuvrirCaissePage";
import { MouvementCaissePage } from "./pages/finances/MouvementCaissePage";
import { CloturerCaissePage } from "./pages/finances/CloturerCaissePage";
import { ValiderCloturePage } from "./pages/finances/ValiderCloturePage";
import { CreerDepensePage } from "./pages/finances/CreerDepensePage";
import { CreerTaxePage } from "./pages/finances/CreerTaxePage";

/* ============================================================
   ✅ OPÉRATIONS — fichiers séparés
   ============================================================ */
import { ListePage as OperationsPage } from "./pages/operations/ListePage";
import { CreerArticlePage } from "./pages/operations/CreerArticlePage";
import { MouvementStockPage } from "./pages/operations/MouvementStockPage";
import { CreerTachePage } from "./pages/operations/CreerTachePage";
import { CreerMaintenancePage } from "./pages/operations/CreerMaintenancePage";
import { CreerEmployePage } from "./pages/operations/CreerEmployePage";
import { CreerProduitRestoPage } from "./pages/operations/CreerProduitRestoPage";
import { CreerCommandeRestoPage } from "./pages/operations/CreerCommandeRestoPage";

import { ListePage as RapportsPage } from "./pages/rapports/ListePage";
import { ExporterPage as ExporterRapportPage } from "./pages/rapports/ExporterPage";
import { ListePage as UtilisateursPage } from "./pages/utilisateurs/ListePage";
import { CreerPage as CreerUtilisateurPage } from "./pages/utilisateurs/CreerPage";
import { DetailPage as DetailUtilisateurPage } from "./pages/utilisateurs/DetailPage";
import { ModifierPage as ModifierUtilisateurPage } from "./pages/utilisateurs/ModifierPage";
import { SupprimerPage as SupprimerUtilisateurPage } from "./pages/utilisateurs/SupprimerPage";
import { AffecterPage as AffecterUtilisateurPage } from "./pages/utilisateurs/AffecterPage";
import { ListePage as AuditPage } from "./pages/audit/ListePage";
import { DetailPage as ProfilPage } from "./pages/profil/DetailPage";
import { ModifierPage as ModifierProfilPage } from "./pages/profil/ModifierPage";

/* ============================================================================
   ROUTES PROTÉGÉES
   ============================================================================ */
function RoutesProtegees() {
  const { profil, chargement, estCentral, aPermission, aPermissionCentrale } =
    utiliserAuth();

  if (chargement) {
    return (
      <div className="session-chargement" role="status">
        Chargement de votre session…
      </div>
    );
  }

  if (!profil) return <ConnexionPage />;

  const droits = {
    tableau: aPermission("rapport.hotel"),
    hotel: aPermission(
      "etablissement.lire",
      "etablissement.gerer",
      "etablissement.parametres"
    ),
    hotelGerer: aPermission("etablissement.gerer", "etablissement.parametres"),
    hebergement: aPermission("chambre.lire"),
    hebergementGerer: aPermission("chambre.gerer"),
    reservations: aPermission("reservation.lire"),
    reservationsGerer: aPermission("reservation.gerer"),
    reception: aPermission("reception.lire"),
    receptionGerer: aPermission("reception.gerer"),
    clients: aPermission("client.lire"),
    clientsGerer: aPermission("client.gerer"),
    finances: aPermission(
      "facture.lire",
      "facture.emettre",
      "paiement.lire",
      "paiement.encaisser",
      "paiement.rembourser",
      "caisse.lire",
      "caisse.gerer",
      "caisse.cloturer",
      "caisse.valider_cloture",
      "depense.lire",
      "depense.gerer",
      "fiscalite.gerer"
    ),
    operations: aPermission(
      "stock.lire",
      "stock.gerer",
      "entretien.lire",
      "entretien.gerer",
      "personnel.lire",
      "personnel.gerer",
      "restauration.lire",
      "restauration.gerer"
    ),
    rapports: aPermission("rapport.hotel", "rapport.exporter"),
    rapportsExporter: aPermission("rapport.exporter"),
    utilisateurs: aPermission("utilisateur.lire"),
    utilisateursGerer: estCentral
      ? aPermissionCentrale("utilisateur.gerer")
      : aPermission("utilisateur.gerer"),
    audit: aPermission("audit.lire"),
  };

  const destinations: [boolean, string][] = [
    [droits.tableau, "/"],
    [droits.hotel, "/hotel"],
    [droits.hebergement, "/hebergement"],
    [droits.reservations, "/reservations"],
    [droits.reception, "/reception"],
    [droits.clients, "/clients"],
    [droits.finances, "/finances"],
    [droits.operations, "/operations"],
    [droits.rapports, "/rapports"],
    [droits.utilisateurs, "/utilisateurs"],
    [droits.audit, "/audit"],
  ];

  const destination = destinations.find(([ok]) => ok)?.[1] || "/profil";

  const proteger = (ok: boolean, page: ReactNode) =>
    ok ? page : <Navigate to={destination} replace />;

  return (
    <LayoutAdmin>
      <Routes>
        <Route path="/" element={proteger(droits.tableau, <TableauBordPage />)} />

        {/* Hôtel */}
        <Route path="/hotel" element={proteger(droits.hotel, <HotelPage />)} />
        <Route path="/hotel/detail" element={proteger(droits.hotel, <DetailHotelPage />)} />
        <Route path="/hotel/modifier" element={proteger(droits.hotelGerer, <ModifierHotelPage />)} />

        {/* Hébergement */}
        <Route path="/hebergement" element={proteger(droits.hebergement, <HebergementPage />)} />
        <Route path="/hebergement/creer" element={proteger(droits.hebergementGerer, <CreerChambrePage />)} />
        <Route path="/hebergement/:id" element={proteger(droits.hebergement, <DetailChambrePage />)} />
        <Route path="/hebergement/:id/modifier" element={proteger(droits.hebergementGerer, <ModifierChambrePage />)} />
        <Route path="/hebergement/:id/supprimer" element={proteger(droits.hebergementGerer, <DesactiverChambrePage />)} />

        {/* Réservations */}
        <Route path="/reservations" element={proteger(droits.reservations, <ReservationsPage />)} />
        <Route path="/reservations/creer" element={proteger(droits.reservationsGerer, <CreerReservationPage />)} />
        <Route path="/reservations/:id" element={proteger(droits.reservations, <DetailReservationPage />)} />
        <Route path="/reservations/:id/modifier" element={proteger(droits.reservationsGerer, <ModifierReservationPage />)} />
        <Route path="/reservations/:id/annuler" element={proteger(droits.reservationsGerer, <AnnulerReservationPage />)} />

        {/* Réception */}
        <Route path="/reception" element={proteger(droits.reception, <ReceptionPage />)} />
        <Route path="/reception/creer" element={proteger(droits.receptionGerer, <EnregistrerArriveePage />)} />
        <Route path="/reception/:id" element={proteger(droits.reception, <DetailSejourPage />)} />
        <Route path="/reception/:id/modifier" element={proteger(droits.receptionGerer, <ChangerChambrePage />)} />
        <Route path="/reception/:id/prestation" element={proteger(droits.receptionGerer, <AjouterPrestationPage />)} />
        <Route path="/reception/:id/cloturer" element={proteger(droits.receptionGerer, <EnregistrerDepartPage />)} />

        {/* Clients */}
        <Route path="/clients" element={proteger(droits.clients, <ClientsPage />)} />
        <Route path="/clients/creer" element={proteger(droits.clientsGerer, <CreerClientPage />)} />
        <Route path="/clients/:id" element={proteger(droits.clients, <DetailClientPage />)} />
        <Route path="/clients/:id/modifier" element={proteger(droits.clientsGerer, <ModifierClientPage />)} />
        <Route path="/clients/:id/supprimer" element={proteger(droits.clientsGerer, <SupprimerClientPage />)} />

        {/* Finances — utilise les fichiers séparés */}
        <Route path="/finances" element={proteger(droits.finances, <FinancesPage />)} />
        <Route path="/finances/factures/creer" element={proteger(aPermission("facture.emettre"), <CreerFacturePage />)} />
        <Route path="/finances/factures/:id" element={proteger(aPermission("facture.lire"), <DetailFacturePage />)} />
        <Route path="/finances/factures/:id/avoir" element={proteger(aPermission("facture.emettre"), <AvoirFacturePage />)} />
        <Route path="/finances/paiements/creer" element={proteger(aPermission("paiement.encaisser"), <CreerPaiementPage />)} />
        <Route path="/finances/paiements/:id" element={proteger(aPermission("paiement.lire"), <DetailPaiementPage />)} />
        <Route path="/finances/paiements/:id/rembourser" element={proteger(aPermission("paiement.rembourser"), <RembourserPaiementPage />)} />
        <Route path="/finances/caisses/creer" element={proteger(aPermission("caisse.gerer"), <CreerCaissePage />)} />
        <Route path="/finances/caisses/:id" element={proteger(aPermission("caisse.lire"), <DetailCaissePage />)} />
        <Route path="/finances/caisses/:id/ouvrir" element={proteger(aPermission("caisse.gerer"), <OuvrirCaissePage />)} />
        <Route path="/finances/caisses/:id/mouvement" element={proteger(aPermission("caisse.gerer"), <MouvementCaissePage />)} />
        <Route path="/finances/caisses/:id/cloturer" element={proteger(aPermission("caisse.cloturer"), <CloturerCaissePage />)} />
        <Route path="/finances/clotures/:id/valider" element={proteger(aPermission("caisse.valider_cloture"), <ValiderCloturePage />)} />
        <Route path="/finances/depenses/creer" element={proteger(aPermission("depense.gerer"), <CreerDepensePage />)} />
        <Route path="/finances/fiscalite/creer" element={proteger(aPermission("fiscalite.gerer"), <CreerTaxePage />)} />

        {/* Opérations — utilise les fichiers séparés */}
        <Route path="/operations" element={proteger(droits.operations, <OperationsPage />)} />
        <Route path="/operations/stocks/creer" element={proteger(aPermission("stock.gerer"), <CreerArticlePage />)} />
        <Route path="/operations/stocks/mouvement" element={proteger(aPermission("stock.gerer"), <MouvementStockPage />)} />
        <Route path="/operations/entretien/creer" element={proteger(aPermission("entretien.gerer"), <CreerTachePage />)} />
        <Route path="/operations/maintenance/creer" element={proteger(aPermission("entretien.gerer"), <CreerMaintenancePage />)} />
        <Route path="/operations/personnel/creer" element={proteger(aPermission("personnel.gerer"), <CreerEmployePage />)} />
        <Route path="/operations/restauration/produits/creer" element={proteger(aPermission("restauration.gerer"), <CreerProduitRestoPage />)} />
        <Route path="/operations/restauration/commandes/creer" element={proteger(aPermission("restauration.gerer"), <CreerCommandeRestoPage />)} />

        {/* Rapports */}
        <Route path="/rapports" element={proteger(droits.rapports, <RapportsPage />)} />
        <Route path="/rapports/exporter" element={proteger(droits.rapportsExporter, <ExporterRapportPage />)} />

        {/* Utilisateurs */}
        <Route path="/utilisateurs" element={proteger(droits.utilisateurs, <UtilisateursPage />)} />
        <Route path="/utilisateurs/creer" element={proteger(droits.utilisateursGerer, <CreerUtilisateurPage />)} />
        <Route path="/utilisateurs/:id" element={proteger(droits.utilisateurs, <DetailUtilisateurPage />)} />
        <Route path="/utilisateurs/:id/modifier" element={proteger(droits.utilisateursGerer, <ModifierUtilisateurPage />)} />
        <Route path="/utilisateurs/:id/affecter" element={proteger(droits.utilisateursGerer, <AffecterUtilisateurPage />)} />
        <Route path="/utilisateurs/:id/supprimer" element={proteger(droits.utilisateursGerer, <SupprimerUtilisateurPage />)} />

        {/* Audit & Profil */}
        <Route path="/audit" element={proteger(droits.audit, <AuditPage />)} />
        <Route path="/profil" element={<ProfilPage />} />
        <Route path="/profil/modifier" element={<ModifierProfilPage />} />

        <Route path="*" element={<Navigate to={destination} replace />} />
      </Routes>
    </LayoutAdmin>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <FournisseurAuth>
        <RoutesProtegees />
      </FournisseurAuth>
    </BrowserRouter>
  );
}