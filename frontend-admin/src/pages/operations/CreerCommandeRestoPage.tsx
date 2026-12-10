import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, ShoppingBag, X } from "lucide-react";
import { apiRequete, formaterHTG } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import { BanniereErreur, EtatVide } from "../../components/Etats";
import { ProduitResto } from "./_types";

export function CreerCommandeRestoPage() {
  const { etablissementActif } = utiliserAuth();
  const navigate = useNavigate();

  const [produits, setProduits] = useState<ProduitResto[]>([]);
  const [produitId, setProduitId] = useState("");
  const [quantite, setQuantite] = useState("1");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!etablissementActif) return;
    apiRequete<ProduitResto[]>(
      `/admin/etablissements/${etablissementActif.id}/operations/restauration/produits`
    )
      .then((res) => {
        setProduits(res);
        if (res.length > 0) setProduitId(res[0].id);
      })
      .catch((e) => setErreur((e as Error).message));
  }, [etablissementActif]);

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif || !produitId) return;
    setEnCours(true);
    setErreur(null);
    try {
      await apiRequete(
        `/admin/etablissements/${etablissementActif.id}/operations/restauration/commandes`,
        {
          method: "POST",
          body: JSON.stringify({
            lignes: [{ id_produit: produitId, quantite }],
          }),
        }
      );
      navigate("/operations?onglet=restauration", {
        replace: true,
        state: { message: "Commande enregistrée." },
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

  const produitChoisi = produits.find((p) => p.id === produitId);
  const total =
    produitChoisi && Number(quantite)
      ? Number(produitChoisi.prix_htg) * Number(quantite)
      : 0;

  return (
    <div>
      <PageHeader
        titre="Nouvelle commande de restauration"
        description={`Restauration · ${etablissementActif.nom}`}
        icone={<ShoppingBag />}
        retourVers="/operations?onglet=restauration"
        retourLibelle="Retour à la restauration"
        filAriane={[
          { label: "Opérations", to: "/operations?onglet=restauration" },
          { label: "Nouvelle commande" },
        ]}
      />

      <BanniereErreur message={erreur} />

      {produits.length === 0 ? (
        <EtatVide message="Aucun produit au menu. Créez d'abord un produit." />
      ) : (
        <form onSubmit={soumettre} className="carte form-carte">
          <div className="grille-2">
            <div className="champ-groupe">
              <label htmlFor="cmd-prod">
                Produit <span className="obligatoire">*</span>
              </label>
              <select
                id="cmd-prod"
                className="champ-controle"
                value={produitId}
                onChange={(e) => setProduitId(e.target.value)}
                required
              >
                {produits.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nom} — {formaterHTG(p.prix_htg)}
                  </option>
                ))}
              </select>
            </div>
            <div className="champ-groupe">
              <label htmlFor="cmd-qte">
                Quantité <span className="obligatoire">*</span>
              </label>
              <input
                id="cmd-qte"
                type="number"
                min="1"
                step="1"
                className="champ-controle"
                value={quantite}
                onChange={(e) => setQuantite(e.target.value)}
                required
              />
            </div>
          </div>

          {produitChoisi && (
            <div className="recap-total">
              <span className="recap-total-label">
                Total de la commande ({quantite} ×{" "}
                {formaterHTG(produitChoisi.prix_htg)})
              </span>
              <span className="recap-total-valeur">
                {total.toLocaleString("fr-FR", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}{" "}
                HTG
              </span>
            </div>
          )}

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
              disabled={enCours || !produitId}
            >
              <Check size={16} aria-hidden="true" />
              {enCours ? "Enregistrement…" : "Enregistrer la commande"}
            </button>
          </footer>
        </form>
      )}
    </div>
  );
}