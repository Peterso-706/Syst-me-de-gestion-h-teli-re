import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequete, formaterHTG } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import {
  BanniereErreur,
  EtatChargement,
  EtatVide,
} from "../../components/Etats";
import { libelleStatut } from "../../utils/libelles";

interface TableauBord {
  id_etablissement: string;
  nom_etablissement: string;
  date_debut: string;
  date_fin: string;
  devise: string;
  total_chambres: number;
  chambres_occupees: number;
  chambres_hors_service: number;
  taux_occupation_pourcent: string;
  reservations_periode: number;
  reservations_confirmees: number;
  reservations_annulees: number;
  sejours_actifs: number;
  total_facture_htg: string;
  total_encaisse_htg: string;
  total_rembourse_htg: string;
  total_depenses_htg: string;
  alertes_stock: number;
}

interface ReservationRecente {
  id: string;
  reference: string;
  statut: string;
  date_arrivee: string;
  date_depart: string;
  montant_total_htg: string;
  canal: string;
}

interface PaiementRecent {
  id: string;
  reference: string;
  moyen: string;
  statut: string;
  montant_htg: string;
  date_paiement: string;
}

type PeriodeChoix = "mois" | "7j" | "30j" | "annee";

function calculerDates(periode: PeriodeChoix): { debut: string; fin: string } {
  const fin = new Date();
  const debut = new Date();
  if (periode === "7j") {
    debut.setDate(fin.getDate() - 7);
  } else if (periode === "30j") {
    debut.setDate(fin.getDate() - 30);
  } else if (periode === "annee") {
    debut.setMonth(0, 1);
  } else {
    debut.setDate(1);
  }
  return {
    debut: debut.toISOString().slice(0, 10),
    fin: fin.toISOString().slice(0, 10),
  };
}

function formaterDate(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function num(v: string | number): number {
  const n = typeof v === "string" ? parseFloat(v) : v;
  return Number.isNaN(n) ? 0 : n;
}

export function ListePage() {
  const { etablissementActif, estCentral, aPermission } = utiliserAuth();
  const [periode, setPeriode] = useState<PeriodeChoix>("mois");
  const [tb, setTb] = useState<TableauBord | null>(null);
  const [reservations, setReservations] = useState<ReservationRecente[]>([]);
  const [arrivees, setArrivees] = useState<ReservationRecente[]>([]);
  const [paiements, setPaiements] = useState<PaiementRecent[]>([]);
  const [erreur, setErreur] = useState<string | null>(null);
  const [chargement, setChargement] = useState(false);

  const charger = useCallback(async () => {
    if (!etablissementActif) return;
    setChargement(true);
    setErreur(null);
    const { debut, fin } = calculerDates(periode);
    try {
      const [dataTb, resPage, arrList, payList] = await Promise.all([
        apiRequete<TableauBord>(
          `/admin/rapports/etablissements/${etablissementActif.id}/tableau-bord?date_debut=${debut}&date_fin=${fin}`
        ),
        aPermission("reservation.lire")
          ? apiRequete<{ elements: ReservationRecente[] }>(
              `/admin/etablissements/${etablissementActif.id}/reservations?taille=5`
            ).catch(() => ({ elements: [] }))
          : Promise.resolve({ elements: [] }),
        aPermission("reception.lire")
          ? apiRequete<ReservationRecente[]>(
              `/admin/etablissements/${etablissementActif.id}/reception/arrivees-attendues`
            ).catch(() => [])
          : Promise.resolve([]),
        aPermission("paiement.lire")
          ? apiRequete<PaiementRecent[]>(
              `/admin/etablissements/${etablissementActif.id}/paiements`
            ).catch(() => [])
          : Promise.resolve([]),
      ]);
      setTb(dataTb);
      setReservations(resPage.elements || []);
      setArrivees(arrList || []);
      setPaiements((payList || []).slice(0, 5));
    } catch (e) {
      setErreur((e as Error).message);
      setTb(null);
    } finally {
      setChargement(false);
    }
  }, [etablissementActif, periode, aPermission]);

  useEffect(() => {
    charger();
  }, [charger]);

  if (!etablissementActif) {
    return (
      <div>
        <PageHeader
          titre="Tableau de bord"
          description="Vue opérationnelle de votre établissement"
        />
        <EtatVide message="Configurez l'établissement pour afficher ses indicateurs." />
      </div>
    );
  }

  const facture = tb ? num(tb.total_facture_htg) : 0;
  const encaisse = tb ? num(tb.total_encaisse_htg) : 0;
  const depenses = tb ? num(tb.total_depenses_htg) : 0;
  const rembourse = tb ? num(tb.total_rembourse_htg) : 0;

  const tauxRecouvrement = facture > 0 ? Math.min(100, Math.round((encaisse / facture) * 100)) : 0;
  const occPct = tb ? Math.min(100, Math.round(num(tb.taux_occupation_pourcent))) : 0;
  const hsPct = tb && tb.total_chambres > 0 ? Math.round((tb.chambres_hors_service / tb.total_chambres) * 100) : 0;
  const librePct = Math.max(0, 100 - occPct - hsPct);

  const confPct =
    tb && tb.reservations_periode > 0
      ? Math.round((tb.reservations_confirmees / tb.reservations_periode) * 100)
      : 0;
  const annPct =
    tb && tb.reservations_periode > 0
      ? Math.round((tb.reservations_annulees / tb.reservations_periode) * 100)
      : 0;

  const totalFlux = Math.max(1, encaisse + depenses + rembourse);
  const encAngle = (encaisse / totalFlux) * 100;
  const depAngle = (depenses / totalFlux) * 100;

  const maxFin = Math.max(1, facture, encaisse, depenses, rembourse);
  const barres = [
    { label: "Facturé", h1: Math.max(12, Math.round((facture / maxFin) * 100)), h2: Math.max(12, Math.round((encaisse / maxFin) * 100)) },
    { label: "Encaissé", h1: Math.max(12, Math.round((encaisse / maxFin) * 100)), h2: Math.max(10, Math.round((Math.max(0, encaisse - rembourse) / maxFin) * 100)) },
    { label: "Dépenses", h1: Math.max(12, Math.round((depenses / maxFin) * 100)), h2: 18 },
    { label: "Occup.", h1: Math.max(12, occPct), h2: Math.max(12, librePct) },
    { label: "Confirm.", h1: Math.max(12, confPct), h2: Math.max(10, annPct) },
    { label: "Séjours", h1: tb ? Math.min(100, Math.max(14, tb.sejours_actifs * 12)) : 14, h2: tb ? Math.min(100, Math.max(12, tb.reservations_periode * 8)) : 12 },
  ];

  return (
    <div>
      <PageHeader
        titre="Tableau de bord analytique"
        description={
          estCentral
            ? "Vue opérationnelle consolidée de l'établissement."
            : `Période du ${tb ? formaterDate(tb.date_debut) : "—"} au ${tb ? formaterDate(tb.date_fin) : "—"}`
        }
        action={
          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap" }}>
            <div className="periode-pills" role="group" aria-label="Période">
              {(
                [
                  ["7j", "7 jours"],
                  ["mois", "Ce mois"],
                  ["30j", "30 jours"],
                  ["annee", "Année"],
                ] as Array<[PeriodeChoix, string]>
              ).map(([cle, libelle]) => (
                <button
                  key={cle}
                  type="button"
                  className={`periode-pill ${periode === cle ? "actif" : ""}`}
                  onClick={() => setPeriode(cle)}
                >
                  {libelle}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="barre-haut-pill-icone"
              onClick={charger}
              disabled={chargement}
              aria-label="Actualiser les indicateurs"
              title="Actualiser"
            >
              <i className={`bi bi-arrow-clockwise ${chargement ? "icone-tournante" : ""}`} aria-hidden="true" />
            </button>
          </div>
        }
      />

      <BanniereErreur message={erreur} />

      {chargement && !tb ? (
        <EtatChargement message="Chargement des indicateurs…" />
      ) : tb ? (
        <>
          {/* ==================== TOP BENTO ROW ==================== */}
          <div className="dashboard-bento">
            <div className="dashboard-kpi-2x2">
              <div className="kpi-bento-carte hero-emeraude">
                <div className="kpi-bento-haut">
                  <span className="kpi-bento-icone">
                    <i className="bi bi-wallet2" aria-hidden="true" />
                  </span>
                  <span className="delta-pill positif">
                    <i className="bi bi-arrow-up-right" aria-hidden="true" /> {tauxRecouvrement}%
                  </span>
                </div>
                <div>
                  <div className="kpi-bento-label">Total encaissé</div>
                  <div className="kpi-bento-valeur">{formaterHTG(tb.total_encaisse_htg)}</div>
                  <div className="kpi-bento-sous">Sur {formaterHTG(tb.total_facture_htg)} facturés</div>
                </div>
              </div>

              <div className="kpi-bento-carte">
                <div className="kpi-bento-haut">
                  <span className="kpi-bento-icone">
                    <i className="bi bi-door-open" aria-hidden="true" />
                  </span>
                  <span className="delta-pill positif">
                    {tb.chambres_occupees}/{tb.total_chambres} ch.
                  </span>
                </div>
                <div>
                  <div className="kpi-bento-label">Taux d'occupation</div>
                  <div className="kpi-bento-valeur">{tb.taux_occupation_pourcent} %</div>
                  <div className="kpi-bento-sous">Hors service : {tb.chambres_hors_service}</div>
                </div>
              </div>

              <div className="kpi-bento-carte">
                <div className="kpi-bento-haut">
                  <span className="kpi-bento-icone">
                    <i className="bi bi-person-check" aria-hidden="true" />
                  </span>
                  <span className="delta-pill neutre">
                    {tb.reservations_confirmees} conf.
                  </span>
                </div>
                <div>
                  <div className="kpi-bento-label">Séjours actifs</div>
                  <div className="kpi-bento-valeur">{tb.sejours_actifs}</div>
                  <div className="kpi-bento-sous">{arrivees.length} arrivée(s) attendue(s)</div>
                </div>
              </div>

              <div className="kpi-bento-carte">
                <div className="kpi-bento-haut">
                  <span className="kpi-bento-icone">
                    <i className="bi bi-graph-down-arrow" aria-hidden="true" />
                  </span>
                  <span className={`delta-pill ${tb.alertes_stock > 0 ? "negatif" : "positif"}`}>
                    {tb.alertes_stock > 0 ? `${tb.alertes_stock} alerte(s)` : "Stock OK"}
                  </span>
                </div>
                <div>
                  <div className="kpi-bento-label">Dépenses période</div>
                  <div className="kpi-bento-valeur">{formaterHTG(tb.total_depenses_htg)}</div>
                  <div className="kpi-bento-sous">Remboursé : {formaterHTG(tb.total_rembourse_htg)}</div>
                </div>
              </div>
            </div>

            {/* Right Tall Sage Statistics Donut Card */}
            <aside className="stat-panel-sage">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: "1.12rem", fontWeight: 700 }}>Statistiques Financières</h2>
                  <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                    Flux en {tb.devise}
                  </div>
                </div>
                <i className="bi bi-pie-chart-fill" style={{ fontSize: "1.2rem", color: "var(--primary)" }} aria-hidden="true" />
              </div>

              <div className="donut-wrap">
                <svg width="174" height="174" viewBox="0 0 36 36" aria-label="Répartition financière">
                  <circle cx="18" cy="18" r="15.915" fill="transparent" stroke="#083d23" strokeWidth="4.5" />
                  <circle
                    cx="18"
                    cy="18"
                    r="15.915"
                    fill="transparent"
                    stroke="#14a45b"
                    strokeWidth="4.5"
                    strokeDasharray={`${encAngle} ${100 - encAngle}`}
                    strokeDashoffset="25"
                    strokeLinecap="round"
                  />
                  <circle
                    cx="18"
                    cy="18"
                    r="15.915"
                    fill="transparent"
                    stroke="#75d4a0"
                    strokeWidth="4.5"
                    strokeDasharray={`${depAngle} ${100 - depAngle}`}
                    strokeDashoffset={`${25 - encAngle}`}
                  />
                </svg>
                <div className="donut-centre">
                  <div style={{ fontSize: "1.2rem", fontWeight: 800, color: "var(--primary)" }}>{tauxRecouvrement}%</div>
                  <div style={{ fontSize: "0.7rem", color: "var(--text-muted)", fontWeight: 600 }}>Recouvré</div>
                </div>
              </div>

              <div style={{ display: "grid", gap: "0.55rem", fontSize: "0.86rem" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span>Total facturé</span>
                  <span style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                    <strong>{formaterHTG(tb.total_facture_htg)}</strong>
                    <span className="delta-pill positif">{tauxRecouvrement}%</span>
                  </span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span>Total encaissé</span>
                  <span style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                    <strong>{formaterHTG(tb.total_encaisse_htg)}</strong>
                    <span className="delta-pill positif">Actif</span>
                  </span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span>Remboursements</span>
                  <span style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                    <strong>{formaterHTG(tb.total_rembourse_htg)}</strong>
                    <span className={`delta-pill ${rembourse > 0 ? "negatif" : "neutre"}`}>
                      {rembourse > 0 ? "Sortie" : "0"}
                    </span>
                  </span>
                </div>
              </div>
            </aside>
          </div>

          {/* ==================== MIDDLE ANALYTICS ROW ==================== */}
          <div className="dashboard-bento">
            <section className="carte-analytique">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: "1.12rem", fontWeight: 700 }}>Activité de l'établissement</h2>
                  <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                    Comparaison des indicateurs clés sur la période
                  </div>
                </div>
                <div style={{ display: "flex", gap: "0.85rem", fontSize: "0.78rem", fontWeight: 600 }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                    <span style={{ width: 9, height: 9, borderRadius: "50%", background: "#14a45b" }} />
                    Principal
                  </span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                    <span style={{ width: 9, height: 9, borderRadius: "50%", background: "#083d23" }} />
                    Comparatif
                  </span>
                </div>
              </div>

              <div className="bar-chart-grille">
                {barres.map((b) => (
                  <div key={b.label} className="bar-chart-col">
                    <div className="bar-paire">
                      <div className="bar-pilule clair" style={{ height: `${b.h1}%` }} title={`${b.label}: ${b.h1}%`} />
                      <div className="bar-pilule fonce" style={{ height: `${b.h2}%` }} title={`${b.label} comp.: ${b.h2}%`} />
                    </div>
                    <span style={{ fontSize: "0.74rem", color: "var(--text-muted)", fontWeight: 600 }}>
                      {b.label}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section className="carte-analytique">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: "1.12rem", fontWeight: 700 }}>Répartition &amp; Chambres</h2>
                  <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                    État du parc ({tb.total_chambres} chambres)
                  </div>
                </div>
                <i className="bi bi-building-gear" style={{ fontSize: "1.2rem", color: "var(--primary)" }} aria-hidden="true" />
              </div>

              <div className="croissance-bulles">
                <div
                  className="bulle-emeraude"
                  style={{
                    width: 92,
                    height: 92,
                    background: "#083d23",
                    fontSize: "1.1rem",
                    zIndex: 2,
                    marginRight: -16,
                  }}
                >
                  {occPct}%
                </div>
                <div
                  className="bulle-emeraude"
                  style={{
                    width: 72,
                    height: 72,
                    background: "#14a45b",
                    fontSize: "0.92rem",
                    marginTop: 26,
                    zIndex: 3,
                  }}
                >
                  {librePct}%
                </div>
                <div
                  className="bulle-emeraude"
                  style={{
                    width: 50,
                    height: 50,
                    background: "#2d8a5b",
                    fontSize: "0.75rem",
                    marginTop: -46,
                    marginLeft: -18,
                  }}
                >
                  {hsPct}%
                </div>
              </div>

              <div style={{ display: "grid", gap: "0.65rem", fontSize: "0.84rem" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
                  <span style={{ width: 95 }}>Occupées</span>
                  <div className="barre-progres-piste">
                    <div className="barre-progres-remplissage" style={{ width: `${occPct}%` }} />
                  </div>
                  <strong>{occPct}%</strong>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
                  <span style={{ width: 95 }}>Confirmées</span>
                  <div className="barre-progres-piste">
                    <div className="barre-progres-remplissage" style={{ width: `${confPct}%` }} />
                  </div>
                  <strong>{confPct}%</strong>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
                  <span style={{ width: 95 }}>Annulées</span>
                  <div className="barre-progres-piste">
                    <div
                      className="barre-progres-remplissage"
                      style={{ width: `${annPct}%`, background: "#b42318" }}
                    />
                  </div>
                  <strong>{annPct}%</strong>
                </div>
              </div>
            </section>
          </div>

          {/* ==================== BOTTOM LIVE DATA ROW ==================== */}
          <div className="dashboard-bento">
            <section className="carte-analytique">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
                <h2 style={{ margin: 0, fontSize: "1.08rem", fontWeight: 700 }}>
                  <i className="bi bi-calendar2-week" style={{ marginRight: 8, color: "var(--primary)" }} aria-hidden="true" />
                  Dernières réservations
                </h2>
                <Link to="/reservations" style={{ fontSize: "0.82rem", fontWeight: 600, color: "var(--primary)" }}>
                  Voir tout <i className="bi bi-arrow-right" aria-hidden="true" />
                </Link>
              </div>
              {reservations.length === 0 ? (
                <p style={{ margin: 0, color: "var(--text-muted)", fontSize: "0.88rem" }}>
                  Aucune réservation récente.
                </p>
              ) : (
                reservations.map((r) => (
                  <div key={r.id} className="flux-item">
                    <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", minWidth: 0 }}>
                      <span className="flux-icone">
                        <i className="bi bi-bookmark-check" aria-hidden="true" />
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700, fontSize: "0.9rem" }}>{r.reference}</div>
                        <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                          {formaterDate(r.date_arrivee)} → {formaterDate(r.date_depart)} · {r.canal}
                        </div>
                      </div>
                    </div>
                    <div style={{ textAlign: "right", flexShrink: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: "0.9rem", color: "var(--primary)" }}>
                        {formaterHTG(r.montant_total_htg)}
                      </div>
                      <span className="delta-pill neutre" style={{ fontSize: "0.7rem" }}>
                        {libelleStatut(r.statut)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </section>

            <section className="carte-analytique">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
                <h2 style={{ margin: 0, fontSize: "1.08rem", fontWeight: 700 }}>
                  <i className="bi bi-cash-coin" style={{ marginRight: 8, color: "var(--primary)" }} aria-hidden="true" />
                  Derniers paiements
                </h2>
                <Link to="/finances" style={{ fontSize: "0.82rem", fontWeight: 600, color: "var(--primary)" }}>
                  Finances <i className="bi bi-arrow-right" aria-hidden="true" />
                </Link>
              </div>
              {paiements.length === 0 ? (
                <p style={{ margin: 0, color: "var(--text-muted)", fontSize: "0.88rem" }}>
                  Aucun paiement récent.
                </p>
              ) : (
                paiements.map((p) => (
                  <div key={p.id} className="flux-item">
                    <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", minWidth: 0 }}>
                      <span className="flux-icone">
                        <i className="bi bi-credit-card-2-front" aria-hidden="true" />
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700, fontSize: "0.9rem" }}>{p.reference}</div>
                        <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                          {p.moyen} · {formaterDate(p.date_paiement)}
                        </div>
                      </div>
                    </div>
                    <div style={{ textAlign: "right", flexShrink: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: "0.9rem", color: "#067647" }}>
                        + {formaterHTG(p.montant_htg)}
                      </div>
                      <span className="delta-pill positif" style={{ fontSize: "0.7rem" }}>
                        {p.statut}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </section>
          </div>
        </>
      ) : (
        <EtatVide message="Aucune donnée disponible pour la période." />
      )}
    </div>
  );
}
