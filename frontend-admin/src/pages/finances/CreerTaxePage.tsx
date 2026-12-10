import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, Percent, X } from "lucide-react";
import { apiRequete } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import { BanniereErreur } from "../../components/Etats";

export function CreerTaxePage() {
  const { etablissementActif } = utiliserAuth();
  const navigate = useNavigate();

  const [nom, setNom] = useState("");
  const [taux, setTaux] = useState("0.1000");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif) return;
    setEnCours(true);
    setErreur(null);
    try {
      await apiRequete(
        `/admin/etablissements/${etablissementActif.id}/factures/taxes`,
        {
          method: "POST",
          body: JSON.stringify({ nom, taux }),
        }
      );
      navigate("/finances?onglet=fiscalite", {
        state: { message: "Taxe créée avec succès." },
      });
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setEnCours(false);
    }
  }

  const tauxAffiche = Number(taux) || 0;

  return (
    <div>
      <PageHeader
        titre="Configurer une taxe"
        description={`Fiscalité · ${etablissementActif?.nom || ""}`}
        icone={<Percent />}
        retourVers="/finances?onglet=fiscalite"
        retourLibelle="Fiscalité"
        filAriane={[
          { label: "Finances", to: "/finances?onglet=fiscalite" },
          { label: "Nouvelle taxe" },
        ]}
      />

      <BanniereErreur message={erreur} />

      <form onSubmit={soumettre} className="carte form-carte">
        <div className="champ-groupe">
          <label htmlFor="taxe-nom">
            Nom de la taxe <span className="obligatoire">*</span>
          </label>
          <input
            id="taxe-nom"
            className="champ-controle"
            value={nom}
            onChange={(e) => setNom(e.target.value)}
            required
            placeholder="Ex. : TCA, Taxe de séjour…"
          />
        </div>

        <div className="champ-groupe">
          <label htmlFor="taxe-taux">
            Taux décimal (ex. : 0.1000 = 10 %){" "}
            <span className="obligatoire">*</span>
          </label>
          <input
            id="taxe-taux"
            type="number"
            step="0.0001"
            min="0"
            max="1"
            className="champ-controle"
            value={taux}
            onChange={(e) => setTaux(e.target.value)}
            required
          />
          <small className="champ-aide">
            Équivalent : {(tauxAffiche * 100).toFixed(2)} %
          </small>
        </div>

        <footer className="page-form-actions">
          <Link
            to="/finances?onglet=fiscalite"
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
            {enCours ? "Enregistrement…" : "Ajouter la taxe"}
          </button>
        </footer>
      </form>
    </div>
  );
}