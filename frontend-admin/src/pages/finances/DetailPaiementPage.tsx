import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { Receipt, RotateCcw } from "lucide-react";
import { apiRequete, formaterHTG } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { libelleMoyenPaiement } from "../../utils/libelles";
import { PageHeader } from "../../components/PageHeader";
import {
  BanniereErreur,
  BanniereSucces,
  EtatChargement,
  EtatVide,
} from "../../components/Etats";
import { formaterDateHeure, RecuPaiement } from "./_types";

export function DetailPaiementPage() {
  const { id } = useParams<{ id: string }>();
  const { etablissementActif, aPermission } = utiliserAuth();
  const location = useLocation();

  const peutRembourser = aPermission("paiement.rembourser");

  const [recu, setRecu] = useState<RecuPaiement | null>(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);

  const messageNavigation =
    typeof (location.state as { message?: unknown } | null)?.message === "string"
      ? (location.state as { message: string }).message
      : null;

  const charger = useCallback(async () => {
    if (!etablissementActif || !id) return;
    setChargement(true);
    setErreur(null);
    try {
      const r = await apiRequete<RecuPaiement>(
        `/admin/etablissements/${etablissementActif.id}/paiements/${id}/recu`
      );
      setRecu(r);
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setChargement(false);
    }
  }, [etablissementActif, id]);

  useEffect(() => {
    charger();
  }, [charger]);

  return (
    <div>
      <PageHeader
        titre={recu ? `Reçu ${recu.numero_recu}` : "Reçu de paiement"}
        icone={<Receipt />}
        retourVers="/finances?onglet=paiements"
        retourLibelle="Liste des paiements"
        filAriane={[
          { label: "Finances", to: "/finances?onglet=paiements" },
          { label: recu ? recu.numero_recu : "Reçu" },
        ]}
        action={
          id &&
          peutRembourser && (
            <Link
              to={`/finances/paiements/${id}/rembourser`}
              className="bouton bouton-danger"
            >
              <RotateCcw size={16} aria-hidden="true" />
              Rembourser ce paiement
            </Link>
          )
        }
      />

      <BanniereErreur message={erreur} />
      <BanniereSucces message={messageNavigation} />

      {chargement ? (
        <EtatChargement message="Chargement du reçu…" />
      ) : !recu ? (
        <EtatVide message="Reçu introuvable." />
      ) : (
        <section className="carte form-carte">
          <div className="section-entete">
            <h2 className="section-titre">Détails du paiement</h2>
          </div>

          <div className="detail-grille">
            <div className="detail-champ">
              <span className="detail-champ-label">Numéro de reçu</span>
              <span className="detail-champ-valeur">
                <strong>{recu.numero_recu}</strong>
              </span>
            </div>
            <div className="detail-champ">
              <span className="detail-champ-label">Référence paiement</span>
              <span className="detail-champ-valeur">
                <code>{recu.reference_paiement}</code>
              </span>
            </div>
            <div className="detail-champ">
              <span className="detail-champ-label">Facture</span>
              <span className="detail-champ-valeur">{recu.numero_facture}</span>
            </div>
            <div className="detail-champ">
              <span className="detail-champ-label">Montant</span>
              <span className="detail-champ-valeur">
                <strong>{formaterHTG(recu.montant_htg)}</strong>
              </span>
            </div>
            <div className="detail-champ">
              <span className="detail-champ-label">Moyen</span>
              <span className="detail-champ-valeur">
                {libelleMoyenPaiement(recu.moyen)}
              </span>
            </div>
            <div className="detail-champ">
              <span className="detail-champ-label">Date</span>
              <span className="detail-champ-valeur">
                {formaterDateHeure(recu.date_paiement)}
              </span>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}