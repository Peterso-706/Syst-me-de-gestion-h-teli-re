import { FormEvent, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { History, Search } from "lucide-react";
import { apiPublic, formaterHTG, SuiviReservation } from "../../api/client";
import { libelleStatut } from "../../utils/libelles";

const CLE_HISTO = "sgh_suivi_recents";

export function ListePage() {
  const [searchParams] = useSearchParams();
  const [reference, setReference] = useState(searchParams.get("reference") || "");
  const [email, setEmail] = useState(searchParams.get("email") || "");
  const [resultat, setResultat] = useState<SuiviReservation | null>(null);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [recents, setRecents] = useState<Array<{ ref: string; email: string }>>(() => {
    try {
      return JSON.parse(localStorage.getItem(CLE_HISTO) || "[]");
    } catch {
      return [];
    }
  });

  async function charger(refVal: string, emailVal: string) {
    if (!refVal || !emailVal) return;
    setErreur(null);
    setChargement(true);
    try {
      const res = await apiPublic.suivreReservation(refVal.trim(), emailVal.trim());
      setResultat(res);
      const entree = { ref: refVal.trim(), email: emailVal.trim() };
      const maj = [entree, ...recents.filter((r) => r.ref !== entree.ref)].slice(0, 4);
      setRecents(maj);
      try {
        localStorage.setItem(CLE_HISTO, JSON.stringify(maj));
      } catch {
        // Ignore storage quota errors
      }
    } catch (err) {
      setErreur((err as Error).message);
      setResultat(null);
    } finally {
      setChargement(false);
    }
  }

  useEffect(() => {
    const r = searchParams.get("reference");
    const e = searchParams.get("email");
    if (r && e) {
      charger(r, e);
    }
  }, [searchParams]);

  function soumettre(e: FormEvent) {
    e.preventDefault();
    charger(reference, email);
  }

  return (
    <div className="conteneur" style={{ padding: "2rem 1.25rem", maxWidth: "700px" }}>
      <div className="carte">
        <h1 style={{ marginTop: 0 }}>Suivre ma réservation</h1>
        <p style={{ color: "var(--text-muted)" }}>
          Saisissez votre référence de réservation et l'adresse courriel utilisée lors de la demande.
        </p>

        <form onSubmit={soumettre}>
          <div className="champ-groupe">
            <label htmlFor="ref">Référence <span className="champ-requis">*</span></label>
            <input id="ref" className="champ-controle" placeholder="Ex. RES-HOTELA-..." value={reference} onChange={(e) => setReference(e.target.value)} required />
          </div>
          <div className="champ-groupe">
            <label htmlFor="email-suivi">Adresse courriel <span className="champ-requis">*</span></label>
            <input id="email-suivi" type="email" className="champ-controle" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <button type="submit" className="bouton bouton-primaire" disabled={chargement}>
            <Search size={17} />
            {chargement ? "Recherche..." : "Consulter le statut"}
          </button>
        </form>

        {recents.length > 0 && (
          <div style={{ marginTop: "1.1rem", display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
            <span style={{ fontSize: "0.82rem", color: "var(--text-muted)", display: "inline-flex", alignItems: "center", gap: "0.3rem" }}>
              <History size={14} /> Récents :
            </span>
            {recents.map((r) => (
              <button
                key={r.ref}
                type="button"
                className="menu-carte-pill"
                onClick={() => {
                  setReference(r.ref);
                  setEmail(r.email);
                  charger(r.ref, r.email);
                }}
              >
                {r.ref}
              </button>
            ))}
          </div>
        )}

        {erreur && <div className="alerte alerte-erreur" style={{ marginTop: "1rem" }} role="alert">{erreur}</div>}

        {resultat && (
          <div style={{ marginTop: "1.5rem", padding: "1.25rem", background: "var(--surface-alt)", borderRadius: "12px", border: "1px solid var(--border)" }}>
            <div className="suivi-reservation-entete">
              <strong style={{ fontSize: "1.1rem" }}>{resultat.reference}</strong>
              <span className="badge">{libelleStatut(resultat.statut)}</span>
            </div>
            <div className="suivi-etapes" aria-label="Progression du séjour">
              {(["EN_ATTENTE", "CONFIRMEE", "EN_COURS", "TERMINEE"] as const).map((etape) => (
                <div
                  key={etape}
                  className={`suivi-etape ${resultat.statut === etape ? "actif" : ""}`}
                >
                  {libelleStatut(etape)}
                </div>
              ))}
            </div>
            <p style={{ margin: "0.75rem 0" }}>{resultat.message_statut}</p>
            <p style={{ margin: "0.25rem 0" }}><strong>Établissement :</strong> {resultat.etablissement_nom}</p>
            <p style={{ margin: "0.25rem 0" }}><strong>Dates :</strong> Du {resultat.date_arrivee} au {resultat.date_depart}</p>
            <p style={{ margin: "0.25rem 0" }}><strong>Montant :</strong> {formaterHTG(resultat.montant_total_htg)}</p>
          </div>
        )}
      </div>
    </div>
  );
}
