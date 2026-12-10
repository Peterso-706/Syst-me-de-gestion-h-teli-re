import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  BedDouble,
  Clock3,
  Eye,
  ReceiptText,
} from "lucide-react";
import { apiRequete } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import {
  BadgeStatut,
  BanniereErreur,
  EtatChargement,
} from "../../components/Etats";
import {
  Chambre,
  formaterDateHeure,
  formaterDate,
  Reservation,
  Sejour,
  trouverNumeroChambre,
} from "./_types";

export function DetailPage() {
  const { id } = useParams<{ id: string }>();
  const { etablissementActif, aPermission } = utiliserAuth();

  const peutGerer = aPermission("reception.gerer");
  const peutReservationLire = aPermission("reservation.lire");
  const peutChambreLire = aPermission("chambre.lire");

  const [sejour, setSejour] = useState<Sejour | null>(null);
  const [reservation, setReservation] = useState<Reservation | null>(null);
  const [chambres, setChambres] = useState<Chambre[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);

  const charger = useCallback(async () => {
    if (!etablissementActif || !id) return;
    setChargement(true);
    setErreur(null);
    try {
      const base = `/admin/etablissements/${etablissementActif.id}/reception`;
      const sejours = await apiRequete<Sejour[]>(`${base}/sejours`);
      const trouve = sejours.find((s) => s.id === id);
      if (!trouve) throw new Error("Séjour introuvable.");
      setSejour(trouve);

      if (peutReservationLire) {
        const res = await apiRequete<Reservation>(
          `/admin/etablissements/${etablissementActif.id}/reservations/${trouve.id_reservation}`
        );
        setReservation(res);
      }

      if (peutChambreLire) {
        const chs = await apiRequete<Chambre[]>(
          `/admin/etablissements/${etablissementActif.id}/hebergement/chambres`
        );
        setChambres(chs);
      }
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setChargement(false);
    }
  }, [etablissementActif, id, peutReservationLire, peutChambreLire]);

  useEffect(() => {
    charger();
  }, [charger]);

  if (!etablissementActif) {
    return <div className="carte">Aucun établissement sélectionné.</div>;
  }

  if (chargement) {
    return (
      <div>
        <PageHeader titre="Détail du séjour" icone={<Eye />} />
        <EtatChargement message="Chargement du séjour…" />
      </div>
    );
  }

  if (!sejour) {
    return (
      <div>
        <PageHeader titre="Détail du séjour" icone={<Eye />} />
        <BanniereErreur message={erreur || "Séjour introuvable."} />
      </div>
    );
  }

  const numeroChambre = peutChambreLire
    ? trouverNumeroChambre(chambres, sejour.id_chambre_actuelle)
    : "—";

  return (
    <div>
      <PageHeader
        titre="Détail du séjour"
        description={`Réception · ${etablissementActif.nom}`}
        icone={<Eye />}
        retourVers="/reception"
        retourLibelle="Réception"
        filAriane={[
          { label: "Réception", to: "/reception" },
          { label: `Séjour ${sejour.id.slice(0, 8)}` },
        ]}
      />

      <BanniereErreur message={erreur} />

      <div className="espace-vertical">
        <section className="carte">
          <div className="section-entete">
            <h2 className="section-titre">Informations du séjour</h2>
            <BadgeStatut statut={sejour.statut} />
          </div>

          <div className="detail-grille">
            <div className="detail-champ">
              <span className="detail-champ-label">Séjour</span>
              <span className="detail-champ-valeur">
                <strong>#{sejour.id.slice(0, 8)}</strong>
              </span>
            </div>
            <div className="detail-champ">
              <span className="detail-champ-label">Référence réservation</span>
              <span className="detail-champ-valeur">
                {reservation?.reference || sejour.id_reservation.slice(0, 8)}
              </span>
            </div>
            <div className="detail-champ">
              <span className="detail-champ-label">Arrivée réelle</span>
              <span className="detail-champ-valeur">
                {formaterDateHeure(sejour.date_arrivee_reelle)}
              </span>
            </div>
            <div className="detail-champ">
              <span className="detail-champ-label">Départ prévu</span>
              <span className="detail-champ-valeur">
                {formaterDate(sejour.date_depart_prevue)}
              </span>
            </div>
            {peutChambreLire && (
              <div className="detail-champ">
                <span className="detail-champ-label">Chambre actuelle</span>
                <span className="detail-champ-valeur">
                  Chambre {numeroChambre}
                </span>
              </div>
            )}
          </div>

          {peutGerer && (
            <footer className="page-form-actions">
              {peutChambreLire && (
                <Link
                  to={`/reception/${sejour.id}/modifier`}
                  className="bouton bouton-contour"
                >
                  <BedDouble size={16} aria-hidden="true" />
                  Changer de chambre
                </Link>
              )}
              <Link
                to={`/reception/${sejour.id}/prestation`}
                className="bouton bouton-contour"
              >
                <ReceiptText size={16} aria-hidden="true" />
                Ajouter une prestation
              </Link>
              <Link
                to={`/reception/${sejour.id}/cloturer`}
                className="bouton bouton-primaire"
              >
                <Clock3 size={16} aria-hidden="true" />
                Enregistrer le départ
              </Link>
            </footer>
          )}
        </section>

        <Link
          to="/reception"
          className="bouton bouton-contour bouton-icone"
          aria-label="Retour à la réception"
          data-tooltip="Retour"
          data-icone-appliquee="true"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          <span className="sr-only">Retour</span>
        </Link>
      </div>
    </div>
  );
}