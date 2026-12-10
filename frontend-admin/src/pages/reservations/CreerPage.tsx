import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CalendarPlus, Check, X } from "lucide-react";
import { apiRequete, ReponsePaginee } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import { BanniereErreur, EtatChargement } from "../../components/Etats";
import { Chambre, Client, Reservation } from "./_types";

function lendemainISO(date: string): string {
  const lendemain = new Date(`${date}T00:00:00Z`);
  lendemain.setUTCDate(lendemain.getUTCDate() + 1);
  return lendemain.toISOString().slice(0, 10);
}

export function CreerPage() {
  const { etablissementActif, aPermission } = utiliserAuth();
  const navigate = useNavigate();

  const peutGerer = aPermission("reservation.gerer");

  const [clients, setClients] = useState<Client[]>([]);
  const [chambres, setChambres] = useState<Chambre[]>([]);
  const [idClient, setIdClient] = useState("");
  const [idChambre, setIdChambre] = useState("");
  const [dateArrivee, setDateArrivee] = useState("");
  const [dateDepart, setDateDepart] = useState("");
  const [modeSejour, setModeSejour] = useState<"JOUR" | "HEURE">("JOUR");
  const [heureArrivee, setHeureArrivee] = useState("15:00");
  const [heureDepart, setHeureDepart] = useState("18:00");
  const [nbAdultes, setNbAdultes] = useState(2);
  const [nbEnfants, setNbEnfants] = useState(0);
  const [occupants, setOccupants] = useState([
    { nom: "", prenom: "", est_enfant: false },
    { nom: "", prenom: "", est_enfant: false },
  ]);
  const [chargement, setChargement] = useState(true);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!etablissementActif) return;
    setChargement(true);
    setErreur(null);
    Promise.all([
      apiRequete<ReponsePaginee<Client>>(
        `/admin/etablissements/${etablissementActif.id}/clients?taille=100`
      ),
      apiRequete<Chambre[]>(
        `/admin/etablissements/${etablissementActif.id}/hebergement/chambres`
      ),
    ])
      .then(([listeClients, listeChambres]) => {
        setClients(listeClients.elements);
        setChambres(listeChambres);
        if (listeClients.elements[0]) setIdClient(listeClients.elements[0].id);
        if (listeChambres[0]) setIdChambre(listeChambres[0].id);
      })
      .catch((e) => setErreur((e as Error).message))
      .finally(() => setChargement(false));
  }, [etablissementActif]);

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif || !peutGerer) return;
    if (modeSejour === "JOUR" && dateDepart <= dateArrivee) {
      setErreur("Pour un séjour par jour, le départ doit être après l’arrivée.");
      return;
    }
    if (modeSejour === "HEURE") {
      const arrivee = new Date(`${dateArrivee}T${heureArrivee}`);
      const depart = new Date(`${dateDepart}T${heureDepart}`);
      if (
        Number.isNaN(arrivee.getTime()) ||
        Number.isNaN(depart.getTime()) ||
        depart.getTime() - arrivee.getTime() < 60 * 60 * 1000
      ) {
        setErreur("Un séjour à l’heure doit durer au moins une heure.");
        return;
      }
    }
    setEnCours(true);
    setErreur(null);
    try {
      await apiRequete<Reservation>(
        `/admin/etablissements/${etablissementActif.id}/reservations`,
        {
          method: "POST",
          body: JSON.stringify({
            id_client: idClient,
            ids_chambres: [idChambre],
            date_arrivee: dateArrivee,
            date_depart: dateDepart,
            mode_sejour: modeSejour,
            ...(modeSejour === "HEURE"
              ? {
                  date_heure_arrivee: new Date(
                    `${dateArrivee}T${heureArrivee}`,
                  ).toISOString(),
                  date_heure_depart: new Date(
                    `${dateDepart}T${heureDepart}`,
                  ).toISOString(),
                }
              : {}),
            nb_adultes: nbAdultes,
            nb_enfants: nbEnfants,
            occupants: occupants.map((occupant, index) => ({
              ...occupant,
              est_enfant: index >= nbAdultes,
              est_principal: index === 0,
            })),
            statut_initial: "CONFIRMEE",
          }),
        }
      );
      navigate("/reservations", {
        replace: true,
        state: { message: "Réservation créée et confirmée." },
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
        <PageHeader titre="Créer une réservation" icone={<CalendarPlus />} />
        <div className="alerte alerte-erreur">
          Vous ne disposez pas des droits nécessaires pour gérer les réservations.
        </div>
      </div>
    );
  }

  const formulairePret =
    clients.length > 0 &&
    chambres.length > 0 &&
    Boolean(idClient) &&
    Boolean(idChambre) &&
    Boolean(dateArrivee) &&
    Boolean(dateDepart) &&
    occupants.length === nbAdultes + nbEnfants &&
    occupants.every((occupant) => occupant.nom.trim() && occupant.prenom.trim());

  function ajusterVoyageurs(adultes: number, enfants: number) {
    setOccupants((current) =>
      Array.from(
        { length: adultes + enfants },
        (_, index) => ({
          ...(current[index] ?? { nom: "", prenom: "" }),
          est_enfant: index >= adultes,
        }),
      ),
    );
    setNbAdultes(adultes);
    setNbEnfants(enfants);
  }

  return (
    <div>
      <PageHeader
        titre="Créer une réservation"
        description={`Gestion des réservations · ${etablissementActif.nom}`}
        icone={<CalendarPlus />}
        retourVers="/reservations"
        retourLibelle="Liste des réservations"
        filAriane={[
          { label: "Réservations", to: "/reservations" },
          { label: "Créer" },
        ]}
      />

      <BanniereErreur message={erreur} />

      {chargement ? (
        <EtatChargement message="Chargement des données…" />
      ) : (
        <>
          {clients.length === 0 && (
            <div className="alerte alerte-erreur">
              Aucun client disponible. Créez un client avant de faire une
              réservation.
            </div>
          )}
          {chambres.length === 0 && (
            <div className="alerte alerte-erreur">
              Aucune chambre disponible. Ajoutez une chambre avant de faire une
              réservation.
            </div>
          )}

          <form className="carte form-carte" onSubmit={soumettre}>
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
              <label htmlFor="reservation-client">
                Client <span className="obligatoire">*</span>
              </label>
              <select
                id="reservation-client"
                className="champ-controle"
                value={idClient}
                onChange={(e) => setIdClient(e.target.value)}
                required
                disabled={clients.length === 0}
              >
                <option value="">Choisir un client</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.prenom} {c.nom}
                  </option>
                ))}
              </select>
            </div>

            <div className="champ-groupe">
              <label htmlFor="reservation-chambre">
                Chambre <span className="obligatoire">*</span>
              </label>
              <select
                id="reservation-chambre"
                className="champ-controle"
                value={idChambre}
                onChange={(e) => setIdChambre(e.target.value)}
                required
                disabled={chambres.length === 0}
              >
                <option value="">Choisir une chambre</option>
                {chambres.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    Chambre {ch.numero}
                  </option>
                ))}
              </select>
            </div>

            <div className="grille-2">
              <div className="champ-groupe">
                <label htmlFor="reservation-arrivee">
                  Date d'arrivée <span className="obligatoire">*</span>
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
                    <label htmlFor="reservation-heure-arrivee">Heure d'arrivée *</label>
                    <input
                      id="reservation-heure-arrivee"
                      type="time"
                      className="champ-controle"
                      value={heureArrivee}
                      onChange={(e) => setHeureArrivee(e.target.value)}
                      required
                    />
                  </div>
                  <div className="champ-groupe">
                    <label htmlFor="reservation-heure-depart">Heure de départ *</label>
                    <input
                      id="reservation-heure-depart"
                      type="time"
                      className="champ-controle"
                      value={heureDepart}
                      onChange={(e) => setHeureDepart(e.target.value)}
                      required
                    />
                  </div>
                </>
              )}
              <div className="champ-groupe">
                <label htmlFor="reservation-depart">
                  Date de départ <span className="obligatoire">*</span>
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
                  onChange={(e) =>
                    ajusterVoyageurs(Number(e.target.value), nbEnfants)
                  }
                  required
                />
              </div>
              <div className="champ-groupe">
                <label htmlFor="reservation-enfants">Nombre d'enfants</label>
                <input
                  id="reservation-enfants"
                  type="number"
                  min={0}
                  max={50}
                  className="champ-controle"
                  value={nbEnfants}
                  onChange={(e) =>
                    ajusterVoyageurs(nbAdultes, Number(e.target.value))
                  }
                />
              </div>
            </div>

            <section>
              <h2 className="section-titre">Personnes de la chambre</h2>
              <div className="grille grille-2">
                {occupants.map((occupant, index) => (
                  <div className="grille-2" key={index}>
                    <div className="champ-groupe">
                      <label htmlFor={`occupant-${index}-nom`}>
                        Nom {index === 0 ? "(principal)" : index + 1} *
                      </label>
                      <input
                        id={`occupant-${index}-nom`}
                        className="champ-controle"
                        value={occupant.nom}
                        onChange={(e) =>
                          setOccupants((items) =>
                            items.map((item, current) =>
                              current === index
                                ? { ...item, nom: e.target.value }
                                : item,
                            ),
                          )
                        }
                        required
                      />
                    </div>
                    <div className="champ-groupe">
                      <label htmlFor={`occupant-${index}-prenom`}>Prénom *</label>
                      <input
                        id={`occupant-${index}-prenom`}
                        className="champ-controle"
                        value={occupant.prenom}
                        onChange={(e) =>
                          setOccupants((items) =>
                            items.map((item, current) =>
                              current === index
                                ? { ...item, prenom: e.target.value }
                                : item,
                            ),
                          )
                        }
                        required
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <footer className="page-form-actions">
              <Link to="/reservations" className="bouton bouton-contour">
                <X size={16} aria-hidden="true" />
                Annuler
              </Link>
              <button
                type="submit"
                className="bouton bouton-primaire"
                disabled={enCours || !formulairePret}
              >
                <Check size={16} aria-hidden="true" />
                {enCours ? "Création…" : "Créer et confirmer"}
              </button>
            </footer>
          </form>
        </>
      )}
    </div>
  );
}