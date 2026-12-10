import { FormEvent, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Check, ReceiptText, X } from "lucide-react";
import { apiRequete } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import { BanniereErreur } from "../../components/Etats";

export function AvoirFacturePage() {
  const { id } = useParams<{ id: string }>();
  const { etablissementActif } = utiliserAuth();
  const navigate = useNavigate();

  const [montant, setMontant] = useState("");
  const [motif, setMotif] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif || !id) return;
    setEnCours(true);
    setErreur(null);
    try {
      await apiRequete(
        `/admin/etablissements/${etablissementActif.id}/factures/${id}/notes-credit`,
        {
          method: "POST",
          body: JSON.stringify({ motif, montant_htg: montant }),
        }
      );
      navigate(`/finances/factures/${id}`, {
        state: { message: "Note de crédit émise avec succès." },
      });
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setEnCours(false);
    }
  }

  const urlRetour = id ? `/finances/factures/${id}` : "/finances?onglet=factures";

  return (
    <div>
      <PageHeader
        titre="Émettre une note de crédit"
        description={`Facture · ${etablissementActif?.nom || ""}`}
        icone={<ReceiptText />}
        retourVers={urlRetour}
        retourLibelle="Retour à la facture"
        filAriane={[
          { label: "Finances", to: "/finances?onglet=factures" },
          { label: "Facture", to: urlRetour },
          { label: "Note de crédit" },
        ]}
      />

      <BanniereErreur message={erreur} />

      <form onSubmit={soumettre} className="carte form-carte">
        <div className="champ-groupe">
          <label htmlFor="av-montant">
            Montant de l'avoir (HTG) <span className="obligatoire">*</span>
          </label>
          <input
            id="av-montant"
            type="number"
            step="0.01"
            min="0.01"
            className="champ-controle"
            value={montant}
            onChange={(e) => setMontant(e.target.value)}
            required
          />
        </div>

        <div className="champ-groupe">
          <label htmlFor="av-motif">
            Motif <span className="obligatoire">*</span>
          </label>
          <input
            id="av-motif"
            className="champ-controle"
            value={motif}
            onChange={(e) => setMotif(e.target.value)}
            required
            placeholder="Ex. : Annulation partielle, Erreur de tarif…"
          />
        </div>

        <div className="alerte alerte-info" role="status">
          La note de crédit réduira le solde restant de la facture.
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
            {enCours ? "Émission…" : "Confirmer la note de crédit"}
          </button>
        </footer>
      </form>
    </div>
  );
}