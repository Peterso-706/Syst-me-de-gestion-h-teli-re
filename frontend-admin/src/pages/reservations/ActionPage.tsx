import { FormEvent, useEffect, useState } from "react";
import { ArrowLeft, Ban, CalendarPlus, Eye, Save, UserPlus } from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { apiRequete, formaterHTG, ReponsePaginee } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import { libelleCanal, libelleStatut } from "../../utils/libelles";

interface Reservation {
  id: string;
  reference: string;
  canal: string;
  date_arrivee: string;
  date_depart: string;
  nb_adultes: number;
  statut: string;
  montant_total_htg: string;
}

interface Client {
  id: string;
  nom: string;
  prenom: string;
}

interface Chambre {
  id: string;
  numero: string;
}

interface Occupant {
  id: string;
  nom: string;
  prenom: string;
  telephone: string | null;
  est_principal: boolean;
}

type ActionReservation = "creer" | "detail" | "modifier" | "annuler";

export function ActionReservationPage({ action }: { action: ActionReservation }) {
  const { id } = useParams<{ id: string }>();
  const { etablissementActif, aPermission } = utiliserAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [reservation, setReservation] = useState<Reservation | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [chambres, setChambres] = useState<Chambre[]>([]);
  const [occupants, setOccupants] = useState<Occupant[]>([]);
  const [idClient, setIdClient] = useState("");
  const [idChambre, setIdChambre] = useState("");
  const [dateArrivee, setDateArrivee] = useState("");
  const [dateDepart, setDateDepart] = useState("");
  const [nbAdultes, setNbAdultes] = useState(2);
  const [motif, setMotif] = useState("");
  const [occNom, setOccNom] = useState("");
  const [occPrenom, setOccPrenom] = useState("");
  const [occTelephone, setOccTelephone] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [chargement, setChargement] = useState(action !== "creer");
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    if (!etablissementActif) return;
    const idEtablissement = etablissementActif.id;
    const demandes: Promise<void>[] = [];
    if (action === "creer") {
      demandes.push(
        Promise.all([
          apiRequete<ReponsePaginee<Client>>(`/admin/etablissements/${idEtablissement}/clients?taille=100`),
          apiRequete<Chambre[]>(`/admin/etablissements/${idEtablissement}/hebergement/chambres`),
        ]).then(([listeClients, listeChambres]) => {
          setClients(listeClients.elements);
          setChambres(listeChambres);
          if (listeClients.elements[0]) setIdClient(listeClients.elements[0].id);
          if (listeChambres[0]) setIdChambre(listeChambres[0].id);
        })
      );
    }
    if (action !== "creer" && id) {
      setChargement(true);
      demandes.push(
        apiRequete<Reservation>(`/admin/etablissements/${idEtablissement}/reservations/${id}`)
          .then(setReservation)
          .then(() => {
            if (action === "detail") {
              return apiRequete<Occupant[]>(`/admin/etablissements/${idEtablissement}/reservations/${id}/occupants`)
                .then(setOccupants);
            }
          })
          .then(() => {
            if (action !== "detail") return;
            return apiRequete<ReponsePaginee<Client>>(`/admin/etablissements/${idEtablissement}/clients?taille=100`)
              .then((r) => setClients(r.elements));
          })
          .catch((e: Error) => setErreur(e.message))
          .finally(() => setChargement(false))
      );
    }
    void Promise.all(demandes).catch((e: Error) => setErreur(e.message));
  }, [action, etablissementActif, id]);

  useEffect(() => {
    if (!reservation) return;
    setDateArrivee(reservation.date_arrivee);
    setDateDepart(reservation.date_depart);
    setNbAdultes(reservation.nb_adultes);
  }, [reservation]);

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif || !aPermission("reservation.gerer")) return;
    setErreur(null);
    setEnvoi(true);
    try {
      const base = `/admin/etablissements/${etablissementActif.id}/reservations`;
      if (action === "creer") {
        await apiRequete<Reservation>(base, {
          method: "POST",
          body: JSON.stringify({
            id_client: idClient,
            ids_chambres: [idChambre],
            date_arrivee: dateArrivee,
            date_depart: dateDepart,
            nb_adultes: nbAdultes,
            statut_initial: "CONFIRMEE",
          }),
        });
        navigate("/reservations", { replace: true, state: { message: "Réservation créée et confirmée." } });
      } else if (action === "modifier" && id) {
        await apiRequete(`${base}/${id}`, {
          method: "PATCH",
          body: JSON.stringify({
            date_arrivee: dateArrivee,
            date_depart: dateDepart,
            nb_adultes: nbAdultes,
          }),
        });
        navigate(`/reservations/${id}`, { replace: true, state: { message: "Réservation modifiée." } });
      } else if (action === "annuler" && id) {
        await apiRequete(`${base}/${id}/statut`, {
          method: "POST",
          body: JSON.stringify({ nouveau_statut: "ANNULEE", motif }),
        });
        navigate("/reservations", { replace: true, state: { message: "Réservation annulée." } });
      }
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setEnvoi(false);
    }
  }

  async function ajouterOccupant(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif || !id || !aPermission("reservation.gerer")) return;
    setErreur(null);
    try {
      const liste = await apiRequete<Occupant[]>(
        `/admin/etablissements/${etablissementActif.id}/reservations/${id}/occupants`,
        {
          method: "POST",
          body: JSON.stringify([{
            nom: occNom,
            prenom: occPrenom,
            telephone: occTelephone || undefined,
            est_principal: false,
          }]),
        }
      );
      setOccupants(liste);
      setOccNom("");
      setOccPrenom("");
      setOccTelephone("");
    } catch (e) {
      setErreur((e as Error).message);
    }
  }

  if (!etablissementActif) return <div className="carte">Aucun établissement sélectionné.</div>;
  if (chargement) return <div className="carte">Chargement de la réservation…</div>;
  if (action !== "detail" && !aPermission("reservation.gerer")) {
    return <div className="alerte alerte-erreur">Vous ne disposez pas des droits nécessaires pour gérer les réservations.</div>;
  }
  if (action !== "creer" && !reservation) {
    return <div className="alerte alerte-erreur">{erreur || "Réservation introuvable."}</div>;
  }
  if (action === "annuler" && reservation && !["EN_ATTENTE", "CONFIRMEE"].includes(reservation.statut)) {
    return (
      <section className="carte">
        <p>Cette réservation ne peut pas être annulée depuis son statut actuel : {libelleStatut(reservation.statut)}.</p>
        <Link className="bouton bouton-contour" to="/reservations"><ArrowLeft size={17} /> Retour aux réservations</Link>
      </section>
    );
  }

  const titre = {
    creer: "Créer une réservation",
    detail: "Détail de la réservation",
    modifier: "Modifier la réservation",
    annuler: "Annuler la réservation",
  }[action];
  const icon = action === "creer" ? <CalendarPlus /> : action === "detail" ? <Eye /> : action === "annuler" ? <Ban /> : <Save />;

  return (
    <div>
      <PageHeader titre={titre} icone={icon} description={`Gestion des réservations · ${etablissementActif.nom}`} />
      {typeof (location.state as { message?: unknown } | null)?.message === "string" && (
        <div className="alerte alerte-succes" role="status">{(location.state as { message: string }).message}</div>
      )}
      {erreur && <div className="alerte alerte-erreur" role="alert">{erreur}</div>}
      {action === "detail" && reservation ? (
        <div className="grille">
          <section className="carte">
            <h2>{reservation.reference}</h2>
            <dl className="grille-2">
              <div><dt>Statut</dt><dd><span className="badge">{libelleStatut(reservation.statut)}</span></dd></div>
              <div><dt>Canal</dt><dd>{libelleCanal(reservation.canal)}</dd></div>
              <div><dt>Arrivée</dt><dd>{reservation.date_arrivee}</dd></div>
              <div><dt>Départ</dt><dd>{reservation.date_depart}</dd></div>
              <div><dt>Adultes</dt><dd>{reservation.nb_adultes}</dd></div>
              <div><dt>Montant</dt><dd>{formaterHTG(reservation.montant_total_htg)}</dd></div>
            </dl>
            <div className="page-form-actions">
              <Link className="bouton bouton-contour" to="/reservations"><ArrowLeft size={17} /> Retour à la liste</Link>
              {aPermission("reservation.gerer") && reservation.statut === "CONFIRMEE" && <>
                <Link className="bouton bouton-primaire" to={`/reservations/${reservation.id}/modifier`}><Save size={17} /> Modifier</Link>
                <Link className="bouton bouton-danger" to={`/reservations/${reservation.id}/annuler`}><Ban size={17} /> Annuler</Link>
              </>}
            </div>
          </section>
          <section className="carte">
            <h2>Occupants</h2>
            {occupants.length ? <ul>{occupants.map((o) => <li key={o.id}>{o.prenom} {o.nom}{o.est_principal ? " · principal" : ""}{o.telephone ? ` · ${o.telephone}` : ""}</li>)}</ul> : <p>Aucun occupant additionnel.</p>}
            {aPermission("reservation.gerer") && (
              <form onSubmit={ajouterOccupant}>
                <div className="grille-2">
                  <div className="champ-groupe"><label htmlFor="occupant-nom">Nom *</label><input id="occupant-nom" className="champ-controle" value={occNom} onChange={(e) => setOccNom(e.target.value)} required /></div>
                  <div className="champ-groupe"><label htmlFor="occupant-prenom">Prénom *</label><input id="occupant-prenom" className="champ-controle" value={occPrenom} onChange={(e) => setOccPrenom(e.target.value)} required /></div>
                  <div className="champ-groupe"><label htmlFor="occupant-telephone">Téléphone</label><input id="occupant-telephone" className="champ-controle" value={occTelephone} onChange={(e) => setOccTelephone(e.target.value)} /></div>
                </div>
                <button className="bouton bouton-primaire" type="submit"><UserPlus size={17} /> Ajouter l’occupant</button>
              </form>
            )}
          </section>
        </div>
      ) : (
        <form className="carte" onSubmit={soumettre}>
          {action === "creer" && <>
            <div className="champ-groupe"><label htmlFor="reservation-client">Client *</label><select id="reservation-client" className="champ-controle" value={idClient} onChange={(e) => setIdClient(e.target.value)} required><option value="">Choisir un client</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.prenom} {c.nom}</option>)}</select></div>
            <div className="champ-groupe"><label htmlFor="reservation-chambre">Chambre *</label><select id="reservation-chambre" className="champ-controle" value={idChambre} onChange={(e) => setIdChambre(e.target.value)} required><option value="">Choisir une chambre</option>{chambres.map((ch) => <option key={ch.id} value={ch.id}>Chambre {ch.numero}</option>)}</select></div>
          </>}
          {reservation && <p><strong>Référence :</strong> {reservation.reference}</p>}
          {action !== "annuler" ? <>
            <div className="grille-2">
              <div className="champ-groupe"><label htmlFor="reservation-arrivee">Date d’arrivée *</label><input id="reservation-arrivee" type="date" className="champ-controle" value={dateArrivee} onChange={(e) => setDateArrivee(e.target.value)} required /></div>
              <div className="champ-groupe"><label htmlFor="reservation-depart">Date de départ *</label><input id="reservation-depart" type="date" className="champ-controle" value={dateDepart} onChange={(e) => setDateDepart(e.target.value)} required /></div>
              <div className="champ-groupe"><label htmlFor="reservation-adultes">Nombre d’adultes *</label><input id="reservation-adultes" type="number" min={1} max={50} className="champ-controle" value={nbAdultes} onChange={(e) => setNbAdultes(Number(e.target.value))} required /></div>
            </div>
          </> : <div className="champ-groupe"><label htmlFor="reservation-motif">Motif d’annulation *</label><textarea id="reservation-motif" className="champ-controle" value={motif} onChange={(e) => setMotif(e.target.value)} required rows={4} /></div>}
          <footer className="page-form-actions">
            <Link className="bouton bouton-contour" to="/reservations"><ArrowLeft size={17} /> Retour</Link>
            <button type="submit" className={`bouton ${action === "annuler" ? "bouton-danger" : "bouton-primaire"}`} disabled={envoi || (action === "creer" && (!clients.length || !chambres.length))}>
              {icon}{envoi ? "Traitement…" : action === "creer" ? "Créer et confirmer" : action === "annuler" ? "Confirmer l’annulation" : "Enregistrer"}
            </button>
          </footer>
        </form>
      )}
    </div>
  );
}
