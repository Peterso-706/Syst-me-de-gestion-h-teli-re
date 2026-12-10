import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { FileText, ReceiptText } from "lucide-react";
import { apiRequete, formaterHTG } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import {
  BadgeStatut,
  BanniereErreur,
  BanniereSucces,
  EtatChargement,
  EtatVide,
} from "../../components/Etats";
import { FactureDetail, formaterDate } from "./_types";

export function DetailFacturePage() {
  const { id } = useParams<{ id: string }>();
  const { etablissementActif, aPermission } = utiliserAuth();
  const location = useLocation();

  const peutEmettre = aPermission("facture.emettre");

  const [detail, setDetail] = useState<FactureDetail | null>(null);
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
      const det = await apiRequete<FactureDetail>(
        `/admin/etablissements/${etablissementActif.id}/factures/${id}`
      );
      setDetail(det);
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
        titre={
          detail ? `Facture ${detail.facture.numero}` : "Détails de la facture"
        }
        icone={<FileText />}
        retourVers="/finances?onglet=factures"
        retourLibelle="Liste des factures"
        filAriane={[
          { label: "Finances", to: "/finances?onglet=factures" },
          { label: detail ? detail.facture.numero : "Facture" },
        ]}
        action={
          detail &&
          peutEmettre && (
            <Link
              to={`/finances/factures/${detail.facture.id}/avoir`}
              className="bouton bouton-contour"
            >
              <ReceiptText size={16} aria-hidden="true" />
              Note de crédit
            </Link>
          )
        }
      />

      <BanniereErreur message={erreur} />
      <BanniereSucces message={messageNavigation} />

      {chargement ? (
        <EtatChargement message="Chargement de la facture…" />
      ) : !detail ? (
        <EtatVide message="Facture introuvable." />
      ) : (
        <div className="espace-vertical">
          <section className="carte">
            <div className="section-entete">
              <h2 className="section-titre">Informations générales</h2>
              <BadgeStatut statut={detail.facture.statut} />
            </div>

            <div className="detail-grille">
              <div className="detail-champ">
                <span className="detail-champ-label">Numéro</span>
                <span className="detail-champ-valeur">
                  <strong>{detail.facture.numero}</strong>
                </span>
              </div>
              <div className="detail-champ">
                <span className="detail-champ-label">Date d'émission</span>
                <span className="detail-champ-valeur">
                  {formaterDate(detail.facture.date_emission)}
                </span>
              </div>
              <div className="detail-champ">
                <span className="detail-champ-label">Total facturé</span>
                <span className="detail-champ-valeur">
                  {formaterHTG(detail.facture.montant_total_htg)}
                </span>
              </div>
              <div className="detail-champ">
                <span className="detail-champ-label">Payé confirmé</span>
                <span className="detail-champ-valeur">
                  {formaterHTG(detail.total_paye_confirme_htg)}
                </span>
              </div>
              <div className="detail-champ">
                <span className="detail-champ-label">Notes de crédit</span>
                <span className="detail-champ-valeur">
                  {formaterHTG(detail.total_notes_credit_htg)}
                </span>
              </div>
              <div className="detail-champ">
                <span className="detail-champ-label">Solde restant</span>
                <span className="detail-champ-valeur">
                  <strong>{formaterHTG(detail.solde_restant_htg)}</strong>
                </span>
              </div>
            </div>
          </section>

          <section className="carte">
            <div className="section-entete">
              <h2 className="section-titre">Lignes de facturation</h2>
            </div>
            <div className="tableau-conteneur">
              <table>
                <thead>
                  <tr>
                    <th>Description</th>
                    <th>Quantité</th>
                    <th>Prix unitaire</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.facture.lignes.map((l) => (
                    <tr key={l.id}>
                      <td>{l.description}</td>
                      <td>{l.quantite}</td>
                      <td>{formaterHTG(l.prix_unitaire_htg)}</td>
                      <td>
                        <strong>{formaterHTG(l.montant_total_htg)}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}