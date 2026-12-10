import { FormEvent, useEffect, useState } from "react";
import { ArrowLeft, BedDouble, Check, Clock3, Eye, ReceiptText } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { apiRequete, formaterHTG } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import { libelleStatut } from "../../utils/libelles";

interface Reservation {
  id: string;
  reference: string;
  date_arrivee: string;
  date_depart: string;
  montant_total_htg: string;
}

interface Sejour {
  id: string;
  id_reservation: string;
  id_chambre_actuelle: string;
  statut: string;
  date_arrivee_reelle: string;
  date_depart_prevue: string;
}

interface Chambre {
  id: string;
  numero: string;
  statut_commercial: string;
  etat_operationnel: string;
}

type ActionSejour = "arrivee" | "detail" | "chambre" | "prestation" | "depart";

export function ActionSejourPage({ action }: { action: ActionSejour }) {
  const { id } = useParams<{ id: string }>();
  const { etablissementActif, aPermission } = utiliserAuth();
  const navigate = useNavigate();
  const [reservation, setReservation] = useState<Reservation | null>(null);
  const [sejour, setSejour] = useState<Sejour | null>(null);
  const [arrivees, setArrivees] = useState<Reservation[]>([]);
  const [chambres, setChambres] = useState<Chambre[]>([]);
  const [idReservation, setIdReservation] = useState("");
  const [idChambre, setIdChambre] = useState("");
  const [motif, setMotif] = useState("");
  const [libelle, setLibelle] = useState("");
  const [quantite, setQuantite] = useState("1");
  const [prix, setPrix] = useState("500.00");
  const [erreur, setErreur] = useState<string | null>(null);
  const [chargement, setChargement] = useState(true);
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    if (!etablissementActif) return;
    const base = `/admin/etablissements/${etablissementActif.id}/reception`;
    const charger = async () => {
      try {
        if (action === "arrivee") {
          const liste = await apiRequete<Reservation[]>(`${base}/arrivees-attendues`);
          setArrivees(liste);
          if (liste[0]) setIdReservation(liste[0].id);
        }
        if (action !== "arrivee") {
          const sejours = await apiRequete<Sejour[]>(`${base}/sejours`);
          const trouve = sejours.find((element) => element.id === id);
          if (!trouve) throw new Error("Séjour introuvable.");
          setSejour(trouve);
          const arriveesChargees = await apiRequete<Reservation[]>(`${base}/arrivees-attendues`);
          if (aPermission("reservation.lire")) {
            const reservationDetail = await apiRequete<Reservation>(
              `/admin/etablissements/${etablissementActif.id}/reservations/${trouve.id_reservation}`
            );
            setReservation(reservationDetail);
          }
        }
        if (action === "chambre" || action === "detail") {
          const listeChambres = await apiRequete<Chambre[]>(`/admin/etablissements/${etablissementActif.id}/hebergement/chambres`);
          setChambres(listeChambres);
          if (listeChambres[0]) setIdChambre(listeChambres[0].id);
        }
      } catch (e) {
        setErreur((e as Error).message);
      } finally {
        setChargement(false);
      }
    };
    void charger();
  }, [action, aPermission, etablissementActif, id]);

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif || !aPermission("reception.gerer")) return;
    setErreur(null);
    setEnvoi(true);
    try {
      const base = `/admin/etablissements/${etablissementActif.id}/reception`;
      if (action === "arrivee") {
        await apiRequete(`${base}/arrivees`, { method: "POST", body: JSON.stringify({ id_reservation: idReservation }) });
      } else if (action === "chambre" && id && sejour) {
        await apiRequete(`${base}/sejours/${id}/changement-chambre`, {
          method: "POST",
          body: JSON.stringify({ id_nouvelle_chambre: idChambre, motif }),
        });
      } else if (action === "prestation" && id) {
        await apiRequete(`${base}/sejours/${id}/prestations`, {
          method: "POST",
          body: JSON.stringify({ libelle, quantite, prix_unitaire_htg: prix }),
        });
      } else if (action === "depart" && id) {
        const resultat = await apiRequete<{ solde_restant_htg: string }>(`${base}/sejours/${id}/depart`, {
          method: "POST",
          body: JSON.stringify({ autoriser_solde_ouvert: false }),
        });
        navigate("/reception", {
          replace: true,
          state: { message: `Départ enregistré. Solde restant : ${formaterHTG(resultat.solde_restant_htg)}.` },
        });
        return;
      }
      navigate("/reception", { replace: true, state: { message: "Opération enregistrée avec succès." } });
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setEnvoi(false);
    }
  }

  if (!etablissementActif) return <div className="carte">Aucun établissement sélectionné.</div>;
  if (chargement) return <div className="carte">Chargement des informations de réception…</div>;
  if (action !== "arrivee" && !sejour) return <div className="alerte alerte-erreur">{erreur || "Séjour introuvable."}</div>;
  if (action !== "detail" && !aPermission("reception.gerer")) {
    return <div className="alerte alerte-erreur">Vous ne disposez pas des droits nécessaires pour gérer les séjours.</div>;
  }
  if (action === "chambre" && !aPermission("chambre.lire")) {
    return <div className="alerte alerte-erreur">Vous ne disposez pas des droits nécessaires pour choisir une chambre.</div>;
  }

  const titres = {
    arrivee: "Enregistrer une arrivée",
    detail: "Détail du séjour",
    chambre: "Changer la chambre",
    prestation: "Ajouter une prestation",
    depart: "Enregistrer le départ",
  };
  const icones = {
    arrivee: <Check />,
    detail: <Eye />,
    chambre: <BedDouble />,
    prestation: <ReceiptText />,
    depart: <Clock3 />,
  };

  return (
    <div>
      <PageHeader titre={titres[action]} icone={icones[action]} description={`Réception · ${etablissementActif.nom}`} />
      {erreur && <div className="alerte alerte-erreur" role="alert">{erreur}</div>}
      {action === "detail" && sejour ? (
        <section className="carte">
          <dl className="grille-2">
            <div><dt>Référence réservation</dt><dd>{reservation?.reference || sejour.id_reservation}</dd></div>
            <div><dt>Statut</dt><dd>{libelleStatut(sejour.statut)}</dd></div>
            <div><dt>Arrivée réelle</dt><dd>{sejour.date_arrivee_reelle}</dd></div>
            <div><dt>Départ prévu</dt><dd>{sejour.date_depart_prevue}</dd></div>
            <div><dt>Chambre actuelle</dt><dd>{chambres.find((c) => c.id === sejour.id_chambre_actuelle)?.numero || sejour.id_chambre_actuelle}</dd></div>
          </dl>
          <footer className="page-form-actions">
            <Link className="bouton bouton-contour" to="/reception"><ArrowLeft size={17} /> Retour à la réception</Link>
            {aPermission("reception.gerer") && <>
              <Link className="bouton bouton-contour" to={`/reception/${sejour.id}/modifier`}><BedDouble size={17} /> Changer de chambre</Link>
              <Link className="bouton bouton-contour" to={`/reception/${sejour.id}/prestation`}><ReceiptText size={17} /> Ajouter une prestation</Link>
              <Link className="bouton bouton-primaire" to={`/reception/${sejour.id}/cloturer`}><Clock3 size={17} /> Départ</Link>
            </>}
          </footer>
        </section>
      ) : (
        <form className="carte" onSubmit={soumettre}>
          {action === "arrivee" ? (
            <div className="champ-groupe">
              <label htmlFor="reservation-arrivee">Réservation attendue *</label>
              <select id="reservation-arrivee" className="champ-controle" value={idReservation} onChange={(e) => setIdReservation(e.target.value)} required>
                <option value="">Choisir une réservation</option>
                {arrivees.map((r) => <option key={r.id} value={r.id}>{r.reference} · {r.date_arrivee} → {r.date_depart}</option>)}
              </select>
              {!arrivees.length && <p>Aucune arrivée n’est attendue aujourd’hui.</p>}
            </div>
          ) : sejour && <>
            <p><strong>Séjour :</strong> {sejour.id.slice(0, 8)} · <strong>Statut :</strong> {libelleStatut(sejour.statut)}</p>
            {action === "chambre" && <>
              <div className="champ-groupe"><label htmlFor="nouvelle-chambre">Nouvelle chambre *</label><select id="nouvelle-chambre" className="champ-controle" value={idChambre} onChange={(e) => setIdChambre(e.target.value)} required><option value="">Choisir une chambre</option>{chambres.filter((c) => c.id !== sejour.id_chambre_actuelle).map((c) => <option key={c.id} value={c.id}>Chambre {c.numero} · {libelleStatut(c.etat_operationnel)}</option>)}</select></div>
              <div className="champ-groupe"><label htmlFor="motif-chambre">Motif du changement *</label><input id="motif-chambre" className="champ-controle" value={motif} onChange={(e) => setMotif(e.target.value)} required /></div>
            </>}
            {action === "prestation" && <>
              <div className="champ-groupe"><label htmlFor="prestation-libelle">Prestation *</label><input id="prestation-libelle" className="champ-controle" value={libelle} onChange={(e) => setLibelle(e.target.value)} required /></div>
              <div className="grille-2">
                <div className="champ-groupe"><label htmlFor="prestation-quantite">Quantité *</label><input id="prestation-quantite" type="number" min={0.01} step={0.01} className="champ-controle" value={quantite} onChange={(e) => setQuantite(e.target.value)} required /></div>
                <div className="champ-groupe"><label htmlFor="prestation-prix">Prix unitaire (HTG) *</label><input id="prestation-prix" type="number" min={0} step={0.01} className="champ-controle" value={prix} onChange={(e) => setPrix(e.target.value)} required /></div>
              </div>
            </>}
            {action === "depart" && <div className="alerte alerte-info">Le solde ouvert ne sera pas autorisé lors de l’enregistrement du départ.</div>}
          </>}
          <footer className="page-form-actions">
            <Link className="bouton bouton-contour" to="/reception"><ArrowLeft size={17} /> Retour</Link>
            <button type="submit" className={`bouton ${action === "depart" ? "bouton-danger" : "bouton-primaire"}`} disabled={envoi || (action === "arrivee" && !arrivees.length)}>
              {action === "arrivee" ? <Check /> : action === "chambre" ? <BedDouble /> : action === "prestation" ? <ReceiptText /> : <Clock3 />}
              {envoi ? "Traitement…" : action === "arrivee" ? "Enregistrer l’arrivée" : action === "chambre" ? "Enregistrer le changement" : action === "prestation" ? "Ajouter la prestation" : "Confirmer le départ"}
            </button>
          </footer>
        </form>
      )}
    </div>
  );
}
