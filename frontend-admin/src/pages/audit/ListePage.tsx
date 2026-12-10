import { FormEvent, useCallback, useEffect, useState } from "react";
import { RotateCcw, Search, ShieldCheck } from "lucide-react";
import { apiRequete, ReponsePaginee } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import {
  BadgeStatut,
  BanniereErreur,
  EtatChargement,
  EtatVide,
} from "../../components/Etats";
import { libelleActionAudit, libelleResultatAudit } from "../../utils/libelles";

interface EvenementAudit {
  id: string;
  auteur_email: string | null;
  action: string;
  ressource: string;
  resultat: string;
  id_correlation: string | null;
  cree_le: string;
}

function formaterDateHeure(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function classeBadgeResultat(resultat: string): string {
  if (resultat === "SUCCES") return "badge-succes";
  if (resultat === "REFUS") return "badge-attention";
  return "badge-danger";
}

export function ListePage() {
  const { etablissementActif, aPermissionCentrale } = utiliserAuth();
  const estAuditCentral = aPermissionCentrale("audit.lire");

  const [evenements, setEvenements] = useState<EvenementAudit[]>([]);
  const [action, setAction] = useState("");
  const [ressource, setRessource] = useState("");
  const [resultat, setResultat] = useState("");
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);

  const charger = useCallback(async () => {
    setChargement(true);
    setErreur(null);
    try {
      const qs = new URLSearchParams({ taille: "50" });
      if (action.trim()) qs.set("action", action.trim());
      if (ressource.trim()) qs.set("ressource", ressource.trim());
      if (resultat) qs.set("resultat", resultat);

      const chemin = estAuditCentral
        ? `/admin/audit?${qs.toString()}`
        : etablissementActif
          ? `/admin/etablissements/${etablissementActif.id}/audit?${qs.toString()}`
          : null;

      if (!chemin) {
        setEvenements([]);
        return;
      }

      const res = await apiRequete<ReponsePaginee<EvenementAudit>>(chemin);
      setEvenements(res.elements);
    } catch (e) {
      setErreur((e as Error).message);
      setEvenements([]);
    } finally {
      setChargement(false);
    }
  }, [action, ressource, resultat, estAuditCentral, etablissementActif]);

  useEffect(() => {
    charger();
  }, [charger]);

  function filtrer(e: FormEvent) {
    e.preventDefault();
    charger();
  }

  function reinitialiser() {
    setAction("");
    setRessource("");
    setResultat("");
  }

  const aFiltre = Boolean(action || ressource || resultat);

  function renduBadgeResultat(r: string) {
    return (
      <span className={`badge ${classeBadgeResultat(r)}`}>
        {libelleResultatAudit(r)}
      </span>
    );
  }

  if (!estAuditCentral && !etablissementActif) {
    return (
      <div>
        <PageHeader titre="Journaux d'audit" icone={<ShieldCheck />} />
        <EtatVide message="Aucun établissement sélectionné." />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        titre="Journaux d'audit"
        description={
          estAuditCentral
            ? "Tous les événements de la plateforme"
            : `Événements de l'établissement « ${etablissementActif?.nom} »`
        }
        icone={<ShieldCheck />}
      />

      <BanniereErreur message={erreur} />

      {/* Filtres */}
      <form
        onSubmit={filtrer}
        className="carte formulaire-filtres"
        aria-label="Filtres de recherche d'audit"
      >
        <div className="champ-groupe">
          <label htmlFor="filtre-action">Action</label>
          <input
            id="filtre-action"
            className="champ-controle"
            placeholder="Rechercher par action"
            value={action}
            onChange={(e) => setAction(e.target.value)}
            autoComplete="off"
          />
        </div>

        <div className="champ-groupe">
          <label htmlFor="filtre-ressource">Ressource</label>
          <input
            id="filtre-ressource"
            className="champ-controle"
            placeholder="Nom de la ressource"
            value={ressource}
            onChange={(e) => setRessource(e.target.value)}
            autoComplete="off"
          />
        </div>

        <div className="champ-groupe">
          <label htmlFor="filtre-resultat">Résultat</label>
          <select
            id="filtre-resultat"
            className="champ-controle"
            value={resultat}
            onChange={(e) => setResultat(e.target.value)}
          >
            <option value="">Tous les résultats</option>
            <option value="SUCCES">Succès</option>
            <option value="REFUS">Refusé</option>
            <option value="ERREUR">Erreur</option>
          </select>
        </div>

        <div className="formulaire-filtres-actions">
          <button
            type="submit"
            className="bouton bouton-primaire bouton-icone"
            aria-label="Filtrer"
            data-tooltip="Filtrer"
            data-icone-appliquee="true"
            disabled={chargement}
          >
            <Search size={16} aria-hidden="true" />
            <span className="sr-only">Filtrer</span>
          </button>

          <button
            type="button"
            className="bouton bouton-contour bouton-icone"
            onClick={reinitialiser}
            aria-label="Réinitialiser les filtres"
            data-tooltip="Réinitialiser"
            data-icone-appliquee="true"
            disabled={!aFiltre || chargement}
          >
            <RotateCcw size={16} aria-hidden="true" />
            <span className="sr-only">Réinitialiser</span>
          </button>
        </div>
      </form>

      {/* Liste */}
      {chargement ? (
        <EtatChargement message="Chargement des événements…" />
      ) : evenements.length === 0 ? (
        <EtatVide
          message={
            aFiltre
              ? "Aucun événement ne correspond à vos critères."
              : "Aucun événement d'audit pour le moment."
          }
        />
      ) : (
        <>
          {/* Desktop */}
          <div className="carte tableau-conteneur vue-tableau">
            <table className="tableau-pro">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Auteur</th>
                  <th>Action</th>
                  <th>Ressource</th>
                  <th>Résultat</th>
                  <th>Corrélation</th>
                </tr>
              </thead>
              <tbody>
                {evenements.map((ev) => (
                  <tr key={ev.id}>
                    <td>{formaterDateHeure(ev.cree_le)}</td>
                    <td>{ev.auteur_email || "Système"}</td>
                    <td>
                      <strong>{libelleActionAudit(ev.action)}</strong>
                    </td>
                    <td>{ev.ressource}</td>
                    <td>{renduBadgeResultat(ev.resultat)}</td>
                    <td>
                      <code>{ev.id_correlation?.slice(0, 10) || "—"}</code>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile */}
          <div className="vue-cartes vue-cartes-audit">
            {evenements.map((ev) => (
              <article key={ev.id} className="carte-item-pro">
                <div className="carte-item-haut">
                  <div className="cellule-utilisateur">
                    <div className="avatar-initiales" aria-hidden="true">
                      {ev.action.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <strong>{libelleActionAudit(ev.action)}</strong>
                      <span className="sous-texte">
                        {formaterDateHeure(ev.cree_le)} ·{" "}
                        {ev.auteur_email || "Système"}
                      </span>
                    </div>
                  </div>
                  {renduBadgeResultat(ev.resultat)}
                </div>

                <div className="carte-item-infos">
                  <div className="info-item">
                    <span className="info-item-label">Ressource</span>
                    <span className="info-item-valeur">{ev.ressource}</span>
                  </div>
                  <div className="info-item">
                    <span className="info-item-label">Corrélation</span>
                    <span className="info-item-valeur">
                      <code>{ev.id_correlation?.slice(0, 10) || "—"}</code>
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}