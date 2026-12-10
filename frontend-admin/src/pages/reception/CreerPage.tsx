import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Check, Clock3, X } from "lucide-react";
import { apiRequete, formaterHTG } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import {
  BanniereErreur,
  EtatChargement,
  EtatVide,
} from "../../components/Etats";
import { formaterDate, Occupant, Reservation } from "./_types";

type OccupantCheckIn = Omit<
  Occupant,
  "id" | "identite_verifiee" | "type_piece" | "numero_piece"
> & {
  id?: string;
  identite_verifiee: boolean;
  type_piece: string;
  numero_piece: string;
};

export function CreerPage() {
  const { etablissementActif, aPermission } = utiliserAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const reservationIdInitiale = searchParams.get("reservationId") || "";

  const peutGerer = aPermission("reception.gerer");

  const [arrivees, setArrivees] = useState<Reservation[]>([]);
  const [idReservation, setIdReservation] = useState("");
  const [occupants, setOccupants] = useState<OccupantCheckIn[]>([]);
  const [chargementOccupants, setChargementOccupants] = useState(false);
  const [occupantEnCours, setOccupantEnCours] = useState<string | null>(null);
  const [chargement, setChargement] = useState(true);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!etablissementActif) return;
    setChargement(true);
    apiRequete<Reservation[]>(
      `/admin/etablissements/${etablissementActif.id}/reception/arrivees-attendues`
    )
      .then((liste) => {
        setArrivees(liste);
        const preselection = liste.find((r) => r.id === reservationIdInitiale);
        if (preselection) setIdReservation(preselection.id);
        else if (liste[0]) setIdReservation(liste[0].id);
      })
      .catch((e) => setErreur((e as Error).message))
      .finally(() => setChargement(false));
  }, [etablissementActif, reservationIdInitiale]);

  useEffect(() => {
    if (!etablissementActif || !idReservation) {
      setOccupants([]);
      return;
    }
    let actif = true;
    setChargementOccupants(true);
    apiRequete<Occupant[]>(
      `/admin/etablissements/${etablissementActif.id}/reservations/${idReservation}/occupants`,
    )
      .then((liste) => {
        if (!actif) return;
        const reservation = arrivees.find((item) => item.id === idReservation);
        const attendus =
          (reservation?.nb_adultes ?? liste.length) +
          (reservation?.nb_enfants ?? 0);
        const actuels: OccupantCheckIn[] = liste.map((occupant) => ({
          ...occupant,
          type_piece: occupant.type_piece || "PASSEPORT",
          numero_piece: occupant.numero_piece || "",
        }));
        while (actuels.length < attendus) {
          actuels.push({
            nom: "",
            prenom: "",
            telephone: null,
            est_enfant:
              actuels.filter((occupant) => !occupant.est_enfant).length >=
              (reservation?.nb_adultes ?? attendus),
            est_principal: false,
            identite_verifiee: false,
            type_piece: "PASSEPORT",
            numero_piece: "",
          });
        }
        setOccupants(actuels);
      })
      .catch((e) => {
        if (actif) setErreur((e as Error).message);
      })
      .finally(() => {
        if (actif) setChargementOccupants(false);
      });
    return () => {
      actif = false;
    };
  }, [arrivees, etablissementActif, idReservation]);

  function modifierOccupant(
    index: number,
    modification: Partial<OccupantCheckIn>,
  ) {
    setOccupants((liste) =>
      liste.map((occupant, i) =>
        i === index ? { ...occupant, ...modification } : occupant,
      ),
    );
  }

  async function verifierOccupant(index: number) {
    if (!etablissementActif || !idReservation) return;
    const occupant = occupants[index];
    if (!occupant.nom.trim() || !occupant.prenom.trim()) {
      setErreur("Saisissez le nom et le prénom de chaque voyageur.");
      return;
    }
    if (!occupant.type_piece.trim() || !occupant.numero_piece.trim()) {
      setErreur("Saisissez le type et le numéro de la pièce présentée.");
      return;
    }
    setErreur(null);
    setOccupantEnCours(String(index));
    try {
      let occupantId = occupant.id;
      if (!occupantId) {
        const crees = await apiRequete<Occupant[]>(
          `/admin/etablissements/${etablissementActif.id}/reservations/${idReservation}/occupants`,
          {
            method: "POST",
            body: JSON.stringify([
              {
                nom: occupant.nom.trim(),
                prenom: occupant.prenom.trim(),
                telephone: occupant.telephone || undefined,
                est_enfant: occupant.est_enfant,
                est_principal: false,
              },
            ]),
          },
        );
        occupantId = crees[0]?.id;
        if (!occupantId) throw new Error("Impossible d’enregistrer ce voyageur.");
        modifierOccupant(index, { id: occupantId });
      }
      const verifie = await apiRequete<Occupant>(
        `/admin/etablissements/${etablissementActif.id}/reservations/${idReservation}/occupants/${occupantId}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            type_piece: occupant.type_piece.trim(),
            numero_piece: occupant.numero_piece.trim(),
            identite_verifiee: true,
          }),
        },
      );
      modifierOccupant(index, {
        ...verifie,
        type_piece: verifie.type_piece || occupant.type_piece,
        numero_piece: verifie.numero_piece || occupant.numero_piece,
      });
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setOccupantEnCours(null);
    }
  }

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif || !peutGerer) return;
    setEnCours(true);
    setErreur(null);
    try {
      await apiRequete(
        `/admin/etablissements/${etablissementActif.id}/reception/arrivees`,
        {
          method: "POST",
          body: JSON.stringify({ id_reservation: idReservation }),
        }
      );
      navigate("/reception", {
        replace: true,
        state: { message: "Arrivée enregistrée avec succès." },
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
        <PageHeader
          titre="Enregistrer une arrivée"
          icone={<Check />}
          retourVers="/reception"
          retourLibelle="Réception"
        />
        <div className="alerte alerte-erreur">
          Vous ne disposez pas des droits nécessaires pour enregistrer une
          arrivée.
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        titre="Enregistrer une arrivée"
        description={`Réception · ${etablissementActif.nom}`}
        icone={<Check />}
        retourVers="/reception"
        retourLibelle="Réception"
        filAriane={[
          { label: "Réception", to: "/reception" },
          { label: "Arrivée" },
        ]}
      />

      <BanniereErreur message={erreur} />

      {chargement ? (
        <EtatChargement message="Chargement des arrivées attendues…" />
      ) : arrivees.length === 0 ? (
        <EtatVide
          message="Aucune arrivée n'est attendue aujourd'hui."
          action={
            <Link to="/reception" className="bouton bouton-contour">
              Retour à la réception
            </Link>
          }
        />
      ) : (
        <form onSubmit={soumettre} className="carte form-carte">
          <div className="champ-groupe">
            <label htmlFor="reservation-arrivee">
              Réservation attendue <span className="obligatoire">*</span>
            </label>
            <select
              id="reservation-arrivee"
              className="champ-controle"
              value={idReservation}
              onChange={(e) => {
                setErreur(null);
                setIdReservation(e.target.value);
              }}
              required
            >
              <option value="">Choisir une réservation</option>
              {arrivees.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.reference} · {formaterDate(r.date_arrivee)} →{" "}
                  {formaterDate(r.date_depart)} · {formaterHTG(r.montant_total_htg)}
                </option>
              ))}
            </select>
          </div>

          {idReservation && (
            <section aria-label="Vérification des voyageurs">
              <h2 className="section-titre">Voyageurs et pièces d’identité</h2>
              <p>
                Enregistrez les informations de chaque personne et confirmez la
                pièce présentée avant le check-in. Les photos des pièces ne sont
                pas enregistrées.
              </p>
              {chargementOccupants ? (
                <EtatChargement message="Chargement des voyageurs…" />
              ) : occupants.map((occupant, index) => (
                <article className="carte" key={occupant.id || `nouveau-${index}`}>
                  <strong>
                    {occupant.est_principal
                      ? "Voyageur principal"
                      : occupant.est_enfant
                        ? `Enfant ${index + 1}`
                        : `Voyageur ${index + 1}`}
                  </strong>
                  {occupant.identite_verifiee ? (
                    <p className="alerte alerte-succes">
                      Identité vérifiée : {occupant.type_piece} · {occupant.numero_piece}
                    </p>
                  ) : (
                    <>
                      <div className="grille-2">
                        <div className="champ-groupe">
                          <label htmlFor={`arrivee-nom-${index}`}>Nom *</label>
                          <input
                            id={`arrivee-nom-${index}`}
                            className="champ-controle"
                            value={occupant.nom}
                            onChange={(e) => modifierOccupant(index, { nom: e.target.value })}
                            required
                          />
                        </div>
                        <div className="champ-groupe">
                          <label htmlFor={`arrivee-prenom-${index}`}>Prénom *</label>
                          <input
                            id={`arrivee-prenom-${index}`}
                            className="champ-controle"
                            value={occupant.prenom}
                            onChange={(e) => modifierOccupant(index, { prenom: e.target.value })}
                            required
                          />
                        </div>
                        <div className="champ-groupe">
                          <label htmlFor={`arrivee-type-piece-${index}`}>Type de pièce *</label>
                          <input
                            id={`arrivee-type-piece-${index}`}
                            className="champ-controle"
                            value={occupant.type_piece}
                            onChange={(e) => modifierOccupant(index, { type_piece: e.target.value })}
                            required
                            maxLength={40}
                          />
                        </div>
                        <div className="champ-groupe">
                          <label htmlFor={`arrivee-numero-piece-${index}`}>Numéro de pièce *</label>
                          <input
                            id={`arrivee-numero-piece-${index}`}
                            className="champ-controle"
                            value={occupant.numero_piece}
                            onChange={(e) => modifierOccupant(index, { numero_piece: e.target.value })}
                            required
                            maxLength={80}
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        className="bouton bouton-contour"
                        disabled={occupantEnCours !== null}
                        onClick={() => verifierOccupant(index)}
                      >
                        {occupantEnCours === String(index)
                          ? "Vérification…"
                          : "Enregistrer et vérifier la pièce"}
                      </button>
                    </>
                  )}
                </article>
              ))}
            </section>
          )}

          <div className="alerte alerte-info">
            L'arrivée sera enregistrée avec la date du jour et l'heure actuelle.
          </div>

          <footer className="page-form-actions">
            <Link to="/reception" className="bouton bouton-contour">
              <X size={16} aria-hidden="true" />
              Annuler
            </Link>
            <button
              type="submit"
              className="bouton bouton-primaire"
              disabled={
                enCours ||
                !idReservation ||
                chargementOccupants ||
                occupants.length === 0 ||
                occupants.some(
                  (occupant) =>
                    !occupant.id ||
                    !occupant.identite_verifiee ||
                    !occupant.type_piece ||
                    !occupant.numero_piece,
                )
              }
            >
              <Clock3 size={16} aria-hidden="true" />
              {enCours ? "Enregistrement…" : "Enregistrer l'arrivée"}
            </button>
          </footer>
        </form>
      )}
    </div>
  );
}