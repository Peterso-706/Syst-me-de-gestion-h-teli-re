import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Check, RotateCcw, X } from "lucide-react";
import { apiRequete } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import { BanniereErreur, EtatChargement } from "../../components/Etats";
import { RecuPaiement } from "./_types";

export function RembourserPaiementPage() {
  const { id } = useParams<{ id: string }>();
  const { etablissementActif } = utiliserAuth();
  const navigate = useNavigate();

  const [montant, setMontant] = useState("");
  const [motif, setMotif] = useState("");
  const [chargement, setChargement] = useState(true);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!etablissementActif || !id) return;
    setChargement(true);
    apiRequete<RecuPaiement>(
      `/admin/etablissements/${etablissementActif.id}/paiements/${id}/recu`
    )
      .then((r) => setMontant(r.montant_htg))
      .catch((e) => setErreur((e as Error).message))
      .finally(() => setChargement(false));
  }, [etablissementActif, id]);

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif || !id) return;
    setEnCours(true);
    setErreur(null);
    try {
      await apiRequete(
        `/admin/etablissements/${etablissementActif.id}/paiements/remboursements`,
        {
          method: "POST",
          headers: { "Idempotency-Key": `RMB-${Date.now()}` },
          body: JSON.stringify({
            id_paiement_origine: id,
            montant_htg: montant,
            motif,
          }),
        }
      );
      navigate("/finances?onglet=paiements", {
        state: { message: "Remboursement enregistré avec succès." },
      });
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setEnCours(false);
    }
  }

  const urlRetour = id ? `/finances/paiements/${id}` : "/finances?onglet=paiements";

  return (
    <div>
      <PageHeader
        titre="Rembourser un paiement"
        description={`Paiement · ${etablissementActif?.nom || ""}`}
        icone={<RotateCcw />}
        retourVers={urlRetour}
        retourLibelle="Retour au reçu"
        filAriane={[
          { label: "Finances", to: "/finances?onglet=paiements" },
          { label: "Reçu", to: urlRetour },
          { label: "Remboursement" },
        ]}
      />

      <BanniereErreur message={erreur} />

      {chargement ? (
        <EtatChargement message="Chargement du paiement…" />
      ) : (
        <form onSubmit={soumettre} className="carte form-carte">
          <div className="champ-groupe">
            <label htmlFor="rmb-montant">
              Montant à rembourser (HTG) <span className="obligatoire">*</span>
            </label>
            <input
              id="rmb-montant"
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
            <label htmlFor="rmb-motif">
              Motif du remboursement <span className="obligatoire">*</span>
            </label>
            <textarea
              id="rmb-motif"
              className="champ-controle"
              rows={3}
              value={motif}
              onChange={(e) => setMotif(e.target.value)}
              required
              placeholder="Expliquez la raison du remboursement…"
            />
          </div>

          <div className="alerte alerte-info" role="status">
            Le remboursement sera enregistré comme mouvement de sortie dans la
            caisse associée.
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
              {enCours ? "Remboursement…" : "Confirmer le remboursement"}
            </button>
          </footer>
        </form>
      )}
    </div>
  );
}