import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, Plus, Wallet, X } from "lucide-react";
import { apiRequete } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import { BanniereErreur } from "../../components/Etats";

export function CreerCaissePage() {
  const { etablissementActif } = utiliserAuth();
  const navigate = useNavigate();

  const [nom, setNom] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif) return;
    setEnCours(true);
    setErreur(null);
    try {
      const res = await apiRequete<{ id: string }>(
        `/admin/etablissements/${etablissementActif.id}/finances/caisses`,
        {
          method: "POST",
          body: JSON.stringify({ nom }),
        }
      );
      navigate(
        res?.id ? `/finances/caisses/${res.id}` : "/finances?onglet=caisses",
        { state: { message: "Caisse créée avec succès." } }
      );
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div>
      <PageHeader
        titre="Créer une caisse"
        description={`Caisses · ${etablissementActif?.nom || ""}`}
        icone={<Wallet />}
        retourVers="/finances?onglet=caisses"
        retourLibelle="Liste des caisses"
        filAriane={[
          { label: "Finances", to: "/finances?onglet=caisses" },
          { label: "Nouvelle caisse" },
        ]}
      />

      <BanniereErreur message={erreur} />

      <form onSubmit={soumettre} className="carte form-carte">
        <div className="champ-groupe">
          <label htmlFor="caisse-nom">
            Nom de la caisse <span className="obligatoire">*</span>
          </label>
          <input
            id="caisse-nom"
            className="champ-controle"
            placeholder="Ex. : Caisse Réception Principale"
            value={nom}
            onChange={(e) => setNom(e.target.value)}
            required
            autoComplete="off"
          />
        </div>

        <div className="alerte alerte-info" role="status">
          Le code de la caisse sera généré automatiquement.
        </div>

        <footer className="page-form-actions">
          <Link
            to="/finances?onglet=caisses"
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
            <Plus size={16} aria-hidden="true" />
            {enCours ? "Création…" : "Créer la caisse"}
          </button>
        </footer>
      </form>
    </div>
  );
}