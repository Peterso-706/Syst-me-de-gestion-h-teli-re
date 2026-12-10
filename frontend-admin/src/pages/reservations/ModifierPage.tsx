import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Check, Pencil, X } from "lucide-react";
import { apiRequete } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import {
  BadgeStatut,
  BanniereErreur,
  EtatChargement,
  EtatVide,
} from "../../components/Etats";
import {
  formaterDate,
  Reservation,
  STATUTS_MODIFIABLES,
} from "./_types";

function lendemainISO(date: string): string {
  const lendemain = new Date(`${date}T00:00:00Z`);
  lendemain.setUTCDate(lendemain.getUTCDate() + 1);
  return lendemain.toISOString().slice(0, 10);
}

function dateHeureLocale(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}

export function ModifierPage() {
  const { id } = useParams<{ id: string }>();
  const { etablissementActif, aPermission } = utiliserAuth();
  const navigate = useNavigate();

  const peutGerer = aPermission("reservation.gerer");

  const [reservation, setReservation] = useState<Reservation | null>(null);
  const [dateArrivee, setDateArrivee] = useState("");
  const [dateDepart, setDateDepart] = useState("");
  const [modeSejour, setModeSejour] = useState<"JOUR" | "HEURE">("JOUR");
  const [dateHeureArrivee, setDateHeureArrivee] = useState("");
  const [dateHeureDepart, setDateHeureDepart] = useState("");
  const [nbAdultes, setNbAdultes] = useState(2);
  const [chargement, setChargement] = useState(true);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!etablissementActif || !id) return;
    setChargement(true);
    apiRequete<Reservation>(
      `/admin/etablissements/${etablissementActif.id}/reservations/${id}`
    )
      .then((r) => {
        setReservation(r);
        setDateArrivee(r.date_arrivee);
        setDateDepart(r.date_depart);
        setModeSejour(r.mode_sejour);
        setDateHeureArrivee(dateHeureLocale(r.date_heure_arrivee));
        setDateHeureDepart(dateHeureLocale(r.date_heure_depart));
        setNbAdultes(r.nb_adultes);
      })
      .catch((e) => setErreur((e as Error).message))
      .finally(() => setChargement(false));
  }, [etablissementActif, id]);

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif || !id || !peutGerer) return;
    setEnCours(true);
    setErreur(null);
    try {
      await apiRequete(
        `/admin/etablissements/${etablissementActif.id}/reservations/${id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            date_arrivee: dateArrivee,
            date_depart: dateDepart,
            mode_sejour: modeSejour,
            ...(modeSejour === "HEURE"
              ? {
                  date_heure_arrivee: new Date(dateHeureArrivee).toISOString(),
                  date_heure_depart: new Date(dateHeureDepart).toISOString(),
                }
              : {}),
            nb_adultes: nbAdultes,
          }),
        }
      );
      navigate(`/reservations/${id}`, {
        replace: true,
        state: { message: "Réservation modifiée." },
      });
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
        <PageHeader titre="Modifier la réservation" icone={<Pencil />} />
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
        <PageHeader titre="Modifier la réservation" icone={<Pencil />} />
        <EtatChargement message="Chargement de la réservation…" />
      </div>
    );
  }

  if (!reservation) {
    return (
      <div>
        <PageHeader titre="Modifier la réservation" icone={<Pencil />} />
        <BanniereErreur message={erreur || "Réservation introuvable."} />
      </div>
    );
  }

  /* Bloque la modification sur les statuts non compatibles */
  if (
    !STATUTS_MODIFIABLES.includes(
      reservation.statut as (typeof STATUTS_MODIFIABLES)[number]
    )
  ) {
    return (
      <div>
        <PageHeader
          titre="Modifier la réservation"
          icone={<Pencil />}
          retourVers={`/reservations/${reservation.id}`}
          retourLibelle="Retour aux détails"
        />
        <EtatVide
          message={`Cette réservation ne peut pas être modifiée depuis son statut actuel : ${reservation.statut}.`}
          action={
            <Link
              to={`/reservations/${reservation.id}`}
              className="bouton bouton-contour"
            >
              Voir la réservation
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        titre={`Modifier la réservation ${reservation.reference}`}
        description={`Gestion des réservations · ${etablissementActif.nom}`}
        icone={<Pencil />}
        retourVers={`/reservations/${reservation.id}`}
        retourLibelle="Retour aux détails"
        filAriane={[
          { label: "Réservations", to: "/reservations" },
          {
            label: reservation.reference,
            to: `/reservations/${reservation.id}`,
          },
          { label: "Modifier" },
        ]}
      />

      <BanniereErreur message={erreur} />

      <form className="carte form-carte" onSubmit={soumettre}>
        <div className="detail-grille">
          <div className="detail-champ">
            <span className="detail-champ-label">Référence</span>
            <span className="detail-champ-valeur">
              <strong>{reservation.reference}</strong>
            </span>
          </div>
          <div className="detail-champ">
            <span className="detail-champ-label">Statut</span>
            <span className="detail-champ-valeur">
              <BadgeStatut statut={reservation.statut} />
            </span>
          </div>
          <div className="detail-champ">
            <span className="detail-champ-label">Arrivée actuelle</span>
            <span className="detail-champ-valeur">
              {formaterDate(reservation.date_arrivee)}
            </span>
          </div>
          <div className="detail-champ">
            <span className="detail-champ-label">Départ actuel</span>
            <span className="detail-champ-valeur">
              {formaterDate(reservation.date_depart)}
            </span>
          </div>
        </div>

        <hr className="separateur" />

        <div className="grille-2">
          <div className="champ-groupe">
            <label htmlFor="reservation-mode">Mode de séjour</label>
            <select
              id="reservation-mode"
              className="champ-controle"
              value={modeSejour}
              onChange={(e) => {
                const mode = e.target.value as "JOUR" | "HEURE";
                setModeSejour(mode);
                if (mode === "HEURE") {
                  setDateDepart(dateArrivee);
                } else if (dateDepart <= dateArrivee) {
                  setDateDepart(lendemainISO(dateArrivee));
                }
              }}
            >
              <option value="JOUR">Par jour / nuit</option>
              <option value="HEURE">Par heure</option>
            </select>
          </div>
          <div className="champ-groupe">
            <label htmlFor="reservation-arrivee">
              Nouvelle date d'arrivée <span className="obligatoire">*</span>
            </label>
            <input
              id="reservation-arrivee"
              type="date"
              className="champ-controle"
              value={dateArrivee}
              onChange={(e) => {
                setDateArrivee(e.target.value);
                if (modeSejour === "HEURE" && dateDepart < e.target.value) {
                  setDateDepart(e.target.value);
                }
              }}
              required
            />
          </div>
          {modeSejour === "HEURE" && (
            <>
              <div className="champ-groupe">
                <label htmlFor="reservation-date-heure-arrivee">Date et heure d'arrivée</label>
                <input
                  id="reservation-date-heure-arrivee"
                  type="datetime-local"
                  className="champ-controle"
                  value={dateHeureArrivee}
                  onChange={(e) => setDateHeureArrivee(e.target.value)}
                  required
                />
              </div>
              <div className="champ-groupe">
                <label htmlFor="reservation-date-heure-depart">Date et heure de départ</label>
                <input
                  id="reservation-date-heure-depart"
                  type="datetime-local"
                  className="champ-controle"
                  value={dateHeureDepart}
                  onChange={(e) => setDateHeureDepart(e.target.value)}
                  required
                />
              </div>
            </>
          )}
          <div className="champ-groupe">
            <label htmlFor="reservation-depart">
              Nouvelle date de départ <span className="obligatoire">*</span>
            </label>
            <input
              id="reservation-depart"
              type="date"
              className="champ-controle"
              value={dateDepart}
              onChange={(e) => setDateDepart(e.target.value)}
              required
            />
          </div>
          <div className="champ-groupe">
            <label htmlFor="reservation-adultes">
              Nombre d'adultes <span className="obligatoire">*</span>
            </label>
            <input
              id="reservation-adultes"
              type="number"
              min={1}
              max={50}
              className="champ-controle"
              value={nbAdultes}
              onChange={(e) => setNbAdultes(Number(e.target.value))}
              required
            />
          </div>
        </div>

        <footer className="page-form-actions">
          <Link
            to={`/reservations/${reservation.id}`}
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
            {enCours ? "Enregistrement…" : "Enregistrer"}
          </button>
        </footer>
      </form>
    </div>
  );
}