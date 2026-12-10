import { FormEvent, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Check, LockOpen, X } from "lucide-react";
import { apiRequete } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import { BanniereErreur } from "../../components/Etats";

export function OuvrirCaissePage() {
  const { id } = useParams<{ id: string }>();
  const { etablissementActif } = utiliserAuth();
  const navigate = useNavigate();

  const [fond, setFond] = useState("0.00");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif || !id) return;
    setEnCours(true);
    setErreur(null);
    try {
      await apiRequete(
        `/admin/etablissements/${etablissementActif.id}/finances/caisses/${id}/ouvrir`,
        {
          method: "POST",
          body: JSON.stringify({ solde_ouverture_htg: fond }),
        }
      );
      navigate(`/finances/caisses/${id}`, {
        state: { message: "Caisse ouverte avec succès." },
      });
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setEnCours(false);
    }
  }

  const urlRetour = id ? `/finances/caisses/${id}` : "/finances?onglet=caisses";

  return (
    <div>
      <PageHeader
        titre="Ouvrir la caisse"
        description={`Caisse · ${etablissementActif?.nom || ""}`}
        icone={<LockOpen />}
        retourVers={urlRetour}
        retourLibelle="Retour à la caisse"
        filAriane={[
          { label: "Finances", to: "/finances?onglet=caisses" },
          { label: "Caisse", to: urlRetour },
          { label: "Ouvrir" },
        ]}
      />

      <BanniereErreur message={erreur} />

      <form onSubmit={soumettre} className="carte form-carte">
        <div className="champ-groupe">
          <label htmlFor="ouv-fond">
            Fond de caisse d'ouverture (HTG){" "}
            <span className="obligatoire">*</span>
          </label>
          <input
            id="ouv-fond"
            type="number"
            step="0.01"
            min="0"
            className="champ-controle"
            value={fond}
            onChange={(e) => setFond(e.target.value)}
            required
          />
          <small className="champ-aide">
            Montant physique présent dans la caisse à l'ouverture.
          </small>
        </div>

        <footer className="page-form-actions">
          <Link to={urlRetour} className="bouton bouton-contour">
            <X size={16} aria-hidden="true" />
            Annuler
          </Link>
          <button
            type="submit"
            className="bouton bouton-primaire"
            disabled={enCours}
          >
            <Check size={16} aria-hidden="true" />
            {enCours ? "Ouverture…" : "Confirmer l'ouverture"}
          </button>
        </footer>
      </form>
    </div>
  );
}