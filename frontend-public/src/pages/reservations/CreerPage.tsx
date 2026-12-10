import { FormEvent, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { CheckCircle2, ClipboardCheck, Home, Send } from "lucide-react";
import {
  apiPublic,
  DisponibiliteChambre,
  EtablissementPublic,
  formaterHTG,
  SuiviReservation,
} from "../../api/client";
import { libelleStatut } from "../../utils/libelles";

interface EtatNavigation {
  etablissement: EtablissementPublic;
  chambre: DisponibiliteChambre;
  dateArrivee: string;
  dateDepart: string;
  nbAdultes: number;
  nbEnfants: number;
  modeSejour: "JOUR" | "HEURE";
  heureArrivee: string;
  heureDepart: string;
}

interface OccupantForm {
  nom: string;
  prenom: string;
  telephone: string;
  est_enfant: boolean;
}

export function CreerPage() {
  const location = useLocation();
  const etat = location.state as EtatNavigation | null;

  const [nom, setNom] = useState("");
  const [prenom, setPrenom] = useState("");
  const [email, setEmail] = useState("");
  const [telephone, setTelephone] = useState("");
  const [notesClient, setNotesClient] = useState("");
  const [conditionsAcceptees, setConditionsAcceptees] = useState(false);
  const [compagnons, setCompagnons] = useState<OccupantForm[]>([]);

  const [envoiEnCours, setEnvoiEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<SuiviReservation | null>(null);

  useEffect(() => {
    const nombre = Math.max(
      0,
      (etat?.nbAdultes ?? 1) - 1 + (etat?.nbEnfants ?? 0),
    );
    setCompagnons((actuels) =>
      Array.from(
        { length: nombre },
        (_, index) =>
          actuels[index]
            ? {
                ...actuels[index],
                est_enfant: index >= (etat?.nbAdultes ?? 1) - 1,
              }
            : {
                nom: "",
                prenom: "",
                telephone: "",
                est_enfant: index >= (etat?.nbAdultes ?? 1) - 1,
              },
      ),
    );
  }, [etat?.nbAdultes, etat?.nbEnfants]);

  if (!etat) {
    return (
      <div className="conteneur" style={{ padding: "2rem 1.25rem" }}>
        <div className="carte">
          <h2>Aucune chambre sélectionnée</h2>
          <p>Veuillez d'abord rechercher une disponibilité dans notre hôtel.</p>
          <Link to="/" className="bouton bouton-primaire">
            <Home size={17} aria-hidden="true" />
            Retour à l'accueil
          </Link>
        </div>
      </div>
    );
  }

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (!etat) return;
    setErreur(null);
    setEnvoiEnCours(true);
    try {
      const res = await apiPublic.creerReservation({
        id_etablissement: etat.etablissement.id,
        ids_chambres: [etat.chambre.id_chambre],
        date_arrivee: etat.dateArrivee,
        date_depart: etat.dateDepart,
        mode_sejour: etat.modeSejour,
        ...(etat.modeSejour === "HEURE"
          ? {
              date_heure_arrivee: new Date(
                `${etat.dateArrivee}T${etat.heureArrivee}`,
              ).toISOString(),
              date_heure_depart: new Date(
                `${etat.dateDepart}T${etat.heureDepart}`,
              ).toISOString(),
            }
          : {}),
        nb_adultes: etat.nbAdultes,
        nb_enfants: etat.nbEnfants,
        nom,
        prenom,
        email,
        telephone,
        occupants: [
          {
            nom,
            prenom,
            telephone,
            est_principal: true,
            est_enfant: false,
          },
          ...compagnons.map((occupant) => ({
            ...occupant,
            est_principal: false,
          })),
        ],
        notes_client: notesClient || undefined,
        conditions_acceptees: conditionsAcceptees,
      });
      setConfirmation(res);
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setEnvoiEnCours(false);
    }
  }

  if (confirmation) {
    return (
      <div className="conteneur" style={{ padding: "2.5rem 1.25rem", maxWidth: "720px" }}>
        <div className="carte">
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", color: "var(--success)" }}>
            <CheckCircle2 size={28} />
            <h1 style={{ margin: 0, fontSize: "1.5rem" }}>Demande de réservation enregistrée</h1>
          </div>
          <div className="alerte alerte-succes" style={{ marginTop: "1rem" }}>
            {confirmation.message_statut}
          </div>
          <dl className="reservation-recap-dl">
            <dt><strong>Référence :</strong></dt>
            <dd style={{ margin: 0 }}><span className="badge">{confirmation.reference}</span></dd>
            <dt><strong>Statut actuel :</strong></dt>
            <dd style={{ margin: 0 }}>{libelleStatut(confirmation.statut)}</dd>
            <dt><strong>Établissement :</strong></dt>
            <dd style={{ margin: 0 }}>{confirmation.etablissement_nom}</dd>
            <dt><strong>Séjour :</strong></dt>
            <dd style={{ margin: 0 }}>
              {confirmation.mode_sejour === "HEURE" &&
              confirmation.date_heure_arrivee &&
              confirmation.date_heure_depart
                ? `Du ${new Date(confirmation.date_heure_arrivee).toLocaleString()} au ${new Date(confirmation.date_heure_depart).toLocaleString()}`
                : `Du ${confirmation.date_arrivee} au ${confirmation.date_depart}`}
            </dd>
            <dt><strong>Montant estimé :</strong></dt>
            <dd style={{ margin: 0 }}><strong>{formaterHTG(confirmation.montant_total_htg)}</strong></dd>
          </dl>
          <div className="reservation-recap-actions">
            <Link to={`/suivi?reference=${encodeURIComponent(confirmation.reference)}&email=${encodeURIComponent(email)}`} className="bouton bouton-primaire">
              <ClipboardCheck size={17} aria-hidden="true" />
              Suivre ma réservation
            </Link>
            <Link to="/" className="bouton bouton-contour">
              <Home size={17} aria-hidden="true" />
              Retour à l'accueil
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="conteneur" style={{ padding: "2rem 1.25rem" }}>
      <h1 style={{ marginTop: 0 }}>Finaliser votre réservation</h1>
      <div className="grille reservation-finalisation-grille">
        <form onSubmit={soumettre} className="carte">
          <h2 style={{ marginTop: 0 }}>Vos coordonnées</h2>
          {erreur && <div className="alerte alerte-erreur" role="alert">{erreur}</div>}

          <div className="grille grille-2">
            <div className="champ-groupe">
              <label htmlFor="nom">Nom <span className="champ-requis">*</span></label>
              <input id="nom" className="champ-controle" value={nom} onChange={(e) => setNom(e.target.value)} required />
            </div>
            <div className="champ-groupe">
              <label htmlFor="prenom">Prénom <span className="champ-requis">*</span></label>
              <input id="prenom" className="champ-controle" value={prenom} onChange={(e) => setPrenom(e.target.value)} required />
            </div>
          </div>

          {compagnons.length > 0 && (
            <section aria-label="Autres voyageurs">
              <h3>Informations des autres voyageurs</h3>
              {compagnons.map((occupant, index) => (
                <div className="grille grille-2" key={index}>
                  <div className="champ-groupe">
                    <label htmlFor={`occupant-${index}-nom`}>
                        Nom de {occupant.est_enfant ? "l'enfant" : `l'adulte ${index + 2}`} <span className="champ-requis">*</span>
                    </label>
                    <input
                      id={`occupant-${index}-nom`}
                      className="champ-controle"
                      value={occupant.nom}
                      onChange={(e) =>
                        setCompagnons((actuels) =>
                          actuels.map((item, i) =>
                            i === index ? { ...item, nom: e.target.value } : item,
                          ),
                        )
                      }
                      required
                    />
                  </div>
                  <div className="champ-groupe">
                    <label htmlFor={`occupant-${index}-prenom`}>Prénom <span className="champ-requis">*</span></label>
                    <input
                      id={`occupant-${index}-prenom`}
                      className="champ-controle"
                      value={occupant.prenom}
                      onChange={(e) =>
                        setCompagnons((actuels) =>
                          actuels.map((item, i) =>
                            i === index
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
            </section>
          )}

          <div className="grille grille-2">
            <div className="champ-groupe">
              <label htmlFor="email">Adresse courriel <span className="champ-requis">*</span></label>
              <input id="email" type="email" className="champ-controle" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="champ-groupe">
              <label htmlFor="telephone">Téléphone <span className="champ-requis">*</span></label>
              <input id="telephone" type="tel" inputMode="tel" pattern="\+?[0-9][0-9 .\(\)\-]*" minLength={7} maxLength={50} className="champ-controle" placeholder="+509..." value={telephone} onChange={(e) => setTelephone(e.target.value)} required />
            </div>
          </div>

          <div className="champ-groupe">
            <label htmlFor="notes">Demandes particulières</label>
            <textarea id="notes" rows={3} className="champ-controle" value={notesClient} onChange={(e) => setNotesClient(e.target.value)} />
          </div>

          <div className="conditions-reservation">
            <input
              id="conditions"
              type="checkbox"
              checked={conditionsAcceptees}
              onChange={(e) => setConditionsAcceptees(e.target.checked)}
              required
            />
            <label htmlFor="conditions">
              J'accepte les conditions de réservation et la politique d'annulation de l'établissement <span className="champ-requis">*</span>
            </label>
          </div>

          <button type="submit" className="bouton bouton-primaire" disabled={envoiEnCours}>
            <Send size={17} aria-hidden="true" />
            {envoiEnCours ? "Envoi en cours..." : "Envoyer la demande de réservation"}
          </button>
        </form>

        <aside className="carte" style={{ background: "var(--surface-alt)" }}>
          <h2 style={{ marginTop: 0 }}>Récapitulatif</h2>
          <p><strong>{etat.etablissement.nom}</strong></p>
          <p style={{ margin: "0.25rem 0" }}>
            {etat.chambre.nom_categorie} — Chambre {etat.chambre.numero}
          </p>
          <p style={{ margin: "0.25rem 0", color: "var(--text-muted)" }}>
            {etat.modeSejour === "JOUR"
              ? `Du ${etat.dateArrivee} au ${etat.dateDepart} (${etat.chambre.nb_nuits} nuit(s))`
              : `Le ${etat.dateArrivee}, de ${etat.heureArrivee} à ${etat.heureDepart} (${etat.chambre.nb_heures} heure(s) facturée(s))`}
          </p>
          <p style={{ margin: "0.25rem 0", color: "var(--text-muted)" }}>
            {etat.nbAdultes} adulte(s) · {etat.nbEnfants} enfant(s)
          </p>
          <hr style={{ border: "none", borderTop: "1px solid var(--border)", margin: "1rem 0" }} />
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "1.1rem", fontWeight: 700 }}>
            <span>Total estimé</span>
            <span style={{ color: "var(--primary)" }}>{formaterHTG(etat.chambre.montant_total_htg)}</span>
          </div>
          <small style={{ display: "block", marginTop: "0.5rem", color: "var(--text-muted)" }}>
            Aucun paiement en ligne n'est débité à cette étape. Un acompte partiel peut être payé à l'hôtel lors de votre arrivée.
          </small>
        </aside>
      </div>
    </div>
  );
}
