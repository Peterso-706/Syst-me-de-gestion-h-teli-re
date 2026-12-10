import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import {
  Check,
  Download,
  Eye,
  Lock,
  LockOpen,
  Plus,
  Receipt,
  RotateCcw,
  Wallet,
} from "lucide-react";
import { apiRequete, formaterHTG } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { libelleMoyenPaiement } from "../../utils/libelles";
import { PageHeader } from "../../components/PageHeader";
import {
  BadgeStatut,
  BanniereErreur,
  BanniereSucces,
  EtatChargement,
  EtatVide,
} from "../../components/Etats";
import { telechargerPieceJustificative } from "../../services/finances";
import {
  Caisse,
  ClotureCaisse,
  Depense,
  Facture,
  formaterDate,
  formaterDateHeure,
  formaterTaux,
  Paiement,
  Taxe,
} from "./_types";

type OngletFinances =
  | "factures"
  | "paiements"
  | "caisses"
  | "depenses"
  | "fiscalite";

export function ListePage() {
  const { etablissementActif, aPermission } = utiliserAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();

  const peutFactureLire = aPermission("facture.lire");
  const peutFactureEmettre = aPermission("facture.emettre");
  const peutPaiementLire = aPermission("paiement.lire");
  const peutPaiementEncaisser = aPermission("paiement.encaisser");
  const peutPaiementRembourser = aPermission("paiement.rembourser");
  const peutCaisseLire = aPermission("caisse.lire");
  const peutCaisseGerer = aPermission("caisse.gerer");
  const peutCaisseCloturer = aPermission("caisse.cloturer");
  const peutCaisseValider = aPermission("caisse.valider_cloture");
  const peutDepenseLire = aPermission("depense.lire");
  const peutDepenseGerer = aPermission("depense.gerer");
  const peutFiscaliteGerer = aPermission("fiscalite.gerer");

  const ongletParam = searchParams.get("onglet") as OngletFinances | null;
  const ongletDefaut: OngletFinances = peutFactureLire
    ? "factures"
    : peutPaiementLire
      ? "paiements"
      : peutCaisseLire
        ? "caisses"
        : peutDepenseLire
          ? "depenses"
          : "fiscalite";
  const onglet: OngletFinances = ongletParam || ongletDefaut;

  const [factures, setFactures] = useState<Facture[]>([]);
  const [paiements, setPaiements] = useState<Paiement[]>([]);
  const [caisses, setCaisses] = useState<Caisse[]>([]);
  const [clotures, setClotures] = useState<ClotureCaisse[]>([]);
  const [depenses, setDepenses] = useState<Depense[]>([]);
  const [taxes, setTaxes] = useState<Taxe[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);
  const [succes, setSucces] = useState<string | null>(null);

  const messageNavigation =
    typeof (location.state as { message?: unknown } | null)?.message === "string"
      ? (location.state as { message: string }).message
      : null;

  const charger = useCallback(async () => {
    if (!etablissementActif) return;
    const id = etablissementActif.id;
    setChargement(true);
    setErreur(null);
    try {
      const [facs, pays, cs, clots, deps, txs] = await Promise.all([
        peutFactureLire
          ? apiRequete<Facture[]>(`/admin/etablissements/${id}/factures`)
          : Promise.resolve([]),
        peutPaiementLire
          ? apiRequete<Paiement[]>(`/admin/etablissements/${id}/paiements`)
          : Promise.resolve([]),
        peutCaisseLire
          ? apiRequete<Caisse[]>(
              `/admin/etablissements/${id}/finances/caisses`
            )
          : Promise.resolve([]),
        peutCaisseLire
          ? apiRequete<ClotureCaisse[]>(
              `/admin/etablissements/${id}/finances/clotures`
            )
          : Promise.resolve([]),
        peutDepenseLire
          ? apiRequete<Depense[]>(
              `/admin/etablissements/${id}/finances/depenses`
            )
          : Promise.resolve([]),
        peutFactureLire
          ? apiRequete<Taxe[]>(`/admin/etablissements/${id}/factures/taxes`)
          : Promise.resolve([]),
      ]);
      setFactures(facs);
      setPaiements(pays);
      setCaisses(cs);
      setClotures(clots);
      setDepenses(deps);
      setTaxes(txs);
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setChargement(false);
    }
  }, [
    etablissementActif,
    peutFactureLire,
    peutPaiementLire,
    peutCaisseLire,
    peutDepenseLire,
  ]);

  useEffect(() => {
    charger();
  }, [charger]);

  function changerOnglet(nouvelOnglet: OngletFinances) {
    setSearchParams({ onglet: nouvelOnglet });
  }

  async function basculerTaxe(t: Taxe) {
    if (!etablissementActif) return;
    setErreur(null);
    setSucces(null);
    try {
      await apiRequete(
        `/admin/etablissements/${etablissementActif.id}/factures/taxes/${t.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ actif: !t.actif }),
        }
      );
      setSucces(`Taxe « ${t.nom} » mise à jour.`);
      await charger();
    } catch (e) {
      setErreur((e as Error).message);
    }
  }

  async function ouvrirPiece(idPiece: string) {
    if (!etablissementActif) return;
    setErreur(null);
    try {
      await telechargerPieceJustificative(etablissementActif.id, idPiece);
    } catch (e) {
      setErreur((e as Error).message);
    }
  }

  if (!etablissementActif) {
    return (
      <div>
        <PageHeader titre="Finances" icone={<Wallet />} />
        <EtatVide message="Aucun établissement sélectionné." />
      </div>
    );
  }

  const actionPrincipale = (() => {
    if (onglet === "factures" && peutFactureEmettre) {
      return (
        <Link to="/finances/factures/creer" className="bouton bouton-primaire">
          <Plus size={16} aria-hidden="true" />
          Nouvelle facture
        </Link>
      );
    }
    if (onglet === "paiements" && peutPaiementEncaisser) {
      return (
        <Link to="/finances/paiements/creer" className="bouton bouton-primaire">
          <Plus size={16} aria-hidden="true" />
          Encaisser un paiement
        </Link>
      );
    }
    if (onglet === "caisses" && peutCaisseGerer) {
      return (
        <Link to="/finances/caisses/creer" className="bouton bouton-primaire">
          <Plus size={16} aria-hidden="true" />
          Nouvelle caisse
        </Link>
      );
    }
    if (onglet === "depenses" && peutDepenseGerer) {
      return (
        <Link to="/finances/depenses/creer" className="bouton bouton-primaire">
          <Plus size={16} aria-hidden="true" />
          Enregistrer une dépense
        </Link>
      );
    }
    if (onglet === "fiscalite" && peutFiscaliteGerer) {
      return (
        <Link to="/finances/fiscalite/creer" className="bouton bouton-primaire">
          <Plus size={16} aria-hidden="true" />
          Nouvelle taxe
        </Link>
      );
    }
    return undefined;
  })();

  const ongletsVisibles: { id: OngletFinances; label: string }[] = [];
  if (peutFactureLire)
    ongletsVisibles.push({
      id: "factures",
      label: `Factures (${factures.length})`,
    });
  if (peutPaiementLire)
    ongletsVisibles.push({
      id: "paiements",
      label: `Paiements (${paiements.length})`,
    });
  if (peutCaisseLire)
    ongletsVisibles.push({
      id: "caisses",
      label: `Caisses & Clôtures (${caisses.length})`,
    });
  if (peutDepenseLire)
    ongletsVisibles.push({
      id: "depenses",
      label: `Dépenses (${depenses.length})`,
    });
  if (peutFactureLire || peutFiscaliteGerer)
    ongletsVisibles.push({
      id: "fiscalite",
      label: `Fiscalité (${taxes.length})`,
    });

  /* ------------------------------------------------------------------
     Actions réutilisables
     ------------------------------------------------------------------ */
  function actionsFacture(f: Facture) {
    return (
      <div className="actions-ligne">
        <Link
          to={`/finances/factures/${f.id}`}
          className="bouton bouton-contour bouton-icone"
          aria-label={`Détails facture ${f.numero}`}
          data-tooltip="Voir"
          data-icone-appliquee="true"
        >
          <Eye size={16} aria-hidden="true" />
          <span className="sr-only">Voir</span>
        </Link>
        {peutFactureEmettre && (
          <Link
            to={`/finances/factures/${f.id}/avoir`}
            className="bouton bouton-contour bouton-icone"
            aria-label={`Émettre une note de crédit pour ${f.numero}`}
            data-tooltip="Note de crédit"
            data-icone-appliquee="true"
          >
            <RotateCcw size={16} aria-hidden="true" />
            <span className="sr-only">Note de crédit</span>
          </Link>
        )}
      </div>
    );
  }

  function actionsPaiement(p: Paiement) {
    return (
      <div className="actions-ligne">
        <Link
          to={`/finances/paiements/${p.id}`}
          className="bouton bouton-contour bouton-icone"
          aria-label={`Reçu du paiement ${p.reference}`}
          data-tooltip="Reçu"
          data-icone-appliquee="true"
        >
          <Receipt size={16} aria-hidden="true" />
          <span className="sr-only">Reçu</span>
        </Link>
        {peutPaiementRembourser && p.statut === "CONFIRME" && (
          <Link
            to={`/finances/paiements/${p.id}/rembourser`}
            className="bouton bouton-danger bouton-icone"
            aria-label={`Rembourser ${p.reference}`}
            data-tooltip="Rembourser"
            data-icone-appliquee="true"
          >
            <RotateCcw size={16} aria-hidden="true" />
            <span className="sr-only">Rembourser</span>
          </Link>
        )}
      </div>
    );
  }

  function actionsCaisse(c: Caisse) {
    return (
      <div className="actions-ligne">
        <Link
          to={`/finances/caisses/${c.id}`}
          className="bouton bouton-contour bouton-icone"
          aria-label={`Détails caisse ${c.nom}`}
          data-tooltip="Voir"
          data-icone-appliquee="true"
        >
          <Eye size={16} aria-hidden="true" />
          <span className="sr-only">Voir</span>
        </Link>
        {peutCaisseGerer && c.statut !== "OUVERTE" && (
          <Link
            to={`/finances/caisses/${c.id}/ouvrir`}
            className="bouton bouton-primaire bouton-icone"
            aria-label={`Ouvrir caisse ${c.nom}`}
            data-tooltip="Ouvrir"
            data-icone-appliquee="true"
          >
            <LockOpen size={16} aria-hidden="true" />
            <span className="sr-only">Ouvrir</span>
          </Link>
        )}
        {peutCaisseCloturer && c.statut === "OUVERTE" && (
          <Link
            to={`/finances/caisses/${c.id}/cloturer`}
            className="bouton bouton-danger bouton-icone"
            aria-label={`Clôturer caisse ${c.nom}`}
            data-tooltip="Clôturer"
            data-icone-appliquee="true"
          >
            <Lock size={16} aria-hidden="true" />
            <span className="sr-only">Clôturer</span>
          </Link>
        )}
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        titre="Finances, Caisses & Facturation"
        icone={<Wallet />}
        description={`Gestion financière en HTG — ${etablissementActif.nom}`}
        action={actionPrincipale}
      />

      <BanniereErreur message={erreur} />
      <BanniereSucces message={succes || messageNavigation} />

      <div className="onglets" role="tablist" aria-label="Sections financières">
        {ongletsVisibles.map((o) => (
          <button
            key={o.id}
            type="button"
            role="tab"
            aria-selected={onglet === o.id}
            className={`onglet ${onglet === o.id ? "actif" : ""}`}
            onClick={() => changerOnglet(o.id)}
          >
            {o.label}
          </button>
        ))}
      </div>

      {chargement ? (
        <EtatChargement message="Chargement des données financières…" />
      ) : (
        <div className="espace-vertical">
          {/* ============================================================
              FACTURES
              ============================================================ */}
          {onglet === "factures" &&
            (factures.length === 0 ? (
              <EtatVide
                message="Aucune facture émise."
                action={
                  peutFactureEmettre && (
                    <Link
                      to="/finances/factures/creer"
                      className="bouton bouton-primaire"
                    >
                      <Plus size={16} aria-hidden="true" />
                      Émettre une facture
                    </Link>
                  )
                }
              />
            ) : (
              <>
                {/* Desktop */}
                <div className="carte tableau-conteneur vue-tableau">
                  <table className="tableau-pro">
                    <thead>
                      <tr>
                        <th>Facture</th>
                        <th>Date d'émission</th>
                        <th>Montant total</th>
                        <th>Statut</th>
                        <th className="text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {factures.map((f) => (
                        <tr key={f.id}>
                          <td>
                            <div className="cellule-utilisateur">
                              <div
                                className="avatar-initiales"
                                aria-hidden="true"
                              >
                                {f.numero.slice(0, 2).toUpperCase()}
                              </div>
                              <div>
                                <strong>{f.numero}</strong>
                              </div>
                            </div>
                          </td>
                          <td>{formaterDate(f.date_emission)}</td>
                          <td>{formaterHTG(f.montant_total_htg)}</td>
                          <td>
                            <BadgeStatut statut={f.statut} />
                          </td>
                          <td className="text-right">
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "flex-end",
                              }}
                            >
                              {actionsFacture(f)}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile */}
                <div className="vue-cartes vue-cartes-factures">
                  {factures.map((f) => (
                    <article key={f.id} className="carte-item-pro">
                      <div className="carte-item-haut">
                        <div className="cellule-utilisateur">
                          <div className="avatar-initiales" aria-hidden="true">
                            {f.numero.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <strong>{f.numero}</strong>
                            <span className="sous-texte">
                              {formaterDate(f.date_emission)}
                            </span>
                          </div>
                        </div>
                        <BadgeStatut statut={f.statut} />
                      </div>

                      <div className="carte-item-infos">
                        <div className="info-item">
                          <span className="info-item-label">Montant total</span>
                          <span className="info-item-valeur info-item-total">
                            {formaterHTG(f.montant_total_htg)}
                          </span>
                        </div>
                      </div>

                      <div className="carte-item-bas">{actionsFacture(f)}</div>
                    </article>
                  ))}
                </div>
              </>
            ))}

          {/* ============================================================
              PAIEMENTS
              ============================================================ */}
          {onglet === "paiements" &&
            (paiements.length === 0 ? (
              <EtatVide
                message="Aucun paiement enregistré."
                action={
                  peutPaiementEncaisser && (
                    <Link
                      to="/finances/paiements/creer"
                      className="bouton bouton-primaire"
                    >
                      <Plus size={16} aria-hidden="true" />
                      Encaisser un paiement
                    </Link>
                  )
                }
              />
            ) : (
              <>
                {/* Desktop */}
                <div className="carte tableau-conteneur vue-tableau">
                  <table className="tableau-pro">
                    <thead>
                      <tr>
                        <th>Référence</th>
                        <th>Moyen</th>
                        <th>Montant</th>
                        <th>Reçu</th>
                        <th>Statut</th>
                        <th className="text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paiements.map((p) => (
                        <tr key={p.id}>
                          <td>
                            <code>{p.reference}</code>
                          </td>
                          <td>{libelleMoyenPaiement(p.moyen)}</td>
                          <td>{formaterHTG(p.montant_htg)}</td>
                          <td>{p.numero_recu || "—"}</td>
                          <td>
                            <BadgeStatut statut={p.statut} />
                          </td>
                          <td className="text-right">
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "flex-end",
                              }}
                            >
                              {actionsPaiement(p)}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile */}
                <div className="vue-cartes vue-cartes-paiements">
                  {paiements.map((p) => (
                    <article key={p.id} className="carte-item-pro">
                      <div className="carte-item-haut">
                        <div className="cellule-utilisateur">
                          <div className="avatar-initiales" aria-hidden="true">
                            <Receipt size={18} aria-hidden="true" />
                          </div>
                          <div>
                            <strong>
                              <code>{p.reference}</code>
                            </strong>
                            <span className="sous-texte">
                              {libelleMoyenPaiement(p.moyen)}
                              {p.numero_recu ? ` · Reçu ${p.numero_recu}` : ""}
                            </span>
                          </div>
                        </div>
                        <BadgeStatut statut={p.statut} />
                      </div>

                      <div className="carte-item-infos">
                        <div className="info-item">
                          <span className="info-item-label">Montant</span>
                          <span className="info-item-valeur info-item-total">
                            {formaterHTG(p.montant_htg)}
                          </span>
                        </div>
                      </div>

                      <div className="carte-item-bas">
                        {actionsPaiement(p)}
                      </div>
                    </article>
                  ))}
                </div>
              </>
            ))}

          {/* ============================================================
              CAISSES
              ============================================================ */}
          {onglet === "caisses" && (
            <>
              {caisses.length === 0 ? (
                <EtatVide
                  message="Aucune caisse configurée."
                  action={
                    peutCaisseGerer && (
                      <Link
                        to="/finances/caisses/creer"
                        className="bouton bouton-primaire"
                      >
                        <Plus size={16} aria-hidden="true" />
                        Créer une caisse
                      </Link>
                    )
                  }
                />
              ) : (
                <section className="carte">
                  <div className="section-entete">
                    <h2 className="section-titre">Caisses</h2>
                  </div>

                  {/* Desktop */}
                  <div className="tableau-conteneur vue-tableau">
                    <table className="tableau-pro">
                      <thead>
                        <tr>
                          <th>Caisse</th>
                          <th>Solde théorique</th>
                          <th>Statut</th>
                          <th className="text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {caisses.map((c) => (
                          <tr key={c.id}>
                            <td>
                              <div className="cellule-utilisateur">
                                <div
                                  className="avatar-initiales"
                                  aria-hidden="true"
                                >
                                  {c.code.slice(0, 2).toUpperCase()}
                                </div>
                                <div>
                                  <strong>{c.nom}</strong>
                                  <span className="sous-texte">
                                    <code>{c.code}</code>
                                  </span>
                                </div>
                              </div>
                            </td>
                            <td>{formaterHTG(c.solde_theorique_htg)}</td>
                            <td>
                              <BadgeStatut statut={c.statut} />
                            </td>
                            <td className="text-right">
                              <div
                                style={{
                                  display: "flex",
                                  justifyContent: "flex-end",
                                }}
                              >
                                {actionsCaisse(c)}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile */}
                  <div className="vue-cartes vue-cartes-caisses">
                    {caisses.map((c) => (
                      <article key={c.id} className="carte-item-pro">
                        <div className="carte-item-haut">
                          <div className="cellule-utilisateur">
                            <div
                              className="avatar-initiales"
                              aria-hidden="true"
                            >
                              {c.code.slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <strong>{c.nom}</strong>
                              <span className="sous-texte">
                                <code>{c.code}</code>
                              </span>
                            </div>
                          </div>
                          <BadgeStatut statut={c.statut} />
                        </div>

                        <div className="carte-item-infos">
                          <div className="info-item">
                            <span className="info-item-label">
                              Solde théorique
                            </span>
                            <span className="info-item-valeur info-item-total">
                              {formaterHTG(c.solde_theorique_htg)}
                            </span>
                          </div>
                        </div>

                        <div className="carte-item-bas">{actionsCaisse(c)}</div>
                      </article>
                    ))}
                  </div>
                </section>
              )}

              {clotures.length > 0 && (
                <section className="carte">
                  <div className="section-entete">
                    <h2 className="section-titre">
                      Clôtures de caisse
                      <span className="section-compteur">
                        {" "}
                        · {clotures.length}
                      </span>
                    </h2>
                  </div>

                  {/* Desktop */}
                  <div className="tableau-conteneur vue-tableau">
                    <table className="tableau-pro">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Solde théorique</th>
                          <th>Montant compté</th>
                          <th>Écart</th>
                          <th>Statut</th>
                          {peutCaisseValider && (
                            <th className="text-right">Action</th>
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {clotures.map((cl) => (
                          <tr key={cl.id}>
                            <td>{formaterDateHeure(cl.soumise_le)}</td>
                            <td>{formaterHTG(cl.solde_theorique_htg)}</td>
                            <td>{formaterHTG(cl.montant_compte_htg)}</td>
                            <td>{formaterHTG(cl.ecart_htg)}</td>
                            <td>
                              <BadgeStatut statut={cl.statut} />
                            </td>
                            {peutCaisseValider && (
                              <td className="text-right">
                                <div
                                  style={{
                                    display: "flex",
                                    justifyContent: "flex-end",
                                  }}
                                >
                                  {cl.statut !== "VALIDEE" && (
                                    <div className="actions-ligne">
                                      <Link
                                        to={`/finances/clotures/${cl.id}/valider`}
                                        className="bouton bouton-primaire bouton-icone"
                                        aria-label="Valider la clôture"
                                        data-tooltip="Valider"
                                        data-icone-appliquee="true"
                                      >
                                        <Check size={16} aria-hidden="true" />
                                        <span className="sr-only">
                                          Valider
                                        </span>
                                      </Link>
                                    </div>
                                  )}
                                </div>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile */}
                  <div className="vue-cartes vue-cartes-clotures">
                    {clotures.map((cl) => (
                      <article key={cl.id} className="carte-item-pro">
                        <div className="carte-item-haut">
                          <div>
                            <strong>{formaterDateHeure(cl.soumise_le)}</strong>
                            <span className="sous-texte">
                              Écart : {formaterHTG(cl.ecart_htg)}
                            </span>
                          </div>
                          <BadgeStatut statut={cl.statut} />
                        </div>

                        <div className="carte-item-infos">
                          <div className="info-item">
                            <span className="info-item-label">Théorique</span>
                            <span className="info-item-valeur">
                              {formaterHTG(cl.solde_theorique_htg)}
                            </span>
                          </div>
                          <div className="info-item">
                            <span className="info-item-label">Compté</span>
                            <span className="info-item-valeur">
                              {formaterHTG(cl.montant_compte_htg)}
                            </span>
                          </div>
                        </div>

                        {peutCaisseValider && cl.statut !== "VALIDEE" && (
                          <div className="carte-item-bas">
                            <div className="actions-ligne">
                              <Link
                                to={`/finances/clotures/${cl.id}/valider`}
                                className="bouton bouton-primaire bouton-icone"
                                aria-label="Valider la clôture"
                                data-tooltip="Valider"
                                data-icone-appliquee="true"
                              >
                                <Check size={16} aria-hidden="true" />
                                <span className="sr-only">Valider</span>
                              </Link>
                            </div>
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}

          {/* ============================================================
              DÉPENSES
              ============================================================ */}
          {onglet === "depenses" &&
            (depenses.length === 0 ? (
              <EtatVide
                message="Aucune dépense enregistrée."
                action={
                  peutDepenseGerer && (
                    <Link
                      to="/finances/depenses/creer"
                      className="bouton bouton-primaire"
                    >
                      <Plus size={16} aria-hidden="true" />
                      Enregistrer une dépense
                    </Link>
                  )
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
                        <th>Catégorie</th>
                        <th>Motif</th>
                        <th>Montant</th>
                        <th className="text-right">Pièce</th>
                      </tr>
                    </thead>
                    <tbody>
                      {depenses.map((d) => (
                        <tr key={d.id}>
                          <td>{formaterDate(d.date_depense)}</td>
                          <td>
                            <strong>{d.categorie}</strong>
                          </td>
                          <td>{d.motif}</td>
                          <td>{formaterHTG(d.montant_htg)}</td>
                          <td className="text-right">
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "flex-end",
                              }}
                            >
                              {d.id_piece_justificative ? (
                                <div className="actions-ligne">
                                  <button
                                    type="button"
                                    className="bouton bouton-contour bouton-icone"
                                    onClick={() =>
                                      ouvrirPiece(d.id_piece_justificative!)
                                    }
                                    aria-label="Télécharger la pièce justificative"
                                    data-tooltip="Pièce"
                                    data-icone-appliquee="true"
                                  >
                                    <Download size={16} aria-hidden="true" />
                                    <span className="sr-only">Pièce</span>
                                  </button>
                                </div>
                              ) : (
                                "—"
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile */}
                <div className="vue-cartes vue-cartes-depenses">
                  {depenses.map((d) => (
                    <article key={d.id} className="carte-item-pro">
                      <div className="carte-item-haut">
                        <div>
                          <strong>{d.categorie}</strong>
                          <span className="sous-texte">
                            {formaterDate(d.date_depense)}
                          </span>
                        </div>
                      </div>

                      <p className="carte-item-description">{d.motif}</p>

                      <div className="carte-item-infos">
                        <div className="info-item">
                          <span className="info-item-label">Montant</span>
                          <span className="info-item-valeur info-item-total">
                            {formaterHTG(d.montant_htg)}
                          </span>
                        </div>
                      </div>

                      {d.id_piece_justificative && (
                        <div className="carte-item-bas">
                          <div className="actions-ligne">
                            <button
                              type="button"
                              className="bouton bouton-contour bouton-icone"
                              onClick={() =>
                                ouvrirPiece(d.id_piece_justificative!)
                              }
                              aria-label="Télécharger la pièce justificative"
                              data-tooltip="Pièce"
                              data-icone-appliquee="true"
                            >
                              <Download size={16} aria-hidden="true" />
                              <span className="sr-only">Pièce</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              </>
            ))}

          {/* ============================================================
              FISCALITÉ
              ============================================================ */}
          {onglet === "fiscalite" &&
            (taxes.length === 0 ? (
              <EtatVide
                message="Aucune taxe configurée."
                action={
                  peutFiscaliteGerer && (
                    <Link
                      to="/finances/fiscalite/creer"
                      className="bouton bouton-primaire"
                    >
                      <Plus size={16} aria-hidden="true" />
                      Créer une taxe
                    </Link>
                  )
                }
              />
            ) : (
              <>
                {/* Desktop */}
                <div className="carte tableau-conteneur vue-tableau">
                  <table className="tableau-pro">
                    <thead>
                      <tr>
                        <th>Taxe</th>
                        <th>Taux</th>
                        <th>Statut</th>
                        {peutFiscaliteGerer && (
                          <th className="text-right">Action</th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {taxes.map((t) => (
                        <tr key={t.id}>
                          <td>
                            <div className="cellule-utilisateur">
                              <div
                                className="avatar-initiales"
                                aria-hidden="true"
                              >
                                {t.code.slice(0, 3)}
                              </div>
                              <div>
                                <strong>{t.nom}</strong>
                                <span className="sous-texte">
                                  <code>{t.code}</code>
                                </span>
                              </div>
                            </div>
                          </td>
                          <td>{formaterTaux(t.taux)}</td>
                          <td>
                            <BadgeStatut
                              statut={t.actif ? "ACTIF" : "INACTIF"}
                            />
                          </td>
                          {peutFiscaliteGerer && (
                            <td className="text-right">
                              <div
                                style={{
                                  display: "flex",
                                  justifyContent: "flex-end",
                                }}
                              >
                                <div className="actions-ligne">
                                  <button
                                    type="button"
                                    className={`bouton bouton-icone ${
                                      t.actif
                                        ? "bouton-danger"
                                        : "bouton-primaire"
                                    }`}
                                    onClick={() => basculerTaxe(t)}
                                    aria-label={
                                      t.actif
                                        ? "Désactiver la taxe"
                                        : "Activer la taxe"
                                    }
                                    data-tooltip={
                                      t.actif ? "Désactiver" : "Activer"
                                    }
                                    data-icone-appliquee="true"
                                  >
                                    {t.actif ? (
                                      <Lock size={16} aria-hidden="true" />
                                    ) : (
                                      <Check size={16} aria-hidden="true" />
                                    )}
                                    <span className="sr-only">
                                      {t.actif ? "Désactiver" : "Activer"}
                                    </span>
                                  </button>
                                </div>
                              </div>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile */}
                <div className="vue-cartes vue-cartes-taxes">
                  {taxes.map((t) => (
                    <article key={t.id} className="carte-item-pro">
                      <div className="carte-item-haut">
                        <div className="cellule-utilisateur">
                          <div
                            className="avatar-initiales"
                            aria-hidden="true"
                          >
                            {t.code.slice(0, 3)}
                          </div>
                          <div>
                            <strong>{t.nom}</strong>
                            <span className="sous-texte">
                              <code>{t.code}</code> · {formaterTaux(t.taux)}
                            </span>
                          </div>
                        </div>
                        <BadgeStatut
                          statut={t.actif ? "ACTIF" : "INACTIF"}
                        />
                      </div>

                      {peutFiscaliteGerer && (
                        <div className="carte-item-bas">
                          <div className="actions-ligne">
                            <button
                              type="button"
                              className={`bouton bouton-icone ${
                                t.actif
                                  ? "bouton-danger"
                                  : "bouton-primaire"
                              }`}
                              onClick={() => basculerTaxe(t)}
                              aria-label={
                                t.actif
                                  ? "Désactiver la taxe"
                                  : "Activer la taxe"
                              }
                              data-tooltip={
                                t.actif ? "Désactiver" : "Activer"
                              }
                              data-icone-appliquee="true"
                            >
                              {t.actif ? (
                                <Lock size={16} aria-hidden="true" />
                              ) : (
                                <Check size={16} aria-hidden="true" />
                              )}
                              <span className="sr-only">
                                {t.actif ? "Désactiver" : "Activer"}
                              </span>
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              </>
            ))}
        </div>
      )}
    </div>
  );
}