import { FormEvent, useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Ban,
  BedDouble,
  Check,
  Eye,
  Pencil,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import { apiRequete, formaterHTG } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import {
  BadgeStatut,
  BanniereErreur,
  BanniereSucces,
  EtatChargement,
  EtatVide,
} from "../../components/Etats";
import {
  Blocage,
  Categorie,
  Chambre,
  Equipement,
  formaterDate,
  Tarif,
} from "./_types";

type OngletHebergement =
  | "chambres"
  | "categories"
  | "equipements"
  | "tarifs"
  | "blocages";

export function ListePage() {
  const { etablissementActif, aPermission } = utiliserAuth();
  const peutGerer = aPermission("chambre.gerer");
  const peutEtatOp = aPermission("chambre.etat_operationnel");

  const [onglet, setOnglet] = useState<OngletHebergement>("chambres");
  const [categories, setCategories] = useState<Categorie[]>([]);
  const [chambres, setChambres] = useState<Chambre[]>([]);
  const [equipements, setEquipements] = useState<Equipement[]>([]);
  const [tarifs, setTarifs] = useState<Tarif[]>([]);
  const [blocages, setBlocages] = useState<Blocage[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);
  const [succes, setSucces] = useState<string | null>(null);

  const [catNom, setCatNom] = useState("");
  const [catCap, setCatCap] = useState(2);
  const [catTarif, setCatTarif] = useState("5000.00");
  const [catTarifHeure, setCatTarifHeure] = useState("");
  const [editCat, setEditCat] = useState<Categorie | null>(null);

  const [eqNom, setEqNom] = useState("");
  const [eqDesc, setEqDesc] = useState("");
  const [assocChId, setAssocChId] = useState("");
  const [assocEqId, setAssocEqId] = useState("");

  const [tarifCatId, setTarifCatId] = useState("");
  const [tarifNom, setTarifNom] = useState("");
  const [tarifDeb, setTarifDeb] = useState("");
  const [tarifFin, setTarifFin] = useState("");
  const [tarifPrix, setTarifPrix] = useState("6500.00");

  const [blocChId, setBlocChId] = useState("");
  const [blocDeb, setBlocDeb] = useState("");
  const [blocFin, setBlocFin] = useState("");
  const [blocMotif, setBlocMotif] = useState("");

  const charger = useCallback(async () => {
    if (!etablissementActif) return;
    setChargement(true);
    setErreur(null);
    const id = etablissementActif.id;
    try {
      const [cats, chs, eqs, trs, bls] = await Promise.all([
        apiRequete<Categorie[]>(
          `/admin/etablissements/${id}/hebergement/categories`
        ),
        apiRequete<Chambre[]>(
          `/admin/etablissements/${id}/hebergement/chambres`
        ),
        apiRequete<Equipement[]>(
          `/admin/etablissements/${id}/hebergement/equipements`
        ),
        apiRequete<Tarif[]>(
          `/admin/etablissements/${id}/hebergement/tarifs`
        ),
        apiRequete<Blocage[]>(
          `/admin/etablissements/${id}/hebergement/blocages`
        ),
      ]);
      setCategories(cats);
      setChambres(chs);
      setEquipements(eqs);
      setTarifs(trs);
      setBlocages(bls);
      if (cats.length > 0 && !tarifCatId) setTarifCatId(cats[0].id);
      if (chs.length > 0 && !blocChId) setBlocChId(chs[0].id);
      if (chs.length > 0 && !assocChId) setAssocChId(chs[0].id);
      if (eqs.length > 0 && !assocEqId) setAssocEqId(eqs[0].id);
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setChargement(false);
    }
  }, [etablissementActif, tarifCatId, blocChId, assocChId, assocEqId]);

  useEffect(() => {
    charger();
  }, [charger]);

  if (!etablissementActif) {
    return (
      <div>
        <PageHeader titre="Hébergement" icone={<BedDouble />} />
        <EtatVide message="Aucun établissement sélectionné." />
      </div>
    );
  }

  /* ------------------ Handlers (inchangés) ------------------ */
  async function creerCategorie(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif) return;
    setErreur(null);
    setSucces(null);
    try {
      await apiRequete(
        `/admin/etablissements/${etablissementActif.id}/hebergement/categories`,
        {
          method: "POST",
          body: JSON.stringify({
            nom: catNom,
            capacite_max: catCap,
            tarif_base_htg: catTarif,
            tarif_base_heure_htg: catTarifHeure || null,
          }),
        }
      );
      setCatNom("");
      setCatCap(2);
      setCatTarif("5000.00");
      setCatTarifHeure("");
      setSucces("Catégorie créée avec succès.");
      await charger();
    } catch (err) {
      setErreur((err as Error).message);
    }
  }

  async function sauvegarderCategorie(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif || !editCat) return;
    setErreur(null);
    setSucces(null);
    try {
      await apiRequete(
        `/admin/etablissements/${etablissementActif.id}/hebergement/categories/${editCat.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            nom: editCat.nom,
            capacite_max: editCat.capacite_max,
            tarif_base_htg: editCat.tarif_base_htg,
            tarif_base_heure_htg: editCat.tarif_base_heure_htg || null,
            publiee: editCat.publiee,
            actif: editCat.actif,
          }),
        }
      );
      setEditCat(null);
      setSucces("Catégorie modifiée.");
      await charger();
    } catch (err) {
      setErreur((err as Error).message);
    }
  }

  async function changerStatutChambre(
    idCh: string,
    statutCommercial?: string,
    etatOp?: string
  ) {
    if (!etablissementActif) return;
    setErreur(null);
    setSucces(null);
    try {
      await apiRequete(
        `/admin/etablissements/${etablissementActif.id}/hebergement/chambres/${idCh}/statut`,
        {
          method: "PATCH",
          body: JSON.stringify({
            ...(statutCommercial
              ? { statut_commercial: statutCommercial }
              : {}),
            ...(etatOp ? { etat_operationnel: etatOp } : {}),
          }),
        }
      );
      setSucces("État de la chambre mis à jour.");
      await charger();
    } catch (err) {
      setErreur((err as Error).message);
    }
  }

  async function creerEquipement(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif) return;
    setErreur(null);
    setSucces(null);
    try {
      await apiRequete(
        `/admin/etablissements/${etablissementActif.id}/hebergement/equipements`,
        {
          method: "POST",
          body: JSON.stringify({ nom: eqNom, description: eqDesc || undefined }),
        }
      );
      setEqNom("");
      setEqDesc("");
      setSucces("Équipement créé.");
      await charger();
    } catch (err) {
      setErreur((err as Error).message);
    }
  }

  async function associerEquipement(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif) return;
    setErreur(null);
    setSucces(null);
    try {
      await apiRequete(
        `/admin/etablissements/${etablissementActif.id}/hebergement/chambres/${assocChId}/equipements/${assocEqId}`,
        { method: "POST" }
      );
      setSucces("Équipement associé à la chambre.");
    } catch (err) {
      setErreur((err as Error).message);
    }
  }

  async function creerTarif(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif) return;
    setErreur(null);
    setSucces(null);
    try {
      await apiRequete(
        `/admin/etablissements/${etablissementActif.id}/hebergement/tarifs`,
        {
          method: "POST",
          body: JSON.stringify({
            id_categorie: tarifCatId,
            nom: tarifNom,
            date_debut: tarifDeb,
            date_fin: tarifFin,
            prix_nuit_htg: tarifPrix,
          }),
        }
      );
      setTarifNom("");
      setTarifDeb("");
      setTarifFin("");
      setSucces("Tarif enregistré.");
      await charger();
    } catch (err) {
      setErreur((err as Error).message);
    }
  }

  async function togglerTarif(t: Tarif) {
    if (!etablissementActif) return;
    setErreur(null);
    setSucces(null);
    try {
      await apiRequete(
        `/admin/etablissements/${etablissementActif.id}/hebergement/tarifs/${t.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ actif: !t.actif }),
        }
      );
      setSucces("Statut du tarif mis à jour.");
      await charger();
    } catch (err) {
      setErreur((err as Error).message);
    }
  }

  async function creerBlocage(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif) return;
    setErreur(null);
    setSucces(null);
    try {
      await apiRequete(
        `/admin/etablissements/${etablissementActif.id}/hebergement/blocages`,
        {
          method: "POST",
          body: JSON.stringify({
            id_chambre: blocChId,
            date_debut: blocDeb,
            date_fin: blocFin,
            motif: blocMotif,
          }),
        }
      );
      setBlocMotif("");
      setBlocDeb("");
      setBlocFin("");
      setSucces("Blocage enregistré.");
      await charger();
    } catch (err) {
      setErreur((err as Error).message);
    }
  }

  async function leverBlocage(b: Blocage) {
    if (!etablissementActif) return;
    setErreur(null);
    setSucces(null);
    try {
      await apiRequete(
        `/admin/etablissements/${etablissementActif.id}/hebergement/blocages/${b.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ actif: false }),
        }
      );
      setSucces("Blocage levé.");
      await charger();
    } catch (err) {
      setErreur((err as Error).message);
    }
  }

  /* ------------------ Actions réutilisables ------------------ */
  function actionsChambre(ch: Chambre) {
    return (
      <div className="actions-ligne">
        <Link
          to={`/hebergement/${ch.id}`}
          className="bouton bouton-contour bouton-icone"
          aria-label={`Détails chambre ${ch.numero}`}
          data-tooltip="Détails"
          data-icone-appliquee="true"
        >
          <Eye size={16} aria-hidden="true" />
          <span className="sr-only">Voir</span>
        </Link>

        {peutGerer && (
          <>
            <Link
              to={`/hebergement/${ch.id}/modifier`}
              className="bouton bouton-contour bouton-icone"
              aria-label={`Modifier chambre ${ch.numero}`}
              data-tooltip="Modifier"
              data-icone-appliquee="true"
            >
              <Pencil size={16} aria-hidden="true" />
              <span className="sr-only">Modifier</span>
            </Link>
            {ch.actif && (
              <Link
                to={`/hebergement/${ch.id}/supprimer`}
                className="bouton bouton-danger bouton-icone"
                aria-label={`Désactiver chambre ${ch.numero}`}
                data-tooltip="Désactiver"
                data-icone-appliquee="true"
              >
                <Ban size={16} aria-hidden="true" />
                <span className="sr-only">Désactiver</span>
              </Link>
            )}
          </>
        )}

        {peutEtatOp && (
          <>
            <button
              type="button"
              className="bouton bouton-contour bouton-icone"
              onClick={() => changerStatutChambre(ch.id, undefined, "PROPRE")}
              aria-label={`Marquer chambre ${ch.numero} propre`}
              data-tooltip="Propre"
              data-icone-appliquee="true"
            >
              <Sparkles size={16} aria-hidden="true" />
              <span className="sr-only">Propre</span>
            </button>
            {peutGerer && (
              <button
                type="button"
                className="bouton bouton-danger bouton-icone"
                onClick={() =>
                  changerStatutChambre(ch.id, "HORS_SERVICE", "MAINTENANCE")
                }
                aria-label={`Mettre chambre ${ch.numero} hors service`}
                data-tooltip="Hors service"
                data-icone-appliquee="true"
              >
                <Ban size={16} aria-hidden="true" />
                <span className="sr-only">Hors service</span>
              </button>
            )}
          </>
        )}
      </div>
    );
  }

  const onglets: { id: OngletHebergement; label: string }[] = [
    { id: "chambres", label: `Chambres (${chambres.length})` },
    { id: "categories", label: `Catégories (${categories.length})` },
    { id: "equipements", label: `Équipements (${equipements.length})` },
    { id: "tarifs", label: `Tarifs (${tarifs.length})` },
    { id: "blocages", label: `Blocages (${blocages.length})` },
  ];

  const initiales = (s: string) =>
    s
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w.charAt(0).toUpperCase())
      .join("");

  return (
    <div>
      <PageHeader
        titre={`Hébergement — ${etablissementActif.nom}`}
        icone={<BedDouble />}
        description="Chambres, catégories, équipements, tarifs et périodes de blocage"
        action={
          peutGerer && (
            <Link to="/hebergement/creer" className="bouton bouton-primaire">
              <Plus size={16} aria-hidden="true" />
              Ajouter une chambre
            </Link>
          )
        }
      />

      <BanniereErreur message={erreur} />
      <BanniereSucces message={succes} />

      <div className="onglets" role="tablist" aria-label="Sections hébergement">
        {onglets.map((o) => (
          <button
            key={o.id}
            type="button"
            role="tab"
            aria-selected={onglet === o.id}
            className={`onglet ${onglet === o.id ? "actif" : ""}`}
            onClick={() => setOnglet(o.id)}
          >
            {o.label}
          </button>
        ))}
      </div>

      {chargement ? (
        <EtatChargement message="Chargement de l'hébergement…" />
      ) : (
        <div className="espace-vertical">
          {/* ============================================================
              ONGLET CHAMBRES
              ============================================================ */}
          {onglet === "chambres" && (
            <>
              {chambres.length === 0 ? (
                <EtatVide
                  message="Aucune chambre enregistrée."
                  action={
                    peutGerer && (
                      <Link
                        to="/hebergement/creer"
                        className="bouton bouton-primaire"
                      >
                        <Plus size={16} aria-hidden="true" />
                        Créer une chambre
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
                          <th>Chambre</th>
                          <th>Statut commercial</th>
                          <th>État opérationnel</th>
                          <th className="text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {chambres.map((ch) => (
                          <tr key={ch.id}>
                            <td>
                              <div className="cellule-utilisateur">
                                <div className="avatar-initiales" aria-hidden="true">
                                  {ch.numero.slice(0, 3)}
                                </div>
                                <div>
                                  <strong>Chambre {ch.numero}</strong>
                                  <span className="sous-texte">
                                    {ch.etage ? `Étage ${ch.etage}` : "—"}
                                  </span>
                                </div>
                              </div>
                            </td>
                            <td>
                              <BadgeStatut statut={ch.statut_commercial} />
                            </td>
                            <td>
                              <BadgeStatut statut={ch.etat_operationnel} />
                            </td>
                            <td className="text-right">
                              <div
                                style={{
                                  display: "flex",
                                  justifyContent: "flex-end",
                                }}
                              >
                                {actionsChambre(ch)}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile */}
                  <div className="vue-cartes vue-cartes-chambres">
                    {chambres.map((ch) => (
                      <article key={ch.id} className="carte-item-pro">
                        <div className="carte-item-haut">
                          <div className="cellule-utilisateur">
                            <div className="avatar-initiales" aria-hidden="true">
                              {ch.numero.slice(0, 3)}
                            </div>
                            <div>
                              <strong>Chambre {ch.numero}</strong>
                              <span className="sous-texte">
                                {ch.etage ? `Étage ${ch.etage}` : "—"}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="carte-item-infos">
                          <div className="info-item">
                            <span className="info-item-label">Commercial</span>
                            <span className="info-item-valeur">
                              <BadgeStatut statut={ch.statut_commercial} />
                            </span>
                          </div>
                          <div className="info-item">
                            <span className="info-item-label">Opérationnel</span>
                            <span className="info-item-valeur">
                              <BadgeStatut statut={ch.etat_operationnel} />
                            </span>
                          </div>
                        </div>

                        <div className="carte-item-bas">{actionsChambre(ch)}</div>
                      </article>
                    ))}
                  </div>
                </>
              )}
            </>
          )}

          {/* ============================================================
              ONGLET CATÉGORIES
              ============================================================ */}
          {onglet === "categories" && (
            <>
              {editCat && (
                <form onSubmit={sauvegarderCategorie} className="carte">
                  <div className="section-entete">
                    <h2 className="section-titre">
                      Modifier la catégorie « {editCat.code} »
                    </h2>
                  </div>
                  <div className="grille-2">
                    <div className="champ-groupe">
                      <label htmlFor="edit-cat-nom">
                        Nom <span className="obligatoire">*</span>
                      </label>
                      <input
                        id="edit-cat-nom"
                        className="champ-controle"
                        value={editCat.nom}
                        onChange={(e) =>
                          setEditCat({ ...editCat, nom: e.target.value })
                        }
                        required
                      />
                    </div>
                    <div className="champ-groupe">
                      <label htmlFor="edit-cat-cap">
                        Capacité max <span className="obligatoire">*</span>
                      </label>
                      <input
                        id="edit-cat-cap"
                        type="number"
                        min={1}
                        max={20}
                        step={1}
                        className="champ-controle"
                        value={editCat.capacite_max}
                        onChange={(e) =>
                          setEditCat({
                            ...editCat,
                            capacite_max: Number(e.target.value),
                          })
                        }
                        required
                      />
                    </div>
                    <div className="champ-groupe">
                      <label htmlFor="edit-cat-tarif">
                        Tarif de base (HTG){" "}
                        <span className="obligatoire">*</span>
                      </label>
                      <input
                        id="edit-cat-tarif"
                        type="number"
                        min={0}
                        step={0.01}
                        className="champ-controle"
                        value={editCat.tarif_base_htg}
                        onChange={(e) =>
                          setEditCat({
                            ...editCat,
                            tarif_base_htg: e.target.value,
                          })
                        }
                        required
                      />
                    </div>
                    <div className="champ-groupe">
                      <label htmlFor="edit-cat-tarif-heure">
                        Tarif de base par heure (HTG)
                      </label>
                      <input
                        id="edit-cat-tarif-heure"
                        type="number"
                        min={0}
                        step={0.01}
                        className="champ-controle"
                        value={editCat.tarif_base_heure_htg || ""}
                        onChange={(e) =>
                          setEditCat({
                            ...editCat,
                            tarif_base_heure_htg: e.target.value || null,
                          })
                        }
                      />
                    </div>
                  </div>
                  <div className="page-form-actions">
                    <button
                      type="button"
                      className="bouton bouton-contour"
                      onClick={() => setEditCat(null)}
                    >
                      <X size={16} aria-hidden="true" />
                      Annuler
                    </button>
                    <button type="submit" className="bouton bouton-primaire">
                      <Check size={16} aria-hidden="true" />
                      Enregistrer
                    </button>
                  </div>
                </form>
              )}

              <div className="grille-2">
                <div className="carte">
                  <h2 className="section-titre">Catégories</h2>
                  {categories.length === 0 ? (
                    <EtatVide message="Aucune catégorie." />
                  ) : (
                    <>
                      {/* Desktop */}
                      <div className="tableau-conteneur vue-tableau">
                        <table className="tableau-pro">
                          <thead>
                            <tr>
                              <th>Catégorie</th>
                              <th>Capacité</th>
                              <th>Tarif de base</th>
                              {peutGerer && <th className="text-right">Action</th>}
                            </tr>
                          </thead>
                          <tbody>
                            {categories.map((c) => (
                              <tr key={c.id}>
                                <td>
                                  <div className="cellule-utilisateur">
                                    <div
                                      className="avatar-initiales"
                                      aria-hidden="true"
                                    >
                                      {initiales(c.nom)}
                                    </div>
                                    <div>
                                      <strong>{c.nom}</strong>
                                      <span className="sous-texte">
                                        <code>{c.code}</code>
                                      </span>
                                    </div>
                                  </div>
                                </td>
                                <td>{c.capacite_max}</td>
                                <td>{formaterHTG(c.tarif_base_htg)}</td>
                                {peutGerer && (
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
                                          className="bouton bouton-contour bouton-icone"
                                          onClick={() => setEditCat(c)}
                                          aria-label={`Modifier catégorie ${c.nom}`}
                                          data-tooltip="Modifier"
                                          data-icone-appliquee="true"
                                        >
                                          <Pencil size={16} aria-hidden="true" />
                                          <span className="sr-only">Modifier</span>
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
                      <div className="vue-cartes vue-cartes-categories">
                        {categories.map((c) => (
                          <article key={c.id} className="carte-item-pro">
                            <div className="carte-item-haut">
                              <div className="cellule-utilisateur">
                                <div
                                  className="avatar-initiales"
                                  aria-hidden="true"
                                >
                                  {initiales(c.nom)}
                                </div>
                                <div>
                                  <strong>{c.nom}</strong>
                                  <span className="sous-texte">
                                    <code>{c.code}</code>
                                  </span>
                                </div>
                              </div>
                            </div>
                            <div className="carte-item-infos">
                              <div className="info-item">
                                <span className="info-item-label">Capacité</span>
                                <span className="info-item-valeur">
                                  {c.capacite_max} pers.
                                </span>
                              </div>
                              <div className="info-item">
                                <span className="info-item-label">Tarif base</span>
                                <span className="info-item-valeur info-item-total">
                                  {formaterHTG(c.tarif_base_htg)}
                                </span>
                              </div>
                              <div className="info-item">
                                <span className="info-item-label">Tarif / heure</span>
                                <span className="info-item-valeur">
                                  {c.tarif_base_heure_htg
                                    ? formaterHTG(c.tarif_base_heure_htg)
                                    : "Non configuré"}
                                </span>
                              </div>
                            </div>
                            {peutGerer && (
                              <div className="carte-item-bas">
                                <div className="actions-ligne">
                                  <button
                                    type="button"
                                    className="bouton bouton-contour bouton-icone"
                                    onClick={() => setEditCat(c)}
                                    aria-label={`Modifier catégorie ${c.nom}`}
                                    data-tooltip="Modifier"
                                    data-icone-appliquee="true"
                                  >
                                    <Pencil size={16} aria-hidden="true" />
                                    <span className="sr-only">Modifier</span>
                                  </button>
                                </div>
                              </div>
                            )}
                          </article>
                        ))}
                      </div>
                    </>
                  )}
                </div>

                {peutGerer && (
                  <form onSubmit={creerCategorie} className="carte">
                    <h2 className="section-titre">Nouvelle catégorie</h2>
                    <p className="texte-muet">
                      Le code sera généré automatiquement.
                    </p>
                    <div className="champ-groupe">
                      <label htmlFor="cat-nom">
                        Nom <span className="obligatoire">*</span>
                      </label>
                      <input
                        id="cat-nom"
                        className="champ-controle"
                        value={catNom}
                        onChange={(e) => setCatNom(e.target.value)}
                        required
                        placeholder="Ex. : Standard, Suite…"
                      />
                    </div>
                    <div className="champ-groupe">
                      <label htmlFor="cat-cap">
                        Capacité max <span className="obligatoire">*</span>
                      </label>
                      <input
                        id="cat-cap"
                        type="number"
                        min={1}
                        max={20}
                        step={1}
                        className="champ-controle"
                        value={catCap}
                        onChange={(e) => setCatCap(Number(e.target.value))}
                        required
                      />
                    </div>
                    <div className="champ-groupe">
                      <label htmlFor="cat-tarif">
                        Tarif de base (HTG){" "}
                        <span className="obligatoire">*</span>
                      </label>
                      <input
                        id="cat-tarif"
                        type="number"
                        min={0}
                        step={0.01}
                        className="champ-controle"
                        value={catTarif}
                        onChange={(e) => setCatTarif(e.target.value)}
                        required
                      />
                    </div>
                    <div className="champ-groupe">
                      <label htmlFor="cat-tarif-heure">
                        Tarif de base par heure (HTG)
                      </label>
                      <input
                        id="cat-tarif-heure"
                        type="number"
                        min={0}
                        step={0.01}
                        className="champ-controle"
                        value={catTarifHeure}
                        onChange={(e) => setCatTarifHeure(e.target.value)}
                      />
                    </div>
                    <button type="submit" className="bouton bouton-primaire">
                      <Plus size={16} aria-hidden="true" />
                      Créer la catégorie
                    </button>
                  </form>
                )}
              </div>
            </>
          )}

          {/* ============================================================
              ONGLET ÉQUIPEMENTS
              ============================================================ */}
          {onglet === "equipements" && (
            <div className="grille-2">
              <div className="carte">
                <h2 className="section-titre">Équipements</h2>
                {equipements.length === 0 ? (
                  <EtatVide message="Aucun équipement enregistré." />
                ) : (
                  <>
                    {/* Desktop */}
                    <div className="tableau-conteneur vue-tableau">
                      <table className="tableau-pro">
                        <thead>
                          <tr>
                            <th>Équipement</th>
                            <th>Publiable</th>
                          </tr>
                        </thead>
                        <tbody>
                          {equipements.map((eq) => (
                            <tr key={eq.id}>
                              <td>
                                <div className="cellule-utilisateur">
                                  <div
                                    className="avatar-initiales"
                                    aria-hidden="true"
                                  >
                                    {initiales(eq.nom)}
                                  </div>
                                  <div>
                                    <strong>{eq.nom}</strong>
                                    <span className="sous-texte">
                                      <code>{eq.code}</code>
                                    </span>
                                  </div>
                                </div>
                              </td>
                              <td>
                                <BadgeStatut
                                  statut={eq.publiable ? "PUBLIE" : "INACTIF"}
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile */}
                    <div className="vue-cartes vue-cartes-equipements">
                      {equipements.map((eq) => (
                        <article key={eq.id} className="carte-item-pro">
                          <div className="carte-item-haut">
                            <div className="cellule-utilisateur">
                              <div
                                className="avatar-initiales"
                                aria-hidden="true"
                              >
                                {initiales(eq.nom)}
                              </div>
                              <div>
                                <strong>{eq.nom}</strong>
                                <span className="sous-texte">
                                  <code>{eq.code}</code>
                                </span>
                              </div>
                            </div>
                            <BadgeStatut
                              statut={eq.publiable ? "PUBLIE" : "INACTIF"}
                            />
                          </div>
                        </article>
                      ))}
                    </div>
                  </>
                )}

                {peutGerer && chambres.length > 0 && equipements.length > 0 && (
                  <form onSubmit={associerEquipement} className="sous-formulaire">
                    <h3 className="sous-formulaire-titre">
                      Associer à une chambre
                    </h3>
                    <div className="grille-2">
                      <div className="champ-groupe">
                        <label htmlFor="assoc-ch">Chambre</label>
                        <select
                          id="assoc-ch"
                          className="champ-controle"
                          value={assocChId}
                          onChange={(e) => setAssocChId(e.target.value)}
                        >
                          {chambres.map((c) => (
                            <option key={c.id} value={c.id}>
                              Chambre {c.numero}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="champ-groupe">
                        <label htmlFor="assoc-eq">Équipement</label>
                        <select
                          id="assoc-eq"
                          className="champ-controle"
                          value={assocEqId}
                          onChange={(e) => setAssocEqId(e.target.value)}
                        >
                          {equipements.map((eq) => (
                            <option key={eq.id} value={eq.id}>
                              {eq.nom}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <button type="submit" className="bouton bouton-primaire">
                      <Check size={16} aria-hidden="true" />
                      Associer
                    </button>
                  </form>
                )}
              </div>

              {peutGerer && (
                <form onSubmit={creerEquipement} className="carte">
                  <h2 className="section-titre">Nouvel équipement</h2>
                  <p className="texte-muet">
                    Le code sera généré automatiquement.
                  </p>
                  <div className="champ-groupe">
                    <label htmlFor="eq-nom">
                      Nom <span className="obligatoire">*</span>
                    </label>
                    <input
                      id="eq-nom"
                      className="champ-controle"
                      value={eqNom}
                      onChange={(e) => setEqNom(e.target.value)}
                      required
                      placeholder="Ex. : Climatisation, TV…"
                    />
                  </div>
                  <div className="champ-groupe">
                    <label htmlFor="eq-desc">Description</label>
                    <input
                      id="eq-desc"
                      className="champ-controle"
                      value={eqDesc}
                      onChange={(e) => setEqDesc(e.target.value)}
                      placeholder="Description facultative…"
                    />
                  </div>
                  <button type="submit" className="bouton bouton-primaire">
                    <Plus size={16} aria-hidden="true" />
                    Créer l'équipement
                  </button>
                </form>
              )}
            </div>
          )}

          {/* ============================================================
              ONGLET TARIFS
              ============================================================ */}
          {onglet === "tarifs" && (
            <div className="grille-2">
              <div className="carte">
                <h2 className="section-titre">Tarifs configurés</h2>
                {tarifs.length === 0 ? (
                  <EtatVide message="Aucun tarif configuré." />
                ) : (
                  <>
                    {/* Desktop */}
                    <div className="tableau-conteneur vue-tableau">
                      <table className="tableau-pro">
                        <thead>
                          <tr>
                            <th>Tarif</th>
                            <th>Période</th>
                            <th>Prix / nuit</th>
                            <th>Statut</th>
                            {peutGerer && <th className="text-right">Action</th>}
                          </tr>
                        </thead>
                        <tbody>
                          {tarifs.map((t) => (
                            <tr key={t.id}>
                              <td>
                                <strong>{t.nom}</strong>
                              </td>
                              <td>
                                {formaterDate(t.date_debut)} →{" "}
                                {formaterDate(t.date_fin)}
                              </td>
                              <td>{formaterHTG(t.prix_nuit_htg)}</td>
                              <td>
                                <BadgeStatut
                                  statut={t.actif ? "ACTIF" : "INACTIF"}
                                />
                              </td>
                              {peutGerer && (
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
                                        onClick={() => togglerTarif(t)}
                                        aria-label={
                                          t.actif
                                            ? "Désactiver le tarif"
                                            : "Activer le tarif"
                                        }
                                        data-tooltip={
                                          t.actif ? "Désactiver" : "Activer"
                                        }
                                        data-icone-appliquee="true"
                                      >
                                        {t.actif ? (
                                          <Ban size={16} aria-hidden="true" />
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
                    <div className="vue-cartes vue-cartes-tarifs">
                      {tarifs.map((t) => (
                        <article key={t.id} className="carte-item-pro">
                          <div className="carte-item-haut">
                            <div>
                              <strong>{t.nom}</strong>
                              <span className="sous-texte">
                                {formaterDate(t.date_debut)} →{" "}
                                {formaterDate(t.date_fin)}
                              </span>
                            </div>
                            <BadgeStatut
                              statut={t.actif ? "ACTIF" : "INACTIF"}
                            />
                          </div>
                          <div className="carte-item-infos">
                            <div className="info-item">
                              <span className="info-item-label">
                                Prix / nuit
                              </span>
                              <span className="info-item-valeur info-item-total">
                                {formaterHTG(t.prix_nuit_htg)}
                              </span>
                            </div>
                          </div>
                          {peutGerer && (
                            <div className="carte-item-bas">
                              <div className="actions-ligne">
                                <button
                                  type="button"
                                  className={`bouton bouton-icone ${
                                    t.actif
                                      ? "bouton-danger"
                                      : "bouton-primaire"
                                  }`}
                                  onClick={() => togglerTarif(t)}
                                  aria-label={
                                    t.actif
                                      ? "Désactiver le tarif"
                                      : "Activer le tarif"
                                  }
                                  data-tooltip={
                                    t.actif ? "Désactiver" : "Activer"
                                  }
                                  data-icone-appliquee="true"
                                >
                                  {t.actif ? (
                                    <Ban size={16} aria-hidden="true" />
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
                )}
              </div>

              {peutGerer && (
                <form onSubmit={creerTarif} className="carte">
                  <h2 className="section-titre">Nouveau tarif</h2>
                  <div className="champ-groupe">
                    <label htmlFor="tarif-cat">
                      Catégorie <span className="obligatoire">*</span>
                    </label>
                    <select
                      id="tarif-cat"
                      className="champ-controle"
                      value={tarifCatId}
                      onChange={(e) => setTarifCatId(e.target.value)}
                      required
                    >
                      <option value="">Choisir une catégorie</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nom}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="champ-groupe">
                    <label htmlFor="tarif-nom">
                      Nom <span className="obligatoire">*</span>
                    </label>
                    <input
                      id="tarif-nom"
                      className="champ-controle"
                      value={tarifNom}
                      onChange={(e) => setTarifNom(e.target.value)}
                      required
                      placeholder="Ex. : Haute saison"
                    />
                  </div>
                  <div className="grille-2">
                    <div className="champ-groupe">
                      <label htmlFor="tarif-deb">
                        Date début <span className="obligatoire">*</span>
                      </label>
                      <input
                        id="tarif-deb"
                        type="date"
                        className="champ-controle"
                        value={tarifDeb}
                        onChange={(e) => setTarifDeb(e.target.value)}
                        required
                      />
                    </div>
                    <div className="champ-groupe">
                      <label htmlFor="tarif-fin">
                        Date fin <span className="obligatoire">*</span>
                      </label>
                      <input
                        id="tarif-fin"
                        type="date"
                        className="champ-controle"
                        value={tarifFin}
                        onChange={(e) => setTarifFin(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  <div className="champ-groupe">
                    <label htmlFor="tarif-prix">
                      Prix par nuit (HTG){" "}
                      <span className="obligatoire">*</span>
                    </label>
                    <input
                      id="tarif-prix"
                      type="number"
                      min={0}
                      step={0.01}
                      className="champ-controle"
                      value={tarifPrix}
                      onChange={(e) => setTarifPrix(e.target.value)}
                      required
                    />
                  </div>
                  <button type="submit" className="bouton bouton-primaire">
                    <Plus size={16} aria-hidden="true" />
                    Ajouter le tarif
                  </button>
                </form>
              )}
            </div>
          )}

          {/* ============================================================
              ONGLET BLOCAGES
              ============================================================ */}
          {onglet === "blocages" && (
            <div className="grille-2">
              <div className="carte">
                <h2 className="section-titre">Blocages enregistrés</h2>
                {blocages.length === 0 ? (
                  <EtatVide message="Aucun blocage enregistré." />
                ) : (
                  <>
                    {/* Desktop */}
                    <div className="tableau-conteneur vue-tableau">
                      <table className="tableau-pro">
                        <thead>
                          <tr>
                            <th>Chambre</th>
                            <th>Période</th>
                            <th>Motif</th>
                            <th>Statut</th>
                            <th className="text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {blocages.map((b) => {
                            const ch = chambres.find(
                              (c) => c.id === b.id_chambre
                            );
                            return (
                              <tr key={b.id}>
                                <td>
                                  <strong>
                                    {ch?.numero || b.id_chambre.slice(0, 6)}
                                  </strong>
                                </td>
                                <td>
                                  {formaterDate(b.date_debut)} →{" "}
                                  {formaterDate(b.date_fin)}
                                </td>
                                <td>{b.motif}</td>
                                <td>
                                  <BadgeStatut
                                    statut={b.actif ? "ACTIF" : "INACTIF"}
                                  />
                                </td>
                                <td className="text-right">
                                  <div
                                    style={{
                                      display: "flex",
                                      justifyContent: "flex-end",
                                    }}
                                  >
                                    {b.actif && peutGerer && (
                                      <div className="actions-ligne">
                                        <button
                                          type="button"
                                          className="bouton bouton-contour bouton-icone"
                                          onClick={() => leverBlocage(b)}
                                          aria-label="Lever le blocage"
                                          data-tooltip="Lever"
                                          data-icone-appliquee="true"
                                        >
                                          <X size={16} aria-hidden="true" />
                                          <span className="sr-only">Lever</span>
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile */}
                    <div className="vue-cartes vue-cartes-blocages">
                      {blocages.map((b) => {
                        const ch = chambres.find(
                          (c) => c.id === b.id_chambre
                        );
                        return (
                          <article key={b.id} className="carte-item-pro">
                            <div className="carte-item-haut">
                              <div className="cellule-utilisateur">
                                <div
                                  className="avatar-initiales"
                                  aria-hidden="true"
                                >
                                  {(ch?.numero || "??").slice(0, 3)}
                                </div>
                                <div>
                                  <strong>
                                    Chambre{" "}
                                    {ch?.numero ||
                                      b.id_chambre.slice(0, 6)}
                                  </strong>
                                  <span className="sous-texte">
                                    {formaterDate(b.date_debut)} →{" "}
                                    {formaterDate(b.date_fin)}
                                  </span>
                                </div>
                              </div>
                              <BadgeStatut
                                statut={b.actif ? "ACTIF" : "INACTIF"}
                              />
                            </div>
                            <p className="carte-item-description">
                              <strong>Motif :</strong> {b.motif}
                            </p>
                            {b.actif && peutGerer && (
                              <div className="carte-item-bas">
                                <div className="actions-ligne">
                                  <button
                                    type="button"
                                    className="bouton bouton-contour bouton-icone"
                                    onClick={() => leverBlocage(b)}
                                    aria-label="Lever le blocage"
                                    data-tooltip="Lever"
                                    data-icone-appliquee="true"
                                  >
                                    <X size={16} aria-hidden="true" />
                                    <span className="sr-only">Lever</span>
                                  </button>
                                </div>
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>

              {peutGerer && (
                <form onSubmit={creerBlocage} className="carte">
                  <h2 className="section-titre">
                    Bloquer une chambre temporairement
                  </h2>
                  <div className="champ-groupe">
                    <label htmlFor="bloc-ch">
                      Chambre <span className="obligatoire">*</span>
                    </label>
                    <select
                      id="bloc-ch"
                      className="champ-controle"
                      value={blocChId}
                      onChange={(e) => setBlocChId(e.target.value)}
                      required
                    >
                      <option value="">Choisir une chambre</option>
                      {chambres.map((c) => (
                        <option key={c.id} value={c.id}>
                          Chambre {c.numero}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grille-2">
                    <div className="champ-groupe">
                      <label htmlFor="bloc-deb">
                        Date début <span className="obligatoire">*</span>
                      </label>
                      <input
                        id="bloc-deb"
                        type="date"
                        className="champ-controle"
                        value={blocDeb}
                        onChange={(e) => setBlocDeb(e.target.value)}
                        required
                      />
                    </div>
                    <div className="champ-groupe">
                      <label htmlFor="bloc-fin">
                        Date fin <span className="obligatoire">*</span>
                      </label>
                      <input
                        id="bloc-fin"
                        type="date"
                        className="champ-controle"
                        value={blocFin}
                        onChange={(e) => setBlocFin(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  <div className="champ-groupe">
                    <label htmlFor="bloc-motif">
                      Motif <span className="obligatoire">*</span>
                    </label>
                    <input
                      id="bloc-motif"
                      className="champ-controle"
                      value={blocMotif}
                      onChange={(e) => setBlocMotif(e.target.value)}
                      required
                      placeholder="Ex. : Rénovation, Maintenance…"
                    />
                  </div>
                  <button type="submit" className="bouton bouton-primaire">
                    <Plus size={16} aria-hidden="true" />
                    Enregistrer le blocage
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}