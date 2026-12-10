import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowLeftRight,
  Check,
  Package,
  Plus,
  UserPlus,
  Utensils,
  Wrench,
} from "lucide-react";
import { apiRequete, formaterHTG } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { libellePriorite } from "../../utils/libelles";
import { PageHeader } from "../../components/PageHeader";
import {
  BadgeStatut,
  BanniereErreur,
  BanniereSucces,
  EtatChargement,
  EtatVide,
} from "../../components/Etats";
import {
  ArticleStock,
  ChambreOption,
  CommandeResto,
  DemandeMaintenance,
  Employe,
  OngletOperations,
  ProduitResto,
  TacheEntretien,
} from "./_types";

export function ListePage() {
  const { etablissementActif, aPermission } = utiliserAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const peutStockLire = aPermission("stock.lire");
  const peutStockGerer = aPermission("stock.gerer");
  const peutEntretienLire = aPermission("entretien.lire");
  const peutEntretienGerer = aPermission("entretien.gerer");
  const peutPersonnelLire = aPermission("personnel.lire");
  const peutPersonnelGerer = aPermission("personnel.gerer");
  const peutRestoLire = aPermission("restauration.lire");
  const peutRestoGerer = aPermission("restauration.gerer");
  const peutChambreLire = aPermission("chambre.lire");

  const ongletParam = searchParams.get("onglet") as OngletOperations | null;
  const ongletDefaut: OngletOperations =
    peutStockLire || peutStockGerer
      ? "stocks"
      : peutEntretienLire || peutEntretienGerer
        ? "entretien"
        : peutPersonnelLire || peutPersonnelGerer
          ? "personnel"
          : "restauration";
  const onglet: OngletOperations = ongletParam || ongletDefaut;

  const [articles, setArticles] = useState<ArticleStock[]>([]);
  const [alertes, setAlertes] = useState<ArticleStock[]>([]);
  const [taches, setTaches] = useState<TacheEntretien[]>([]);
  const [maintenances, setMaintenances] = useState<DemandeMaintenance[]>([]);
  const [employes, setEmployes] = useState<Employe[]>([]);
  const [produits, setProduits] = useState<ProduitResto[]>([]);
  const [commandes, setCommandes] = useState<CommandeResto[]>([]);
  const [chambres, setChambres] = useState<ChambreOption[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);
  const [succes, setSucces] = useState<string | null>(null);

  const charger = useCallback(async () => {
    if (!etablissementActif) return;
    setChargement(true);
    setErreur(null);
    const id = etablissementActif.id;
    const tachesChargement: Promise<unknown>[] = [];
    if (peutStockLire) {
      tachesChargement.push(
        apiRequete<ArticleStock[]>(
          `/admin/etablissements/${id}/operations/stocks/articles`
        ).then(setArticles),
        apiRequete<ArticleStock[]>(
          `/admin/etablissements/${id}/operations/stocks/alertes`
        ).then(setAlertes)
      );
    }
    if (peutEntretienLire) {
      tachesChargement.push(
        apiRequete<TacheEntretien[]>(
          `/admin/etablissements/${id}/operations/entretien/taches`
        ).then(setTaches),
        apiRequete<DemandeMaintenance[]>(
          `/admin/etablissements/${id}/operations/maintenance/demandes`
        ).then(setMaintenances)
      );
    }
    if (peutPersonnelLire) {
      tachesChargement.push(
        apiRequete<Employe[]>(
          `/admin/etablissements/${id}/operations/employes`
        ).then(setEmployes)
      );
    }
    if (peutRestoLire) {
      tachesChargement.push(
        apiRequete<ProduitResto[]>(
          `/admin/etablissements/${id}/operations/restauration/produits`
        ).then(setProduits),
        apiRequete<CommandeResto[]>(
          `/admin/etablissements/${id}/operations/restauration/commandes`
        ).then(setCommandes)
      );
    }
    if (peutChambreLire) {
      tachesChargement.push(
        apiRequete<ChambreOption[]>(
          `/admin/etablissements/${id}/hebergement/chambres`
        ).then(setChambres)
      );
    }
    await Promise.allSettled(tachesChargement);
    setChargement(false);
  }, [
    etablissementActif,
    peutStockLire,
    peutEntretienLire,
    peutPersonnelLire,
    peutRestoLire,
    peutChambreLire,
  ]);

  useEffect(() => {
    charger();
  }, [charger]);

  function changerOnglet(nouvelOnglet: OngletOperations) {
    setSearchParams({ onglet: nouvelOnglet });
  }

  async function terminerTache(idTache: string) {
    if (!etablissementActif) return;
    setErreur(null);
    setSucces(null);
    try {
      await apiRequete(
        `/admin/etablissements/${etablissementActif.id}/operations/entretien/taches/${idTache}`,
        { method: "PATCH", body: JSON.stringify({ statut: "TERMINEE" }) }
      );
      setSucces("Tâche marquée terminée.");
      await charger();
    } catch (err) {
      setErreur((err as Error).message);
    }
  }

  async function resoudreMaintenance(idDemande: string) {
    if (!etablissementActif) return;
    setErreur(null);
    setSucces(null);
    try {
      await apiRequete(
        `/admin/etablissements/${etablissementActif.id}/operations/maintenance/demandes/${idDemande}`,
        { method: "PATCH", body: JSON.stringify({ statut: "RESOLUE" }) }
      );
      setSucces("Demande marquée résolue.");
      await charger();
    } catch (err) {
      setErreur((err as Error).message);
    }
  }

  /* -------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------- */
  const initiales = (s: string) =>
    s
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w.charAt(0).toUpperCase())
      .join("");

  const numeroChambre = (idChambre: string) =>
    chambres.find((c) => c.id === idChambre)?.numero || idChambre;

  if (!etablissementActif) {
    return (
      <div>
        <PageHeader titre="Opérations" icone={<Wrench />} />
        <EtatVide message="Aucun établissement sélectionné." />
      </div>
    );
  }

  const actionPrincipale = (() => {
    if (onglet === "stocks" && peutStockGerer) {
      return (
        <>
          <Link to="/operations/stocks/mouvement" className="bouton bouton-contour">
            <ArrowLeftRight size={16} aria-hidden="true" />
            Mouvement de stock
          </Link>
          <Link to="/operations/stocks/creer" className="bouton bouton-primaire">
            <Plus size={16} aria-hidden="true" />
            Nouvel article
          </Link>
        </>
      );
    }
    if (onglet === "entretien" && peutEntretienGerer) {
      return (
        <Link to="/operations/entretien/creer" className="bouton bouton-primaire">
          <Plus size={16} aria-hidden="true" />
          Nouvelle tâche
        </Link>
      );
    }
    if (onglet === "maintenance" && peutEntretienGerer) {
      return (
        <Link to="/operations/maintenance/creer" className="bouton bouton-primaire">
          <Plus size={16} aria-hidden="true" />
          Nouvelle demande
        </Link>
      );
    }
    if (onglet === "personnel" && peutPersonnelGerer) {
      return (
        <Link to="/operations/personnel/creer" className="bouton bouton-primaire">
          <UserPlus size={16} aria-hidden="true" />
          Ajouter un employé
        </Link>
      );
    }
    if (onglet === "restauration" && peutRestoGerer) {
      return (
        <>
          <Link
            to="/operations/restauration/produits/creer"
            className="bouton bouton-contour"
          >
            <Plus size={16} aria-hidden="true" />
            Nouveau produit
          </Link>
          <Link
            to="/operations/restauration/commandes/creer"
            className="bouton bouton-primaire"
          >
            <Plus size={16} aria-hidden="true" />
            Nouvelle commande
          </Link>
        </>
      );
    }
    return undefined;
  })();

  /* -------------------------------------------------------------------
     Actions réutilisables
     ------------------------------------------------------------------- */
  function actionsStock(a: ArticleStock) {
    if (!peutStockGerer) return null;
    return (
      <div className="actions-ligne">
        <Link
          to={`/operations/stocks/mouvement?article=${a.id}`}
          className="bouton bouton-contour bouton-icone"
          aria-label={`Mouvement de stock — ${a.nom}`}
          data-tooltip="Mouvement"
          data-icone-appliquee="true"
        >
          <ArrowLeftRight size={16} aria-hidden="true" />
          <span className="sr-only">Mouvement</span>
        </Link>
      </div>
    );
  }

  function actionsEntretien(t: TacheEntretien) {
    if (!peutEntretienGerer || t.statut === "TERMINEE") return null;
    return (
      <div className="actions-ligne">
        <button
          type="button"
          className="bouton bouton-primaire bouton-icone"
          onClick={() => void terminerTache(t.id)}
          aria-label="Marquer comme terminée"
          data-tooltip="Terminer"
          data-icone-appliquee="true"
        >
          <Check size={16} aria-hidden="true" />
          <span className="sr-only">Terminer</span>
        </button>
      </div>
    );
  }

  function actionsMaintenance(m: DemandeMaintenance) {
    if (!peutEntretienGerer || m.statut === "RESOLUE") return null;
    return (
      <div className="actions-ligne">
        <button
          type="button"
          className="bouton bouton-primaire bouton-icone"
          onClick={() => void resoudreMaintenance(m.id)}
          aria-label="Marquer comme résolue"
          data-tooltip="Résoudre"
          data-icone-appliquee="true"
        >
          <Check size={16} aria-hidden="true" />
          <span className="sr-only">Résoudre</span>
        </button>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        titre={`Opérations — ${etablissementActif.nom}`}
        icone={<Wrench />}
        description="Stocks, entretien, maintenance, personnel et restauration"
        action={actionPrincipale}
      />

      <BanniereErreur message={erreur} />
      <BanniereSucces message={succes} />

      {/* Onglets scrollables */}
      <div className="onglets" role="tablist" aria-label="Sections opérations">
        {(peutStockLire || peutStockGerer) && (
          <button
            type="button"
            role="tab"
            aria-selected={onglet === "stocks"}
            className={`onglet ${onglet === "stocks" ? "actif" : ""}`}
            onClick={() => changerOnglet("stocks")}
          >
            Stocks ({articles.length})
          </button>
        )}
        {(peutEntretienLire || peutEntretienGerer) && (
          <button
            type="button"
            role="tab"
            aria-selected={onglet === "entretien"}
            className={`onglet ${onglet === "entretien" ? "actif" : ""}`}
            onClick={() => changerOnglet("entretien")}
          >
            Entretien ({taches.length})
          </button>
        )}
        {(peutEntretienLire || peutEntretienGerer) && (
          <button
            type="button"
            role="tab"
            aria-selected={onglet === "maintenance"}
            className={`onglet ${onglet === "maintenance" ? "actif" : ""}`}
            onClick={() => changerOnglet("maintenance")}
          >
            Maintenance ({maintenances.length})
          </button>
        )}
        {(peutPersonnelLire || peutPersonnelGerer) && (
          <button
            type="button"
            role="tab"
            aria-selected={onglet === "personnel"}
            className={`onglet ${onglet === "personnel" ? "actif" : ""}`}
            onClick={() => changerOnglet("personnel")}
          >
            Personnel ({employes.length})
          </button>
        )}
        {(peutRestoLire || peutRestoGerer) && (
          <button
            type="button"
            role="tab"
            aria-selected={onglet === "restauration"}
            className={`onglet ${onglet === "restauration" ? "actif" : ""}`}
            onClick={() => changerOnglet("restauration")}
          >
            Restauration ({produits.length})
          </button>
        )}
      </div>

      {chargement ? (
        <EtatChargement message="Chargement des opérations…" />
      ) : (
        <div className="espace-vertical">
          {/* ============================================================ */}
          {/* ONGLET STOCKS */}
          {/* ============================================================ */}
          {onglet === "stocks" && (
            <>
              {alertes.length > 0 && (
                <div className="alerte alerte-erreur alerte-avec-icone" role="alert">
                  <Package size={16} aria-hidden="true" />
                  <span>
                    <strong>Alerte stock faible :</strong>{" "}
                    {alertes
                      .map((a) => `${a.nom} (${a.quantite_actuelle} ${a.unite})`)
                      .join(", ")}
                  </span>
                </div>
              )}
              {articles.length === 0 ? (
                <EtatVide
                  message="Aucun article en stock."
                  action={
                    peutStockGerer && (
                      <Link
                        to="/operations/stocks/creer"
                        className="bouton bouton-primaire"
                      >
                        <Plus size={16} aria-hidden="true" />
                        Créer un article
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
                          <th>Article</th>
                          <th>Quantité</th>
                          <th>Seuil d'alerte</th>
                          {peutStockGerer && <th className="text-right">Action</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {articles.map((a) => (
                          <tr key={a.id}>
                            <td>
                              <div className="cellule-utilisateur">
                                <div className="avatar-initiales" aria-hidden="true">
                                  {initiales(a.nom)}
                                </div>
                                <div>
                                  <strong>{a.nom}</strong>
                                  <span className="sous-texte">
                                    <code>{a.code}</code>
                                  </span>
                                </div>
                              </div>
                            </td>
                            <td>
                              {a.quantite_actuelle} {a.unite}
                            </td>
                            <td>
                              {a.seuil_alerte} {a.unite}
                            </td>
                            {peutStockGerer && (
                              <td className="text-right">
                                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                                  {actionsStock(a)}
                                </div>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile */}
                  <div className="vue-cartes vue-cartes-stocks">
                    {articles.map((a) => (
                      <article key={a.id} className="carte-item-pro">
                        <div className="carte-item-haut">
                          <div className="cellule-utilisateur">
                            <div className="avatar-initiales" aria-hidden="true">
                              {initiales(a.nom)}
                            </div>
                            <div>
                              <strong>{a.nom}</strong>
                              <span className="sous-texte">
                                <code>{a.code}</code>
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="carte-item-infos">
                          <div className="info-item">
                            <span className="info-item-label">Quantité</span>
                            <span className="info-item-valeur">
                              {a.quantite_actuelle} {a.unite}
                            </span>
                          </div>
                          <div className="info-item">
                            <span className="info-item-label">Seuil</span>
                            <span className="info-item-valeur">
                              {a.seuil_alerte} {a.unite}
                            </span>
                          </div>
                        </div>
                        {peutStockGerer && (
                          <div className="carte-item-bas">{actionsStock(a)}</div>
                        )}
                      </article>
                    ))}
                  </div>
                </>
              )}
            </>
          )}

          {/* ============================================================ */}
          {/* ONGLET ENTRETIEN */}
          {/* ============================================================ */}
          {onglet === "entretien" &&
            (taches.length === 0 ? (
              <EtatVide
                message="Aucune tâche d'entretien."
                action={
                  peutEntretienGerer && (
                    <Link
                      to="/operations/entretien/creer"
                      className="bouton bouton-primaire"
                    >
                      <Plus size={16} aria-hidden="true" />
                      Créer une tâche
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
                        <th>Tâche</th>
                        <th>Chambre</th>
                        <th>Priorité</th>
                        <th>Statut</th>
                        {peutEntretienGerer && <th className="text-right">Action</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {taches.map((t) => (
                        <tr key={t.id}>
                          <td>
                            <strong>{t.titre}</strong>
                          </td>
                          <td>{numeroChambre(t.id_chambre)}</td>
                          <td>{libellePriorite(t.priorite)}</td>
                          <td>
                            <BadgeStatut statut={t.statut} />
                          </td>
                          {peutEntretienGerer && (
                            <td className="text-right">
                              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                                {actionsEntretien(t)}
                              </div>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile */}
                <div className="vue-cartes vue-cartes-entretien">
                  {taches.map((t) => (
                    <article key={t.id} className="carte-item-pro">
                      <div className="carte-item-haut">
                        <div className="cellule-utilisateur">
                          <div className="avatar-initiales" aria-hidden="true">
                            Ch{numeroChambre(t.id_chambre).slice(0, 2)}
                          </div>
                          <div>
                            <strong>{t.titre}</strong>
                            <span className="sous-texte">
                              Chambre {numeroChambre(t.id_chambre)} ·{" "}
                              {libellePriorite(t.priorite)}
                            </span>
                          </div>
                        </div>
                        <BadgeStatut statut={t.statut} />
                      </div>
                      {actionsEntretien(t) && (
                        <div className="carte-item-bas">{actionsEntretien(t)}</div>
                      )}
                    </article>
                  ))}
                </div>
              </>
            ))}

          {/* ============================================================ */}
          {/* ONGLET MAINTENANCE */}
          {/* ============================================================ */}
          {onglet === "maintenance" &&
            (maintenances.length === 0 ? (
              <EtatVide
                message="Aucune demande de maintenance."
                action={
                  peutEntretienGerer && (
                    <Link
                      to="/operations/maintenance/creer"
                      className="bouton bouton-primaire"
                    >
                      <Plus size={16} aria-hidden="true" />
                      Créer une demande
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
                        <th>Titre</th>
                        <th>Description</th>
                        <th>Priorité</th>
                        <th>Statut</th>
                        {peutEntretienGerer && <th className="text-right">Action</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {maintenances.map((m) => (
                        <tr key={m.id}>
                          <td>
                            <strong>{m.titre}</strong>
                          </td>
                          <td>{m.description}</td>
                          <td>{libellePriorite(m.priorite)}</td>
                          <td>
                            <BadgeStatut statut={m.statut} />
                          </td>
                          {peutEntretienGerer && (
                            <td className="text-right">
                              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                                {actionsMaintenance(m)}
                              </div>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile */}
                <div className="vue-cartes vue-cartes-maintenance">
                  {maintenances.map((m) => (
                    <article key={m.id} className="carte-item-pro">
                      <div className="carte-item-haut">
                        <div className="cellule-utilisateur">
                          <div className="avatar-initiales" aria-hidden="true">
                            {initiales(m.titre)}
                          </div>
                          <div>
                            <strong>{m.titre}</strong>
                            <span className="sous-texte">
                              {libellePriorite(m.priorite)}
                            </span>
                          </div>
                        </div>
                        <BadgeStatut statut={m.statut} />
                      </div>
                      {m.description && (
                        <p className="carte-item-description">{m.description}</p>
                      )}
                      {actionsMaintenance(m) && (
                        <div className="carte-item-bas">{actionsMaintenance(m)}</div>
                      )}
                    </article>
                  ))}
                </div>
              </>
            ))}

          {/* ============================================================ */}
          {/* ONGLET PERSONNEL */}
          {/* ============================================================ */}
          {onglet === "personnel" &&
            (employes.length === 0 ? (
              <EtatVide
                message="Aucun employé enregistré."
                action={
                  peutPersonnelGerer && (
                    <Link
                      to="/operations/personnel/creer"
                      className="bouton bouton-primaire"
                    >
                      <UserPlus size={16} aria-hidden="true" />
                      Ajouter un employé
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
                        <th>Employé</th>
                        <th>Poste</th>
                        <th>Département</th>
                        <th>Statut</th>
                      </tr>
                    </thead>
                    <tbody>
                      {employes.map((emp) => (
                        <tr key={emp.id}>
                          <td>
                            <div className="cellule-utilisateur">
                              <div className="avatar-initiales" aria-hidden="true">
                                {initiales(`${emp.prenom} ${emp.nom}`)}
                              </div>
                              <div>
                                <strong>
                                  {emp.prenom} {emp.nom}
                                </strong>
                                <span className="sous-texte">
                                  <code>{emp.matricule}</code>
                                </span>
                              </div>
                            </div>
                          </td>
                          <td>{emp.poste}</td>
                          <td>{emp.departement}</td>
                          <td>
                            <BadgeStatut statut={emp.statut} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile */}
                <div className="vue-cartes vue-cartes-personnel">
                  {employes.map((emp) => (
                    <article key={emp.id} className="carte-item-pro">
                      <div className="carte-item-haut">
                        <div className="cellule-utilisateur">
                          <div className="avatar-initiales" aria-hidden="true">
                            {initiales(`${emp.prenom} ${emp.nom}`)}
                          </div>
                          <div>
                            <strong>
                              {emp.prenom} {emp.nom}
                            </strong>
                            <span className="sous-texte">
                              <code>{emp.matricule}</code>
                            </span>
                          </div>
                        </div>
                        <BadgeStatut statut={emp.statut} />
                      </div>
                      <div className="carte-item-infos">
                        <div className="info-item">
                          <span className="info-item-label">Poste</span>
                          <span className="info-item-valeur">{emp.poste}</span>
                        </div>
                        <div className="info-item">
                          <span className="info-item-label">Département</span>
                          <span className="info-item-valeur">{emp.departement}</span>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </>
            ))}

          {/* ============================================================ */}
          {/* ONGLET RESTAURATION */}
          {/* ============================================================ */}
          {onglet === "restauration" && (
            <>
              {/* -------- Produits -------- */}
              <section className="carte">
                <div className="section-entete">
                  <h2 className="section-titre">
                    <Utensils
                      size={18}
                      aria-hidden="true"
                      className="section-titre-icone"
                    />
                    Menu &amp; Produits
                  </h2>
                </div>
                {produits.length === 0 ? (
                  <EtatVide message="Aucun produit au menu." />
                ) : (
                  <>
                    {/* Desktop */}
                    <div className="tableau-conteneur vue-tableau">
                      <table className="tableau-pro">
                        <thead>
                          <tr>
                            <th>Produit</th>
                            <th>Catégorie</th>
                            <th>Prix</th>
                          </tr>
                        </thead>
                        <tbody>
                          {produits.map((p) => (
                            <tr key={p.id}>
                              <td>
                                <div className="cellule-utilisateur">
                                  <div className="avatar-initiales" aria-hidden="true">
                                    {initiales(p.nom)}
                                  </div>
                                  <div>
                                    <strong>{p.nom}</strong>
                                    <span className="sous-texte">
                                      <code>{p.code}</code>
                                    </span>
                                  </div>
                                </div>
                              </td>
                              <td>{p.categorie}</td>
                              <td>{formaterHTG(p.prix_htg)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile */}
                    <div className="vue-cartes vue-cartes-produits">
                      {produits.map((p) => (
                        <article key={p.id} className="carte-item-pro">
                          <div className="carte-item-haut">
                            <div className="cellule-utilisateur">
                              <div className="avatar-initiales" aria-hidden="true">
                                {initiales(p.nom)}
                              </div>
                              <div>
                                <strong>{p.nom}</strong>
                                <span className="sous-texte">
                                  {p.categorie} · <code>{p.code}</code>
                                </span>
                              </div>
                            </div>
                            <span className="info-item-total">
                              {formaterHTG(p.prix_htg)}
                            </span>
                          </div>
                        </article>
                      ))}
                    </div>
                  </>
                )}
              </section>

              {/* -------- Commandes -------- */}
              <section className="carte">
                <div className="section-entete">
                  <h2 className="section-titre">Commandes</h2>
                </div>
                {commandes.length === 0 ? (
                  <EtatVide message="Aucune commande enregistrée." />
                ) : (
                  <>
                    {/* Desktop */}
                    <div className="tableau-conteneur vue-tableau">
                      <table className="tableau-pro">
                        <thead>
                          <tr>
                            <th>Numéro</th>
                            <th>Montant total</th>
                            <th>Statut</th>
                          </tr>
                        </thead>
                        <tbody>
                          {commandes.map((c) => (
                            <tr key={c.id}>
                              <td>
                                <strong>{c.numero}</strong>
                              </td>
                              <td>{formaterHTG(c.montant_total_htg)}</td>
                              <td>
                                <BadgeStatut statut={c.statut} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile */}
                    <div className="vue-cartes vue-cartes-commandes">
                      {commandes.map((c) => (
                        <article key={c.id} className="carte-item-pro">
                          <div className="carte-item-haut">
                            <div>
                              <strong>{c.numero}</strong>
                              <span className="sous-texte">
                                {formaterHTG(c.montant_total_htg)}
                              </span>
                            </div>
                            <BadgeStatut statut={c.statut} />
                          </div>
                        </article>
                      ))}
                    </div>
                  </>
                )}
              </section>
            </>
          )}
        </div>
      )}
    </div>
  );
}