import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeftRight, Check, X } from "lucide-react";
import { apiRequete } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import { BanniereErreur, EtatVide } from "../../components/Etats";
import { ArticleStock } from "./_types";

export function MouvementStockPage() {
  const { etablissementActif } = utiliserAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [articles, setArticles] = useState<ArticleStock[]>([]);
  const [articleId, setArticleId] = useState(searchParams.get("article") || "");
  const [typeMouvement, setTypeMouvement] = useState("ENTREE");
  const [quantite, setQuantite] = useState("5");
  const [motif, setMotif] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!etablissementActif) return;
    apiRequete<ArticleStock[]>(
      `/admin/etablissements/${etablissementActif.id}/operations/stocks/articles`
    )
      .then((res) => {
        setArticles(res);
        if (!articleId && res.length > 0) setArticleId(res[0].id);
      })
      .catch((e) => setErreur((e as Error).message));
  }, [etablissementActif, articleId]);

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif || !articleId) return;
    setEnCours(true);
    setErreur(null);
    try {
      await apiRequete(
        `/admin/etablissements/${etablissementActif.id}/operations/stocks/articles/${articleId}/mouvements`,
        {
          method: "POST",
          body: JSON.stringify({
            type_mouvement: typeMouvement,
            quantite,
            motif,
          }),
        }
      );
      navigate("/operations?onglet=stocks", {
        replace: true,
        state: { message: "Mouvement de stock enregistré." },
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
        titre="Mouvement de stock"
        description={`Stocks · ${etablissementActif.nom}`}
        icone={<ArrowLeftRight />}
        retourVers="/operations?onglet=stocks"
        retourLibelle="Retour aux stocks"
        filAriane={[
          { label: "Opérations", to: "/operations?onglet=stocks" },
          { label: "Mouvement de stock" },
        ]}
      />

      <BanniereErreur message={erreur} />

      {articles.length === 0 ? (
        <EtatVide message="Aucun article en stock. Créez d'abord un article." />
      ) : (
        <form onSubmit={soumettre} className="carte form-carte">
          <div className="grille-2">
            <div className="champ-groupe">
              <label htmlFor="mvt-art">
                Article <span className="obligatoire">*</span>
              </label>
              <select
                id="mvt-art"
                className="champ-controle"
                value={articleId}
                onChange={(e) => setArticleId(e.target.value)}
                required
              >
                {articles.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nom} ({a.quantite_actuelle} {a.unite})
                  </option>
                ))}
              </select>
            </div>
            <div className="champ-groupe">
              <label htmlFor="mvt-type">
                Type de mouvement <span className="obligatoire">*</span>
              </label>
              <select
                id="mvt-type"
                className="champ-controle"
                value={typeMouvement}
                onChange={(e) => setTypeMouvement(e.target.value)}
              >
                <option value="ENTREE">Entrée</option>
                <option value="SORTIE">Sortie</option>
                <option value="AJUSTEMENT">Ajustement</option>
              </select>
            </div>
            <div className="champ-groupe">
              <label htmlFor="mvt-qte">
                Quantité <span className="obligatoire">*</span>
              </label>
              <input
                id="mvt-qte"
                type="number"
                step="0.01"
                min="0.01"
                className="champ-controle"
                value={quantite}
                onChange={(e) => setQuantite(e.target.value)}
                required
              />
            </div>
            <div className="champ-groupe">
              <label htmlFor="mvt-motif">
                Motif <span className="obligatoire">*</span>
              </label>
              <input
                id="mvt-motif"
                className="champ-controle"
                value={motif}
                onChange={(e) => setMotif(e.target.value)}
                required
                placeholder="Ex. : Réception commande, Perte, Inventaire…"
              />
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
              disabled={enCours || !articleId}
            >
              <Check size={16} aria-hidden="true" />
              {enCours ? "Enregistrement…" : "Valider le mouvement"}
            </button>
          </footer>
        </form>
      )}
    </div>
  );
}