import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BedDouble, Check, X } from "lucide-react";
import { apiRequete } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import { BanniereErreur, EtatVide } from "../../components/Etats";
import { Categorie, Chambre } from "./_types";

export function CreerPage() {
  const { etablissementActif, aPermission } = utiliserAuth();
  const navigate = useNavigate();

  const peutGerer = aPermission("chambre.gerer");

  const [categories, setCategories] = useState<Categorie[]>([]);
  const [idCategorie, setIdCategorie] = useState("");
  const [etage, setEtage] = useState("");
  const [notes, setNotes] = useState("");
  const [chargement, setChargement] = useState(true);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!etablissementActif) return;
    setChargement(true);
    apiRequete<Categorie[]>(
      `/admin/etablissements/${etablissementActif.id}/hebergement/categories`
    )
      .then((cats) => {
        setCategories(cats);
        if (cats[0]) setIdCategorie(cats[0].id);
      })
      .catch((e) => setErreur((e as Error).message))
      .finally(() => setChargement(false));
  }, [etablissementActif]);

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif || !peutGerer) return;
    setEnCours(true);
    setErreur(null);
    try {
      await apiRequete<Chambre>(
        `/admin/etablissements/${etablissementActif.id}/hebergement/chambres`,
        {
          method: "POST",
          body: JSON.stringify({
            id_categorie: idCategorie,
            etage: etage || undefined,
            notes: notes || undefined,
          }),
        }
      );
      navigate("/hebergement", {
        replace: true,
        state: { message: "Chambre créée avec succès." },
      });
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setEnCours(false);
    }
  }

  if (!etablissementActif) {
    return <div className="carte">Aucun établissement sélectionné.</div>;
  }

  if (!peutGerer) {
    return (
      <div>
        <PageHeader
          titre="Ajouter une chambre"
          icone={<BedDouble />}
          retourVers="/hebergement"
        />
        <div className="alerte alerte-erreur">
          Vous ne disposez pas des droits nécessaires pour gérer les chambres.
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        titre="Ajouter une chambre"
        description={`Hébergement · ${etablissementActif.nom}`}
        icone={<BedDouble />}
        retourVers="/hebergement"
        retourLibelle="Retour à l'hébergement"
        filAriane={[
          { label: "Hébergement", to: "/hebergement" },
          { label: "Nouvelle chambre" },
        ]}
      />

      <BanniereErreur message={erreur} />

      {chargement ? (
        <div className="carte">Chargement des catégories…</div>
      ) : categories.length === 0 ? (
        <EtatVide
          message="Aucune catégorie disponible. Créez d'abord une catégorie dans l'onglet Catégories."
          action={
            <Link to="/hebergement" className="bouton bouton-contour">
              Retour à l'hébergement
            </Link>
          }
        />
      ) : (
        <form onSubmit={soumettre} className="carte form-carte">
          <div className="champ-groupe">
            <label htmlFor="chambre-categorie">
              Catégorie <span className="obligatoire">*</span>
            </label>
            <select
              id="chambre-categorie"
              className="champ-controle"
              value={idCategorie}
              onChange={(e) => setIdCategorie(e.target.value)}
              required
            >
              <option value="">Choisir une catégorie</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom} (capacité {c.capacite_max})
                </option>
              ))}
            </select>
          </div>

          <div className="champ-groupe">
            <label htmlFor="chambre-etage">Étage</label>
            <input
              id="chambre-etage"
              className="champ-controle"
              maxLength={20}
              value={etage}
              onChange={(e) => setEtage(e.target.value)}
              placeholder="Ex. : 1, 2, RDC…"
            />
          </div>

          <div className="champ-groupe">
            <label htmlFor="chambre-notes">Notes</label>
            <textarea
              id="chambre-notes"
              className="champ-controle"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notes internes (non visibles publiquement)…"
            />
          </div>

          <div className="alerte alerte-info" role="status">
            Le prochain numéro disponible sera attribué automatiquement à la
            chambre.
          </div>

          <footer className="page-form-actions">
            <Link to="/hebergement" className="bouton bouton-contour">
              <X size={16} aria-hidden="true" />
              Annuler
            </Link>
            <button
              type="submit"
              className="bouton bouton-primaire"
              disabled={enCours || !idCategorie}
            >
              <Check size={16} aria-hidden="true" />
              {enCours ? "Création…" : "Créer la chambre"}
            </button>
          </footer>
        </form>
      )}
    </div>
  );
}