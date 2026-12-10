import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, Utensils, X } from "lucide-react";
import { apiRequete } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import { BanniereErreur } from "../../components/Etats";

const CATEGORIES = [
  "Plats",
  "Entrées",
  "Desserts",
  "Boissons",
  "Alcools",
  "Petit-déjeuner",
  "Snacks",
  "Autre",
];

export function CreerProduitRestoPage() {
  const { etablissementActif } = utiliserAuth();
  const navigate = useNavigate();

  const [nom, setNom] = useState("");
  const [categorie, setCategorie] = useState("Plats");
  const [prix, setPrix] = useState("750.00");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif) return;
    setEnCours(true);
    setErreur(null);
    try {
      await apiRequete(
        `/admin/etablissements/${etablissementActif.id}/operations/restauration/produits`,
        {
          method: "POST",
          body: JSON.stringify({ nom, categorie, prix_htg: prix }),
        }
      );
      navigate("/operations?onglet=restauration", {
        replace: true,
        state: { message: "Produit ajouté au menu." },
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

  return (
    <div>
      <PageHeader
        titre="Ajouter un produit au menu"
        description={`Restauration · ${etablissementActif.nom}`}
        icone={<Utensils />}
        retourVers="/operations?onglet=restauration"
        retourLibelle="Retour à la restauration"
        filAriane={[
          { label: "Opérations", to: "/operations?onglet=restauration" },
          { label: "Nouveau produit" },
        ]}
      />

      <BanniereErreur message={erreur} />

      <form onSubmit={soumettre} className="carte form-carte">
        <div className="grille-2">
          <div className="champ-groupe">
            <label htmlFor="prod-nom">
              Nom du produit <span className="obligatoire">*</span>
            </label>
            <input
              id="prod-nom"
              className="champ-controle"
              value={nom}
              onChange={(e) => setNom(e.target.value)}
              required
              placeholder="Ex. : Poulet grillé, Jus d'orange…"
            />
          </div>
          <div className="champ-groupe">
            <label htmlFor="prod-cat">
              Catégorie <span className="obligatoire">*</span>
            </label>
            <select
              id="prod-cat"
              className="champ-controle"
              value={categorie}
              onChange={(e) => setCategorie(e.target.value)}
              required
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="champ-groupe">
            <label htmlFor="prod-prix">
              Prix (HTG) <span className="obligatoire">*</span>
            </label>
            <input
              id="prod-prix"
              type="number"
              step="0.01"
              min="0.01"
              className="champ-controle"
              value={prix}
              onChange={(e) => setPrix(e.target.value)}
              required
            />
          </div>
        </div>

        <footer className="page-form-actions">
          <Link
            to="/operations?onglet=restauration"
            className="bouton bouton-contour"
          >
            <X size={16} aria-hidden="true" />
            Annuler
          </Link>
          <button
            type="submit"
            className="bouton bouton-primaire"
            disabled={enCours}
          >
            <Check size={16} aria-hidden="true" />
            {enCours ? "Ajout…" : "Ajouter au menu"}
          </button>
        </footer>
      </form>
    </div>
  );
}