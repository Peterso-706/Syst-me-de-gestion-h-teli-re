import { FormEvent, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Check, Lock, X } from "lucide-react";
import { apiRequete } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import { BanniereErreur } from "../../components/Etats";

export function CloturerCaissePage() {
  const { id } = useParams<{ id: string }>();
  const { etablissementActif } = utiliserAuth();
  const navigate = useNavigate();

  const [compte, setCompte] = useState("");
  const [commentaire, setCommentaire] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif || !id) return;
    setEnCours(true);
    setErreur(null);
    try {
      await apiRequete(
        `/admin/etablissements/${etablissementActif.id}/finances/caisses/${id}/cloturer`,
        {
          method: "POST",
          body: JSON.stringify({
            montant_compte_htg: compte,
            commentaire_ecart: commentaire || undefined,
          }),
        }
      );
      navigate("/finances?onglet=caisses", {
        state: { message: "Clôture soumise pour validation." },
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
        titre="Clôturer la caisse"
        description={`Caisse · ${etablissementActif?.nom || ""}`}
        icone={<Lock />}
        retourVers={urlRetour}
        retourLibelle="Retour à la caisse"
        filAriane={[
          { label: "Finances", to: "/finances?onglet=caisses" },
          { label: "Caisse", to: urlRetour },
          { label: "Clôture" },
        ]}
      />

      <BanniereErreur message={erreur} />

      <form onSubmit={soumettre} className="carte form-carte">
        <div className="champ-groupe">
          <label htmlFor="clo-compte">
            Montant physique compté (HTG){" "}
            <span className="obligatoire">*</span>
          </label>
          <input
            id="clo-compte"
            type="number"
            step="0.01"
            min="0"
            className="champ-controle"
            value={compte}
            onChange={(e) => setCompte(e.target.value)}
            required
          />
          <small className="champ-aide">
            Montant réellement compté en caisse à la clôture.
          </small>
        </div>

        <div className="champ-groupe">
          <label htmlFor="clo-comm">Commentaire sur l'écart (optionnel)</label>
          <textarea
            id="clo-comm"
            className="champ-controle"
            rows={3}
            value={commentaire}
            onChange={(e) => setCommentaire(e.target.value)}
            placeholder="Expliquez l'écart s'il y en a un…"
          />
        </div>

        <div className="alerte alerte-info" role="status">
          Après la clôture, un responsable devra valider la clôture. Aucun
          mouvement ne sera possible tant que la clôture n'est pas validée.
        </div>

        <footer className="page-form-actions">
          <Link to={urlRetour} className="bouton bouton-contour">
            <X size={16} aria-hidden="true" />
            Annuler
          </Link>
          <button
            type="submit"
            className="bouton bouton-danger"
            disabled={enCours}
          >
            <Check size={16} aria-hidden="true" />
            {enCours ? "Clôture en cours…" : "Confirmer la clôture"}
          </button>
        </footer>
      </form>
    </div>
  );
}