import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { BrowserRouter, Link, NavLink, Route, Routes, useLocation } from "react-router-dom";
import { Menu, Moon, Sun, X } from "lucide-react";
import { apiPublic, EtablissementPublic } from "./api/client";
import { ListePage as AccueilPage } from "./pages/etablissements/ListePage";
import { DetailPage as EtablissementDetailPage } from "./pages/etablissements/DetailPage";
import { CreerPage as ReservationPage } from "./pages/reservations/CreerPage";
import { ListePage as SuiviReservationPage } from "./pages/suivi/ListePage";
import { ListeEtablissementsPage, DetailEtablissementPage as DetailEtablissementAction } from "./pages/etablissements/Actions";
import { CreerReservationPage } from "./pages/reservations/Actions";
import { SuivreReservationPage } from "./pages/suivi/Actions";

function LotusEmblem() {
  return (
    <svg width="34" height="34" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <path
        d="M20 5C23 11 24.5 16.5 20 24C15.5 16.5 17 11 20 5Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M11 12C15 15 17.5 19.5 19 25C13 22 9.5 17.5 11 12Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M29 12C25 15 22.5 19.5 21 25C27 22 30.5 17.5 29 12Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M6 21C11 21 15.5 23 18.5 27C12.5 27.5 8 25.5 6 21Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M34 21C29 21 24.5 23 21.5 27C27.5 27.5 32 25.5 34 21Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M10 31H30" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function AppShell({
  hotel,
  menuOuvert,
  setMenuOuvert,
  modeSombre,
  setModeSombre,
}: {
  hotel: EtablissementPublic | null;
  menuOuvert: boolean;
  setMenuOuvert: Dispatch<SetStateAction<boolean>>;
  modeSombre: boolean;
  setModeSombre: Dispatch<SetStateAction<boolean>>;
}) {
  const { pathname } = useLocation();
  const estAccueil = pathname === "/";
  const nomHotel = hotel?.nom || "Savora";
  const urlAdministration =
    (import.meta as ImportMeta & { env: Record<string, string | undefined> }).env
      .VITE_URL_ADMINISTRATION || "http://127.0.0.1:5174";

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", position: "relative" }}>
      <header
        className="en-tete"
        style={
          estAccueil
            ? undefined
            : { background: "var(--espresso)", borderBottom: "1px solid rgba(230, 198, 135, 0.22)" }
        }
      >
          <div className="conteneur en-tete-interne">
            <Link to="/" className="marque" onClick={() => setMenuOuvert(false)}>
              <span className="marque-logo">
                <LotusEmblem />
              </span>
              <span className="marque-texte">
                <span className="marque-titre">{nomHotel}</span>
                <span className="marque-sous-titre">Hôtel &amp; Restaurant</span>
              </span>
            </Link>

            <nav className="nav-liens" aria-label="Navigation principale">
              <NavLink to="/" end className={({ isActive }) => `nav-lien ${isActive ? "actif" : ""}`}>
                Séjour
              </NavLink>
              <a href="/#gastronomie" className="nav-lien">
                Restauration
              </a>
              <a href="/#collection" className="nav-lien">
                Collection
              </a>
              <a href="/#experiences" className="nav-lien">
                Expériences
              </a>
              <NavLink to="/suivi" className={({ isActive }) => `nav-lien ${isActive ? "actif" : ""}`}>
                Suivi
              </NavLink>
            </nav>

            <div className="nav-actions">
              <button
                type="button"
                className="nav-icone-btn"
                onClick={() => setModeSombre((v) => !v)}
                aria-label={modeSombre ? "Passer en mode clair" : "Passer en mode sombre"}
                title={modeSombre ? "Mode clair" : "Mode sombre"}
              >
                {modeSombre ? <Sun size={17} /> : <Moon size={17} />}
              </button>
              <a href="/#disponibilites" className="bouton bouton-or nav-cta-desktop">
                Réserver
              </a>
              <button
                type="button"
                className="menu-burger"
                aria-label={menuOuvert ? "Fermer le menu" : "Ouvrir le menu"}
                aria-expanded={menuOuvert}
                onClick={() => setMenuOuvert((v) => !v)}
              >
                {menuOuvert ? <X size={20} /> : <Menu size={20} />}
              </button>
            </div>
          </div>

          <div className={`nav-mobile-tiroir ${menuOuvert ? "ouvert" : ""}`}>
            <NavLink to="/" end className="nav-lien" onClick={() => setMenuOuvert(false)}>
              Séjour
            </NavLink>
            <a href="/#gastronomie" className="nav-lien" onClick={() => setMenuOuvert(false)}>
              Restauration
            </a>
            <a href="/#collection" className="nav-lien" onClick={() => setMenuOuvert(false)}>
              Collection
            </a>
            <a href="/#experiences" className="nav-lien" onClick={() => setMenuOuvert(false)}>
              Expériences
            </a>
            <NavLink to="/suivi" className="nav-lien" onClick={() => setMenuOuvert(false)}>
              Suivi de réservation
            </NavLink>
            <a
              href="/#disponibilites"
              className="bouton bouton-or"
              style={{ marginTop: "0.5rem" }}
              onClick={() => setMenuOuvert(false)}
            >
              Réserver maintenant
            </a>
          </div>
        </header>

        <main className={estAccueil ? undefined : "main-decalage-interne"} style={{ flex: 1 }}>
          <Routes>
            <Route path="/" element={<AccueilPage />} />
            <Route path="/hotel" element={<ListeEtablissementsPage />} />
            <Route path="/etablissements/:id" element={<EtablissementDetailPage />} />
            <Route path="/hotel/:id" element={<DetailEtablissementAction />} />
            <Route path="/reserver" element={<ReservationPage />} />
            <Route path="/reservations/creer" element={<CreerReservationPage />} />
            <Route path="/suivi" element={<SuiviReservationPage />} />
            <Route path="/reservations/suivi" element={<SuivreReservationPage />} />
          </Routes>
        </main>

        <footer className="pied-page">
          <div className="conteneur pied-page-grille">
            <div className="marque">
              <span className="marque-logo">
                <LotusEmblem />
              </span>
              <span className="marque-texte">
                <span className="marque-titre" style={{ fontSize: "1.2rem" }}>
                  {nomHotel}
                </span>
                <span className="marque-sous-titre">Hôtel &amp; Restaurant • Haïti</span>
              </span>
            </div>

            <nav className="pied-liens" aria-label="Pied de page">
              <Link to="/">Séjour</Link>
              <a href="/#gastronomie">Restauration</a>
              <a href="/#collection">Collection</a>
              <a href="/#experiences">Expériences</a>
              <Link to="/suivi">Suivi</Link>
              <a href={urlAdministration}>Administration</a>
            </nav>

            <div style={{ color: "rgba(255,255,255,0.62)", fontSize: "0.82rem" }}>
              © {new Date().getFullYear()} {nomHotel} · Devise : HTG
            </div>
          </div>
      </footer>
    </div>
  );
}

export function App() {
  const [menuOuvert, setMenuOuvert] = useState(false);
  const [hotel, setHotel] = useState<EtablissementPublic | null>(null);
  const [modeSombre, setModeSombre] = useState<boolean>(() => {
    try {
      return localStorage.getItem("sgh_public_theme") === "dark";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", modeSombre ? "dark" : "light");
    try {
      localStorage.setItem("sgh_public_theme", modeSombre ? "dark" : "light");
    } catch {
      // Ignore storage errors
    }
  }, [modeSombre]);

  useEffect(() => {
    apiPublic
      .listerEtablissements()
      .then((list) => {
        if (list.length > 0) setHotel(list[0]);
      })
      .catch(() => {});
  }, []);

  return (
    <BrowserRouter>
      <AppShell
        hotel={hotel}
        menuOuvert={menuOuvert}
        setMenuOuvert={setMenuOuvert}
        modeSombre={modeSombre}
        setModeSombre={setModeSombre}
      />
    </BrowserRouter>
  );
}
