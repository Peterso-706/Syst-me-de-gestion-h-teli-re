import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Ban,
  CalendarPlus,
  Check,
  Eye,
  Pencil,
  Search,
  X,
} from "lucide-react";
import { apiRequete, formaterHTG, ReponsePaginee } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import {
  BadgeStatut,
  BanniereErreur,
  BanniereSucces,
  EtatChargement,
  EtatVide,
} from "../../components/Etats";
import { libelleCanal } from "../../utils/libelles";
import { formaterDate, Reservation } from "./_types";

export function ListePage() {
  const { etablissementActif, aPermission } = utiliserAuth();
  const location = useLocation();

  const peutGerer = aPermission("reservation.gerer");
  const peutClientLire = aPermission("client.lire");
  const peutChambreLire = aPermission("chambre.lire");
  const peutCreer = peutGerer && peutClientLire && peutChambreLire;

  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [filtreStatut, setFiltreStatut] = useState("");
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);
  const [succes, setSucces] = useState<string | null>(null);

  const messageNavigation =
    typeof (location.state as { message?: unknown } | null)?.message === "string"
      ? (location.state as { message: string }).message
      : null;

  const charger = useCallback(async () => {
    if (!etablissementActif) return;
    setChargement(true);
    setErreur(null);
    try {
      const qs = filtreStatut
        ? `?statut=${encodeURIComponent(filtreStatut)}`
        : "";
      const res = await apiRequete<ReponsePaginee<Reservation>>(
        `/admin/etablissements/${etablissementActif.id}/reservations${qs}`
      );
      setReservations(res.elements);
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setChargement(false);
    }
  }, [etablissementActif, filtreStatut]);

  useEffect(() => {
    charger();
  }, [charger]);

  async function confirmerReservation(idRes: string) {
    if (!etablissementActif) return;
    setErreur(null);
    setSucces(null);
    try {
      await apiRequete(
        `/admin/etablissements/${etablissementActif.id}/reservations/${idRes}/statut`,
        {
          method: "POST",
          body: JSON.stringify({ nouveau_statut: "CONFIRMEE" }),
        }
      );
      setSucces("Réservation confirmée.");
      await charger();
    } catch (e) {
      setErreur((e as Error).message);
    }
  }

  /* -------------------------------------------------------------------
     Identité — partagée tableau + carte
     ------------------------------------------------------------------- */
  function renduIdentite(r: Reservation) {
    return (
      <div className="cellule-reservation">
        <div className="badge-reference-reservation" aria-hidden="true">
          {r.reference.slice(0, 2).toUpperCase()}
        </div>
        <div>
          <strong>{r.reference}</strong>
          <span className="sous-texte">{libelleCanal(r.canal)}</span>
        </div>
      </div>
    );
  }

  /* -------------------------------------------------------------------
     Actions — partagées tableau + carte
     ------------------------------------------------------------------- */
  function renduActions(r: Reservation) {
    return (
      <div className="actions-ligne">
        <Link
          to={`/reservations/${r.id}`}
          className="bouton bouton-contour bouton-icone"
          aria-label={`Détails ${r.reference}`}
          data-tooltip="Voir la réservation"
          data-icone-appliquee="true"
        >
          <Eye size={16} aria-hidden="true" />
          <span className="sr-only">Voir</span>
        </Link>

        {peutGerer &&
          (r.statut === "EN_ATTENTE" || r.statut === "CONFIRMEE") && (
            <>
              <Link
                to={`/reservations/${r.id}/modifier`}
                className="bouton bouton-contour bouton-icone"
                aria-label={`Modifier ${r.reference}`}
                data-tooltip="Modifier"
                data-icone-appliquee="true"
              >
                <Pencil size={16} aria-hidden="true" />
                <span className="sr-only">Modifier</span>
              </Link>
              <Link
                to={`/reservations/${r.id}/annuler`}
                className="bouton bouton-danger bouton-icone"
                aria-label={`Annuler ${r.reference}`}
                data-tooltip="Annuler"
                data-icone-appliquee="true"
              >
                <Ban size={16} aria-hidden="true" />
                <span className="sr-only">Annuler</span>
              </Link>
            </>
          )}

        {peutGerer && r.statut === "EN_ATTENTE" && (
          <button
            type="button"
            className="bouton bouton-primaire bouton-icone"
            onClick={() => void confirmerReservation(r.id)}
            aria-label={`Confirmer ${r.reference}`}
            data-tooltip="Confirmer"
            data-icone-appliquee="true"
          >
            <Check size={16} aria-hidden="true" />
            <span className="sr-only">Confirmer</span>
          </button>
        )}
      </div>
    );
  }

  if (!etablissementActif) {
    return (
      <div>
        <PageHeader titre="Réservations" />
        <EtatVide message="Aucun établissement sélectionné." />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        titre={`Réservations — ${etablissementActif.nom}`}
        description="Planning, statuts et occupants"
        action={
          peutCreer && (
            <Link to="/reservations/creer" className="bouton bouton-primaire">
              <CalendarPlus size={16} aria-hidden="true" />
              Nouvelle réservation
            </Link>
          )
        }
      />

      <BanniereErreur message={erreur} />
      <BanniereSucces message={succes || messageNavigation} />

      {/* Filtre */}
      <div className="carte formulaire-filtres">
        <div className="champ-groupe">
          <label htmlFor="filtre-statut">Statut</label>
          <div className="champ-avec-icone">
            <Search size={16} aria-hidden="true" className="champ-icone" />
            <select
              id="filtre-statut"
              className="champ-controle"
              value={filtreStatut}
              onChange={(e) => setFiltreStatut(e.target.value)}
            >
              <option value="">Tous les statuts</option>
              <option value="EN_ATTENTE">En attente</option>
              <option value="CONFIRMEE">Confirmée</option>
              <option value="EN_COURS">En cours</option>
              <option value="TERMINEE">Terminée</option>
              <option value="ANNULEE">Annulée</option>
            </select>
            {filtreStatut && (
              <button
                type="button"
                className="champ-effacer"
                onClick={() => setFiltreStatut("")}
                aria-label="Effacer le filtre"
                data-tooltip="Effacer"
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>

      {chargement ? (
        <EtatChargement message="Chargement des réservations…" />
      ) : reservations.length === 0 ? (
        <EtatVide
          message={
            filtreStatut
              ? "Aucune réservation ne correspond à ce filtre."
              : "Aucune réservation pour le moment."
          }
          action={
            peutCreer && (
              <Link to="/reservations/creer" className="bouton bouton-primaire">
                <CalendarPlus size={16} aria-hidden="true" />
                Créer une réservation
              </Link>
            )
          }
        />
      ) : (
        <>
          {/* ============================================================
              VUE DESKTOP : TABLEAU (>= 900px)
              ============================================================ */}
          <div className="carte tableau-conteneur vue-tableau">
            <table className="tableau-pro">
              <thead>
                <tr>
                  <th>Référence</th>
                  <th>Dates</th>
                  <th>Statut</th>
                  <th>Total</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {reservations.map((r) => (
                  <tr key={r.id}>
                    <td>{renduIdentite(r)}</td>
                    <td>
                      {formaterDate(r.date_arrivee)} →{" "}
                      {formaterDate(r.date_depart)}
                    </td>
                    <td>
                      <BadgeStatut statut={r.statut} />
                    </td>
                    <td>{formaterHTG(r.montant_total_htg)}</td>
                    <td className="text-right">
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "flex-end",
                        }}
                      >
                        {renduActions(r)}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* ============================================================
              VUE MOBILE : CARTES (< 900px)
              ============================================================ */}
          <div className="vue-cartes-reservations">
            {reservations.map((r) => (
              <article key={r.id} className="carte-reservation-pro">
                {/* En-tête : identité + badge statut */}
                <div className="carte-reservation-haut">
                  {renduIdentite(r)}
                  <BadgeStatut statut={r.statut} />
                </div>

                {/* Bloc infos : dates + total */}
                <div className="carte-reservation-infos">
                  <div className="info-reservation">
                    <span className="info-reservation-label">Dates</span>
                    <span className="info-reservation-valeur">
                      {formaterDate(r.date_arrivee)} →{" "}
                      {formaterDate(r.date_depart)}
                    </span>
                  </div>
                  <div className="info-reservation">
                    <span className="info-reservation-label">Total</span>
                    <span className="info-reservation-valeur info-reservation-total">
                      {formaterHTG(r.montant_total_htg)}
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <div className="carte-reservation-bas">
                  {renduActions(r)}
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}