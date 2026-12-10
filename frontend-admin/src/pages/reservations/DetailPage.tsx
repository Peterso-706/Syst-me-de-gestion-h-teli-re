import { useCallback, useEffect, useState } from "react";
import { FormEvent } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { Ban, Eye, Pencil, UserPlus } from "lucide-react";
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
import { libelleCanal } from "../../utils/libelles";
import {
  formaterDate,
  Occupant,
  Reservation,
  STATUTS_ANNULABLES,
  STATUTS_MODIFIABLES,
} from "./_types";

export function DetailPage() {
  const { id } = useParams<{ id: string }>();
  const { etablissementActif, aPermission } = utiliserAuth();
  const location = useLocation();

  const peutGerer = aPermission("reservation.gerer");
  const peutEmettreEtEncaisser =
    aPermission("facture.lire") &&
    aPermission("facture.emettre") &&
    aPermission("paiement.encaisser");

  const [reservation, setReservation] = useState<Reservation | null>(null);
  const [occupants, setOccupants] = useState<Occupant[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);

  const [occNom, setOccNom] = useState("");
  const [occPrenom, setOccPrenom] = useState("");
  const [occTelephone, setOccTelephone] = useState("");
  const [occTypePiece, setOccTypePiece] = useState("");
  const [occNumeroPiece, setOccNumeroPiece] = useState("");
  const [ajoutEnCours, setAjoutEnCours] = useState(false);
  const [verificationId, setVerificationId] = useState<string | null>(null);
  const [verificationTypePiece, setVerificationTypePiece] = useState("PASSEPORT");
  const [verificationNumeroPiece, setVerificationNumeroPiece] = useState("");
  const [verificationEnCours, setVerificationEnCours] = useState(false);

  const messageNavigation =
    typeof (location.state as { message?: unknown } | null)?.message === "string"
      ? (location.state as { message: string }).message
      : null;

  const charger = useCallback(async () => {
    if (!etablissementActif || !id) return;
    setChargement(true);
    setErreur(null);
    try {
      const [res, occs] = await Promise.all([
        apiRequete<Reservation>(
          `/admin/etablissements/${etablissementActif.id}/reservations/${id}`
        ),
        apiRequete<Occupant[]>(
          `/admin/etablissements/${etablissementActif.id}/reservations/${id}/occupants`
        ),
      ]);
      setReservation(res);
      setOccupants(occs);
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setChargement(false);
    }
  }, [etablissementActif, id]);

  useEffect(() => {
    charger();
  }, [charger]);

  async function ajouterOccupant(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif || !id || !peutGerer) return;
    setErreur(null);
    setAjoutEnCours(true);
    try {
      const liste = await apiRequete<Occupant[]>(
        `/admin/etablissements/${etablissementActif.id}/reservations/${id}/occupants`,
        {
          method: "POST",
          body: JSON.stringify([
            {
              nom: occNom,
              prenom: occPrenom,
              telephone: occTelephone || undefined,
              type_piece: occTypePiece || undefined,
              numero_piece: occNumeroPiece || undefined,
              est_principal: false,
            },
          ]),
        }
      );
      setOccupants(liste);
      setOccNom("");
      setOccPrenom("");
      setOccTelephone("");
      setOccTypePiece("");
      setOccNumeroPiece("");
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setAjoutEnCours(false);
    }
  }

  function ouvrirVerification(o: Occupant) {
    setVerificationId(o.id);
    setVerificationTypePiece(o.type_piece || "PASSEPORT");
    setVerificationNumeroPiece(o.numero_piece || "");
  }

  async function verifierIdentite(e: FormEvent, o: Occupant) {
    e.preventDefault();
    if (!etablissementActif || !id || !verificationNumeroPiece.trim()) return;
    setVerificationEnCours(true);
    try {
      const miseAJour = await apiRequete<Occupant>(
        `/admin/etablissements/${etablissementActif.id}/reservations/${id}/occupants/${o.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            type_piece: verificationTypePiece.trim(),
            numero_piece: verificationNumeroPiece.trim(),
            identite_verifiee: true,
          }),
        },
      );
      setOccupants((liste) =>
        liste.map((occupant) =>
          occupant.id === miseAJour.id ? miseAJour : occupant,
        ),
      );
      setVerificationId(null);
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setVerificationEnCours(false);
    }
  }

  function renduControleVerification(o: Occupant) {
    if (o.identite_verifiee) {
      return <span className="badge badge-succes">Vérifiée</span>;
    }
    if (verificationId !== o.id) {
      return (
        <button
          type="button"
          className="bouton bouton-contour"
          onClick={() => ouvrirVerification(o)}
        >
          Vérifier
        </button>
      );
    }
    return (
      <form onSubmit={(e) => verifierIdentite(e, o)} className="form-occupant">
        <div className="champ-groupe">
          <label htmlFor={`piece-type-${o.id}`}>Type de pièce</label>
          <input
            id={`piece-type-${o.id}`}
            className="champ-controle"
            value={verificationTypePiece}
            onChange={(e) => setVerificationTypePiece(e.target.value)}
            required
            maxLength={40}
          />
        </div>
        <div className="champ-groupe">
          <label htmlFor={`piece-numero-${o.id}`}>Numéro de pièce</label>
          <input
            id={`piece-numero-${o.id}`}
            className="champ-controle"
            value={verificationNumeroPiece}
            onChange={(e) => setVerificationNumeroPiece(e.target.value)}
            required
            maxLength={80}
          />
        </div>
        <button
          type="submit"
          className="bouton bouton-primaire"
          disabled={verificationEnCours}
        >
          {verificationEnCours ? "Vérification…" : "Confirmer la pièce"}
        </button>
      </form>
    );
  }

  /* -------------------------------------------------------------------
     Rendu occupant — identité partagée tableau / carte
     ------------------------------------------------------------------- */
  function renduIdentiteOccupant(o: Occupant) {
    return (
      <div className="cellule-utilisateur">
        <div className="avatar-initiales" aria-hidden="true">
          {o.prenom.charAt(0)}
          {o.nom.charAt(0)}
        </div>
        <div>
          <strong>
            {o.prenom} {o.nom}
          </strong>
          <span className="sous-texte">{o.telephone || "—"}</span>
        </div>
      </div>
    );
  }

  function renduRoleOccupant(o: Occupant) {
    return o.est_principal ? (
      <span className="badge badge-succes">Principal</span>
    ) : (
      <span className="badge">Secondaire</span>
    );
  }

  if (!etablissementActif) {
    return <div className="carte">Aucun établissement sélectionné.</div>;
  }

  if (chargement) {
    return (
      <div>
        <PageHeader titre="Détail de la réservation" icone={<Eye />} />
        <EtatChargement message="Chargement de la réservation…" />
      </div>
    );
  }

  if (!reservation) {
    return (
      <div>
        <PageHeader titre="Détail de la réservation" icone={<Eye />} />
        <BanniereErreur message={erreur || "Réservation introuvable."} />
      </div>
    );
  }

  const peutModifier = STATUTS_MODIFIABLES.includes(
    reservation.statut as (typeof STATUTS_MODIFIABLES)[number]
  );
  const peutAnnuler = STATUTS_ANNULABLES.includes(
    reservation.statut as (typeof STATUTS_ANNULABLES)[number]
  );

  return (
    <div>
      <PageHeader
        titre={`Réservation ${reservation.reference}`}
        description={`Gestion des réservations · ${etablissementActif.nom}`}
        icone={<Eye />}
        retourVers="/reservations"
        retourLibelle="Liste des réservations"
        filAriane={[
          { label: "Réservations", to: "/reservations" },
          { label: reservation.reference },
        ]}
      />

      <BanniereErreur message={erreur} />
      <BanniereSucces message={messageNavigation} />

      <div className="espace-vertical">
        {/* --------------------------------------------------------------
            Informations générales
            -------------------------------------------------------------- */}
        <section className="carte">
          <div className="section-entete">
            <h2 className="section-titre">Informations générales</h2>
            <BadgeStatut statut={reservation.statut} />
          </div>

          <div className="detail-grille">
            <div className="detail-champ">
              <span className="detail-champ-label">Référence</span>
              <span className="detail-champ-valeur">
                <strong>{reservation.reference}</strong>
              </span>
            </div>
            <div className="detail-champ">
              <span className="detail-champ-label">Canal</span>
              <span className="detail-champ-valeur">
                {libelleCanal(reservation.canal)}
              </span>
            </div>
            <div className="detail-champ">
              <span className="detail-champ-label">
                Arrivée {reservation.mode_sejour === "HEURE" ? "(à l'heure)" : ""}
              </span>
              <span className="detail-champ-valeur">
                {reservation.mode_sejour === "HEURE" &&
                reservation.date_heure_arrivee
                  ? new Date(reservation.date_heure_arrivee).toLocaleString("fr-FR")
                  : formaterDate(reservation.date_arrivee)}
              </span>
            </div>
            <div className="detail-champ">
              <span className="detail-champ-label">
                Départ {reservation.mode_sejour === "HEURE" ? "(à l'heure)" : ""}
              </span>
              <span className="detail-champ-valeur">
                {reservation.mode_sejour === "HEURE" &&
                reservation.date_heure_depart
                  ? new Date(reservation.date_heure_depart).toLocaleString("fr-FR")
                  : formaterDate(reservation.date_depart)}
              </span>
            </div>
            <div className="detail-champ">
              <span className="detail-champ-label">Mode</span>
              <span className="detail-champ-valeur">
                {reservation.mode_sejour === "HEURE" ? "Par heure" : "Par jour / nuit"}
              </span>
            </div>
            <div className="detail-champ">
              <span className="detail-champ-label">Adultes</span>
              <span className="detail-champ-valeur">
                {reservation.nb_adultes}
              </span>
            </div>
            <div className="detail-champ">
              <span className="detail-champ-label">Enfants</span>
              <span className="detail-champ-valeur">{reservation.nb_enfants}</span>
            </div>
            <div className="detail-champ">
              <span className="detail-champ-label">Montant total</span>
              <span className="detail-champ-valeur">
                {formaterHTG(reservation.montant_total_htg)}
              </span>
            </div>
          </div>

          {peutGerer && (peutModifier || peutAnnuler) && (
            <footer className="page-form-actions">
              {peutModifier && (
                <Link
                  to={`/reservations/${reservation.id}/modifier`}
                  className="bouton bouton-primaire"
                >
                  <Pencil size={16} aria-hidden="true" />
                  Modifier
                </Link>
              )}
              {peutEmettreEtEncaisser &&
                !["ANNULEE", "EXPIREE", "NON_PRESENTE"].includes(reservation.statut) && (
                  <footer className="page-form-actions">
                    <Link
                      to={`/finances/factures/creer?reservationId=${encodeURIComponent(reservation.id)}`}
                      className="bouton bouton-contour"
                    >
                      Créer une facture et encaisser un acompte
                    </Link>
                  </footer>
                )}
              {peutAnnuler && (
                <Link
                  to={`/reservations/${reservation.id}/annuler`}
                  className="bouton bouton-danger"
                >
                  <Ban size={16} aria-hidden="true" />
                  Annuler la réservation
                </Link>
              )}
            </footer>
          )}
        </section>

        {/* --------------------------------------------------------------
            Occupants
            -------------------------------------------------------------- */}
        <section className="carte">
          <div className="section-entete">
            <h2 className="section-titre">
              Occupants
              {occupants.length > 0 && (
                <span className="section-compteur"> · {occupants.length}</span>
              )}
            </h2>
          </div>

          {occupants.length === 0 ? (
            <EtatVide message="Aucun occupant additionnel enregistré." />
          ) : (
            <>
              {/* VUE DESKTOP : TABLEAU (>= 900px) */}
              <div className="tableau-conteneur vue-tableau">
                <table className="tableau-pro">
                  <thead>
                    <tr>
                      <th>Occupant</th>
                      <th>Rôle</th>
                      <th>Identité</th>
                      {peutGerer && <th>Vérification</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {occupants.map((o) => (
                      <tr key={o.id}>
                        <td>{renduIdentiteOccupant(o)}</td>
                        <td>{renduRoleOccupant(o)}</td>
                        <td>
                          {o.type_piece && o.numero_piece
                            ? `${o.type_piece} · ${o.numero_piece}`
                            : "Pièce non renseignée"}
                        </td>
                        {peutGerer && (
                          <td>
                            {renduControleVerification(o)}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* VUE MOBILE : CARTES (< 900px) */}
              <div className="vue-cartes-occupants">
                {occupants.map((o) => (
                  <article key={o.id} className="carte-occupant-pro">
                    <div className="carte-occupant-haut">
                      {renduIdentiteOccupant(o)}
                      {renduRoleOccupant(o)}
                      <span>
                        {o.identite_verifiee
                          ? "Identité vérifiée"
                          : "Identité à vérifier"}
                      </span>
                      {peutGerer && renduControleVerification(o)}
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}

          {peutGerer && (
            <form onSubmit={ajouterOccupant} className="form-occupant">
              <h3 className="form-occupant-titre">Ajouter un occupant</h3>
              <div className="grille-2">
                <div className="champ-groupe">
                  <label htmlFor="occupant-nom">
                    Nom <span className="obligatoire">*</span>
                  </label>
                  <input
                    id="occupant-nom"
                    className="champ-controle"
                    value={occNom}
                    onChange={(e) => setOccNom(e.target.value)}
                    required
                    autoComplete="family-name"
                  />
                </div>
                <div className="champ-groupe">
                  <label htmlFor="occupant-type-piece">Type de pièce</label>
                  <input
                    id="occupant-type-piece"
                    className="champ-controle"
                    value={occTypePiece}
                    onChange={(e) => setOccTypePiece(e.target.value)}
                    maxLength={40}
                  />
                </div>
                <div className="champ-groupe">
                  <label htmlFor="occupant-numero-piece">Numéro de pièce</label>
                  <input
                    id="occupant-numero-piece"
                    className="champ-controle"
                    value={occNumeroPiece}
                    onChange={(e) => setOccNumeroPiece(e.target.value)}
                    maxLength={80}
                  />
                </div>
                <div className="champ-groupe">
                  <label htmlFor="occupant-prenom">
                    Prénom <span className="obligatoire">*</span>
                  </label>
                  <input
                    id="occupant-prenom"
                    className="champ-controle"
                    value={occPrenom}
                    onChange={(e) => setOccPrenom(e.target.value)}
                    required
                    autoComplete="given-name"
                  />
                </div>
                <div className="champ-groupe">
                  <label htmlFor="occupant-telephone">Téléphone</label>
                  <input
                    id="occupant-telephone"
                    type="tel"
                    className="champ-controle"
                    value={occTelephone}
                    onChange={(e) => setOccTelephone(e.target.value)}
                    autoComplete="tel"
                  />
                </div>
              </div>

              <div className="page-form-actions">
                <button
                  type="submit"
                  className="bouton bouton-primaire"
                  disabled={ajoutEnCours}
                >
                  <UserPlus size={16} aria-hidden="true" />
                  {ajoutEnCours ? "Ajout…" : "Ajouter l'occupant"}
                </button>
              </div>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}