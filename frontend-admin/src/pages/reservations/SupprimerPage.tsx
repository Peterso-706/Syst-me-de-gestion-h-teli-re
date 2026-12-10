import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Ban, ArrowLeft } from "lucide-react";
import { apiRequete } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import { ConfirmationAction } from "../../components/ConfirmationAction";
import {
  BadgeStatut,
  BanniereErreur,
  EtatChargement,
  EtatVide,
} from "../../components/Etats";
import {
  formaterDate,
  Reservation,
  STATUTS_ANNULABLES,
} from "./_types";

export function SupprimerPage() {
  const { id } = useParams<{ id: string }>();
  const { etablissementActif, aPermission } = utiliserAuth();

  const peutGerer = aPermission("reservation.gerer");

  const [reservation, setReservation] = useState<Reservation | null>(null);
  const [motif, setMotif] = useState("");
  const [chargement, setChargement] = useState(true);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!etablissementActif || !id) return;
    setChargement(true);
    apiRequete<Reservation>(
      `/admin/etablissements/${etablissementActif.id}/reservations/${id}`
    )
      .then(setReservation)
      .catch((e) => setErreur((e as Error).message))
      .finally(() => setChargement(false));
  }, [etablissementActif, id]);

  async function confirmer() {
    if (!etablissementActif || !id || !peutGerer) return;
    if (!motif.trim()) {
      setErreur("Le motif d'annulation est obligatoire.");
      return;
    }
    setEnCours(true);
    setErreur(null);
    try {
      await apiRequete(
        `/admin/etablissements/${etablissementActif.id}/reservations/${id}/statut`,
        {
          method: "POST",
          body: JSON.stringify({
            nouveau_statut: "ANNULEE",
            motif: motif.trim(),
          }),
        }
      );
      window.location.href = "/reservations";
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setEnCours(false);
    }
  }

  if (!etablissementActif) {
    return <div className="carte">Aucun établissement sélectionné.</div>;
  }

  if (!peutGerer) {
    return (
      <div>
        <PageHeader titre="Annuler la réservation" icone={<Ban />} />
        <div className="alerte alerte-erreur">
          Vous ne disposez pas des droits nécessaires pour gérer les
          réservations.
        </div>
      </div>
    );
  }

  if (chargement) {
    return (
      <div>
        <PageHeader titre="Annuler la réservation" icone={<Ban />} />
        <EtatChargement message="Chargement de la réservation…" />
      </div>
    );
  }

  if (!reservation) {
    return (
      <div>
        <PageHeader titre="Annuler la réservation" icone={<Ban />} />
        <BanniereErreur message={erreur || "Réservation introuvable."} />
      </div>
    );
  }

  /* Bloque l'annulation sur les statuts non annulables */
  if (
    !STATUTS_ANNULABLES.includes(
      reservation.statut as (typeof STATUTS_ANNULABLES)[number]
    )
  ) {
    return (
      <div>
        <PageHeader
          titre="Annuler la réservation"
          icone={<Ban />}
          retourVers={`/reservations/${reservation.id}`}
          retourLibelle="Retour aux détails"
        />
        <EtatVide
          message={`Cette réservation ne peut pas être annulée depuis son statut actuel : ${reservation.statut}.`}
          action={
            <Link
              to="/reservations"
              className="bouton bouton-contour"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              Retour aux réservations
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        titre="Annuler la réservation"
        description={`Réservation ${reservation.reference}`}
        icone={<Ban />}
        retourVers={`/reservations/${reservation.id}`}
        retourLibelle="Retour aux détails"
        filAriane={[
          { label: "Réservations", to: "/reservations" },
          {
            label: reservation.reference,
            to: `/reservations/${reservation.id}`,
          },
          { label: "Annuler" },
        ]}
      />

      <BanniereErreur message={erreur} />

      <ConfirmationAction
        titre="Confirmer l'annulation de la réservation"
        description="Cette action est irréversible. La réservation passera au statut Annulée."
        libelleConfirmer="Confirmer l'annulation"
        retourVers={`/reservations/${reservation.id}`}
        libelleAnnuler="Retour sans annuler"
        enCours={enCours}
        danger
        onConfirmer={confirmer}
        details={
          <div className="espace-vertical">
            <div className="detail-grille">
              <div className="detail-champ">
                <span className="detail-champ-label">Référence</span>
                <span className="detail-champ-valeur">
                  <strong>{reservation.reference}</strong>
                </span>
              </div>
              <div className="detail-champ">
                <span className="detail-champ-label">Dates</span>
                <span className="detail-champ-valeur">
                  {formaterDate(reservation.date_arrivee)} →{" "}
                  {formaterDate(reservation.date_depart)}
                </span>
              </div>
              <div className="detail-champ">
                <span className="detail-champ-label">Statut actuel</span>
                <span className="detail-champ-valeur">
                  <BadgeStatut statut={reservation.statut} />
                </span>
              </div>
            </div>

            <div className="champ-groupe" style={{ marginBottom: 0 }}>
              <label htmlFor="motif-annulation">
                Motif d'annulation <span className="obligatoire">*</span>
              </label>
              <textarea
                id="motif-annulation"
                className="champ-controle"
                value={motif}
                onChange={(e) => setMotif(e.target.value)}
                rows={3}
                required
                placeholder="Expliquez la raison de l'annulation…"
              />
            </div>
          </div>
        }
      />
    </div>
  );
}