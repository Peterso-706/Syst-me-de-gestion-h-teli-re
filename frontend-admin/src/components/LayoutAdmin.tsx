import { ReactNode, useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { utiliserAuth } from "../context/AuthContext";
import { libelleRole } from "../utils/libelles";

export function LayoutAdmin({ children }: { children: ReactNode }) {
  const { profil, etablissementActif, aPermission, deconnecter } =
    utiliserAuth();

  const [menuOuvert, setMenuOuvert] = useState(false);
  const [modeSombre, setModeSombre] = useState<boolean>(() => {
    try {
      return localStorage.getItem("sgh_admin_theme") === "dark";
    } catch {
      return false;
    }
  });
  const location = useLocation();

  useEffect(() => {
    document.documentElement.setAttribute(
      "data-theme",
      modeSombre ? "dark" : "light"
    );
    try {
      localStorage.setItem("sgh_admin_theme", modeSombre ? "dark" : "light");
    } catch {
      // Ignore storage errors
    }
  }, [modeSombre]);

  useEffect(() => {
    setMenuOuvert(false);
  }, [location.pathname]);

  useEffect(() => {
    document.body.classList.toggle("menu-mobile-ouvert", menuOuvert);
    return () => document.body.classList.remove("menu-mobile-ouvert");
  }, [menuOuvert]);

  useEffect(() => {
    if (!menuOuvert) return;
    const fermerEchap = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOuvert(false);
    };
    document.addEventListener("keydown", fermerEchap);
    return () => document.removeEventListener("keydown", fermerEchap);
  }, [menuOuvert]);

  const peutVoirRapports = aPermission("rapport.hotel", "rapport.exporter");
  const fermer = () => setMenuOuvert(false);

  const dateAujourdhui = new Date().toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const initiales = `${profil?.prenom?.charAt(0) ?? "A"}${profil?.nom?.charAt(0) ?? "D"}`.toUpperCase();

  return (
    <div className="layout-admin">
      {menuOuvert && (
        <div
          className="menu-mobile-overlay"
          onClick={fermer}
          aria-hidden="true"
        />
      )}

      <aside
        id="menu-lateral"
        className={`barre-laterale ${menuOuvert ? "barre-laterale-ouverte" : ""}`}
        aria-label="Navigation administration"
      >
        <div className="logo">
          <span className="logo-badge-emeraude">
            <i className="bi bi-building-check" aria-hidden="true" />
          </span>
          <span style={{ fontWeight: 800, fontSize: "1.05rem" }}>SGH Admin</span>
          <button
            type="button"
            className="menu-mobile-fermer"
            onClick={fermer}
            aria-label="Fermer le menu"
          >
            <i className="bi bi-x-lg" aria-hidden="true" />
          </button>
        </div>

        <div className="menu-groupe-titre">Menu</div>

        {aPermission("rapport.hotel") && (
          <NavLink
            to="/"
            end
            className={({ isActive }) => `menu-lien ${isActive ? "actif" : ""}`}
          >
            <i className="bi bi-speedometer2" aria-hidden="true" />
            <span>Tableau de bord</span>
          </NavLink>
        )}

        {aPermission(
          "etablissement.lire",
          "etablissement.gerer",
          "etablissement.parametres"
        ) && (
          <NavLink
            to="/hotel"
            className={({ isActive }) => `menu-lien ${isActive ? "actif" : ""}`}
          >
            <i className="bi bi-building" aria-hidden="true" />
            <span>Hôtel</span>
          </NavLink>
        )}

        {aPermission("chambre.lire") && (
          <NavLink
            to="/hebergement"
            className={({ isActive }) => `menu-lien ${isActive ? "actif" : ""}`}
          >
            <i className="bi bi-door-open" aria-hidden="true" />
            <span>Chambres &amp; Tarifs</span>
          </NavLink>
        )}

        {aPermission("reservation.lire") && (
          <NavLink
            to="/reservations"
            className={({ isActive }) => `menu-lien ${isActive ? "actif" : ""}`}
          >
            <i className="bi bi-calendar2-check" aria-hidden="true" />
            <span>Réservations</span>
          </NavLink>
        )}

        {aPermission("reception.lire") && (
          <NavLink
            to="/reception"
            className={({ isActive }) => `menu-lien ${isActive ? "actif" : ""}`}
          >
            <i className="bi bi-bell" aria-hidden="true" />
            <span>Réception &amp; Séjours</span>
          </NavLink>
        )}

        {aPermission("client.lire") && (
          <NavLink
            to="/clients"
            className={({ isActive }) => `menu-lien ${isActive ? "actif" : ""}`}
          >
            <i className="bi bi-people" aria-hidden="true" />
            <span>Clients</span>
          </NavLink>
        )}

        <div className="menu-groupe-titre">Finances &amp; Opérations</div>

        {aPermission(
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
        ) && (
          <NavLink
            to="/finances"
            className={({ isActive }) => `menu-lien ${isActive ? "actif" : ""}`}
          >
            <i className="bi bi-wallet2" aria-hidden="true" />
            <span>Factures &amp; Caisses</span>
          </NavLink>
        )}

        {aPermission(
          "stock.lire",
          "stock.gerer",
          "entretien.lire",
          "entretien.gerer",
          "personnel.lire",
          "personnel.gerer",
          "restauration.lire",
          "restauration.gerer"
        ) && (
          <NavLink
            to="/operations"
            className={({ isActive }) => `menu-lien ${isActive ? "actif" : ""}`}
          >
            <i className="bi bi-tools" aria-hidden="true" />
            <span>Opérations &amp; Stocks</span>
          </NavLink>
        )}

        {peutVoirRapports && (
          <NavLink
            to="/rapports"
            className={({ isActive }) => `menu-lien ${isActive ? "actif" : ""}`}
          >
            <i className="bi bi-bar-chart-line" aria-hidden="true" />
            <span>Rapports</span>
          </NavLink>
        )}

        <div className="menu-groupe-titre">Outils</div>

        {aPermission("utilisateur.lire") && (
          <NavLink
            to="/utilisateurs"
            className={({ isActive }) => `menu-lien ${isActive ? "actif" : ""}`}
          >
            <i className="bi bi-person-badge" aria-hidden="true" />
            <span>Utilisateurs &amp; Rôles</span>
          </NavLink>
        )}

        {aPermission("audit.lire") && (
          <NavLink
            to="/audit"
            className={({ isActive }) => `menu-lien ${isActive ? "actif" : ""}`}
          >
            <i className="bi bi-shield-check" aria-hidden="true" />
            <span>Journaux d'audit</span>
          </NavLink>
        )}

        <div className="zone-deconnexion">
          <NavLink
            to="/profil"
            className={({ isActive }) => `menu-lien ${isActive ? "actif" : ""}`}
          >
            <i className="bi bi-person-lock" aria-hidden="true" />
            <span>Mon profil &amp; MFA</span>
          </NavLink>
          <button
            type="button"
            onClick={deconnecter}
            className="menu-lien menu-deconnexion"
            aria-label="Déconnexion"
          >
            <i className="bi bi-box-arrow-right" aria-hidden="true" />
            <span>Déconnexion</span>
          </button>
        </div>
      </aside>

      <div className="zone-principale">
        <header className="barre-haut">
          <button
            type="button"
            className="menu-mobile-ouvrir"
            onClick={() => setMenuOuvert(true)}
            aria-label="Ouvrir le menu"
            aria-expanded={menuOuvert}
            aria-controls="menu-lateral"
          >
            <i className="bi bi-list" style={{ fontSize: "1.4rem" }} aria-hidden="true" />
          </button>

          <div className="barre-haut-infos">
            <div className="barre-haut-titre">
              {etablissementActif ? etablissementActif.nom : "Administration"}
            </div>
            <div className="barre-haut-contexte" style={{ textTransform: "capitalize" }}>
              {dateAujourdhui} · Devise : <strong>HTG</strong>
            </div>
          </div>

          <div className="barre-haut-actions" style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
            <button
              type="button"
              className="barre-haut-pill-icone"
              onClick={() => setModeSombre((v) => !v)}
              aria-label={modeSombre ? "Passer en mode clair" : "Passer en mode sombre"}
              title={modeSombre ? "Mode clair" : "Mode sombre"}
            >
              <i className={`bi ${modeSombre ? "bi-sun-fill" : "bi-moon-stars"}`} aria-hidden="true" />
            </button>
            <NavLink to="/reservations" className="barre-haut-pill-icone" aria-label="Rechercher réservations">
              <i className="bi bi-search" aria-hidden="true" />
            </NavLink>
            <NavLink to="/reception" className="barre-haut-pill-icone" aria-label="Arrivées du jour">
              <i className="bi bi-bell" aria-hidden="true" />
            </NavLink>
            <NavLink to="/profil" className="barre-haut-profil" title="Utilisateur connecté">
              <span className="barre-haut-avatar">{initiales}</span>
              <span style={{ display: "flex", flexDirection: "column", lineHeight: 1.15 }}>
                <strong style={{ fontSize: "0.84rem" }}>
                  {profil?.prenom} {profil?.nom}
                </strong>
                <span className="badge-roles" style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>
                  {profil?.roles.map(libelleRole).join(", ")}
                </span>
              </span>
            </NavLink>
          </div>
        </header>

        <main className="contenu-principal">{children}</main>
      </div>

      {/* Mobile Bottom Nav (Finora style with Bootstrap Icons) */}
      <nav className="mobile-bottom-nav" aria-label="Navigation rapide mobile">
        <NavLink to="/" end className={({ isActive }) => `mobile-bottom-lien ${isActive ? "actif" : ""}`}>
          <i className="bi bi-house-door" aria-hidden="true" />
          <span>Tableau</span>
        </NavLink>
        <NavLink to="/reservations" className={({ isActive }) => `mobile-bottom-lien ${isActive ? "actif" : ""}`}>
          <i className="bi bi-calendar2-check" aria-hidden="true" />
          <span>Réserv.</span>
        </NavLink>
        <NavLink to="/reception" className={({ isActive }) => `mobile-bottom-lien ${isActive ? "actif" : ""}`}>
          <i className="bi bi-bell" aria-hidden="true" />
          <span>Réception</span>
        </NavLink>
        <NavLink to="/finances" className={({ isActive }) => `mobile-bottom-lien ${isActive ? "actif" : ""}`}>
          <i className="bi bi-wallet2" aria-hidden="true" />
          <span>Finances</span>
        </NavLink>
        <NavLink to="/profil" className={({ isActive }) => `mobile-bottom-lien ${isActive ? "actif" : ""}`}>
          <i className="bi bi-person-circle" aria-hidden="true" />
          <span>Profil</span>
        </NavLink>
      </nav>
    </div>
  );
}
