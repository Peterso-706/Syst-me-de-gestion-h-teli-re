import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, PackagePlus, X } from "lucide-react";
import { apiRequete } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import { BanniereErreur } from "../../components/Etats";

export function CreerArticlePage() {
  const { etablissementActif } = utiliserAuth();
  const navigate = useNavigate();

  const [nom, setNom] = useState("");
  const [unite, setUnite] = useState("unité");
  const [quantite, setQuantite] = useState("10");
  const [seuil, setSeuil] = useState("5");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif) return;
    setEnCours(true);
    setErreur(null);
    try {
      await apiRequete(
        `/admin/etablissements/${etablissementActif.id}/operations/stocks/articles`,
        {
          method: "POST",
          body: JSON.stringify({
            nom,
            categorie: "Général",
            unite,
            quantite_actuelle: quantite,
            seuil_alerte: seuil,
          }),
        }
      );
      navigate("/operations?onglet=stocks", {
        replace: true,
        state: { message: "Article ajouté au stock." },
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
        titre="Ajouter un article au stock"
        description={`Stocks · ${etablissementActif.nom}`}
        icone={<PackagePlus />}
        retourVers="/operations?onglet=stocks"
        retourLibelle="Retour aux stocks"
        filAriane={[
          { label: "Opérations", to: "/operations?onglet=stocks" },
          { label: "Nouvel article" },
        ]}
      />

      <BanniereErreur message={erreur} />

      <form onSubmit={soumettre} className="carte form-carte">
        <div className="grille-2">
          <div className="champ-groupe">
            <label htmlFor="art-nom">
              Nom de l'article <span className="obligatoire">*</span>
            </label>
            <input
              id="art-nom"
              className="champ-controle"
              value={nom}
              onChange={(e) => setNom(e.target.value)}
              required
              placeholder="Ex. : Draps, Serviettes, Savon…"
            />
          </div>
          <div className="champ-groupe">
            <label htmlFor="art-unite">
              Unité <span className="obligatoire">*</span>
            </label>
            <input
              id="art-unite"
              className="champ-controle"
              value={unite}
              onChange={(e) => setUnite(e.target.value)}
              required
              placeholder="unité, kg, L…"
            />
          </div>
          <div className="champ-groupe">
            <label htmlFor="art-qte">
              Quantité initiale <span className="obligatoire">*</span>
            </label>
            <input
              id="art-qte"
              type="number"
              step="0.01"
              min="0"
              className="champ-controle"
              value={quantite}
              onChange={(e) => setQuantite(e.target.value)}
              required
            />
          </div>
          <div className="champ-groupe">
            <label htmlFor="art-seuil">
              Seuil d'alerte <span className="obligatoire">*</span>
            </label>
            <input
              id="art-seuil"
              type="number"
              step="0.01"
              min="0"
              className="champ-controle"
              value={seuil}
              onChange={(e) => setSeuil(e.target.value)}
              required
            />
            <small className="champ-aide">
              Vous serez alerté quand le stock descendra sous ce seuil.
            </small>
          </div>
        </div>

        <footer className="page-form-actions">
          <Link
            to="/operations?onglet=stocks"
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
            {enCours ? "Enregistrement…" : "Ajouter l'article"}
          </button>
        </footer>
      </form>
    </div>
  );
}