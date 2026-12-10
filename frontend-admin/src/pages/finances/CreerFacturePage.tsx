import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Check, FilePlus2, X } from "lucide-react";
import { apiRequete } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import { BanniereErreur, EtatVide } from "../../components/Etats";
import { chargerClientsOptions, ClientOption } from "../../services/finances";
import { Facture } from "./_types";

interface ReservationPourFacture {
  id: string;
  id_client: string;
  mode_sejour: "JOUR" | "HEURE";
  date_arrivee: string;
  date_depart: string;
  date_heure_arrivee: string | null;
  date_heure_depart: string | null;
  montant_total_htg: string;
}

export function CreerFacturePage() {
  const { etablissementActif } = utiliserAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const reservationId = searchParams.get("reservationId");

  const [clients, setClients] = useState<ClientOption[]>([]);
  const [clientId, setClientId] = useState("");
  const [description, setDescription] = useState("Hébergement");
  const [prix, setPrix] = useState("5000.00");
  const [chargement, setChargement] = useState(true);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!etablissementActif) return;
    setChargement(true);
    Promise.all([
      chargerClientsOptions(etablissementActif.id),
      reservationId
        ? apiRequete<ReservationPourFacture>(
            `/admin/etablissements/${etablissementActif.id}/reservations/${reservationId}`,
          )
        : Promise.resolve(null),
      reservationId
        ? apiRequete<Facture[]>(
            `/admin/etablissements/${etablissementActif.id}/factures`,
          )
        : Promise.resolve([] as Facture[]),
    ])
      .then(([cls, reservation, factures]) => {
        setClients(cls);
        if (reservationId && reservation) {
          const factureExistante = factures.find(
            (facture) => facture.id_reservation === reservationId,
          );
          if (factureExistante) {
            navigate(
              factureExistante.statut === "PAYEE"
                ? `/finances/factures/${encodeURIComponent(factureExistante.id)}`
                : `/finances/paiements/creer?factureId=${encodeURIComponent(factureExistante.id)}&reservationId=${encodeURIComponent(reservationId)}`,
              { replace: true },
            );
            return;
          }
          setClientId(reservation.id_client);
          setPrix(reservation.montant_total_htg);
          setDescription(
            reservation.mode_sejour === "HEURE"
              ? `Hébergement — séjour du ${reservation.date_heure_arrivee ? new Date(reservation.date_heure_arrivee).toLocaleString("fr-FR") : reservation.date_arrivee} au ${reservation.date_heure_depart ? new Date(reservation.date_heure_depart).toLocaleString("fr-FR") : reservation.date_depart}`
              : `Hébergement — du ${reservation.date_arrivee} au ${reservation.date_depart}`,
          );
        } else if (cls.length > 0) {
          setClientId(cls[0].id);
        }
      })
      .catch((e) => setErreur((e as Error).message))
      .finally(() => setChargement(false));
  }, [etablissementActif, navigate, reservationId]);

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif) return;
    setEnCours(true);
    setErreur(null);
    try {
      const res = await apiRequete<{ id: string }>(
        `/admin/etablissements/${etablissementActif.id}/factures`,
        {
          method: "POST",
          body: JSON.stringify({
            id_client: clientId,
            ...(reservationId ? { id_reservation: reservationId } : {}),
            lignes: [
              { description, quantite: "1.00", prix_unitaire_htg: prix },
            ],
          }),
        }
      );
      if (res?.id && reservationId) {
        navigate(
          `/finances/paiements/creer?factureId=${encodeURIComponent(res.id)}&reservationId=${encodeURIComponent(reservationId)}`,
          { state: { message: "Facture de réservation émise." } },
        );
      } else {
        navigate(
          res?.id ? `/finances/factures/${res.id}` : "/finances?onglet=factures",
          { state: { message: "Facture émise avec succès." } },
        );
      }
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setEnCours(false);
    }
  }

  if (!etablissementActif) {
    return <div className="carte">Aucun établissement sélectionné.</div>;
  }

  return (
    <div>
      <PageHeader
        titre="Émettre une facture"
        description={`Facturation · ${etablissementActif.nom}`}
        icone={<FilePlus2 />}
        retourVers={reservationId ? `/reservations/${reservationId}` : "/finances?onglet=factures"}
        retourLibelle={reservationId ? "Retour à la réservation" : "Liste des factures"}
        filAriane={[
          { label: "Finances", to: "/finances?onglet=factures" },
          { label: "Nouvelle facture" },
        ]}
      />

      <BanniereErreur message={erreur} />

      {chargement ? (
        <div className="carte">Chargement des clients…</div>
      ) : clients.length === 0 ? (
        <EtatVide message="Aucun client disponible. Créez d'abord un client." />
      ) : (
        <form onSubmit={soumettre} className="carte form-carte">
          <div className="grille-2">
            <div className="champ-groupe">
              <label htmlFor="fac-client">
                Client <span className="obligatoire">*</span>
              </label>
              <select
                id="fac-client"
                className="champ-controle"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                required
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
              <label htmlFor="fac-prix">
                Montant (HTG) <span className="obligatoire">*</span>
              </label>
              <input
                id="fac-prix"
                type="number"
                step="0.01"
                min="0.01"
                className="champ-controle"
                value={prix}
                onChange={(e) => setPrix(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="champ-groupe">
            <label htmlFor="fac-desc">
              Description de la prestation <span className="obligatoire">*</span>
            </label>
            <input
              id="fac-desc"
              className="champ-controle"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              placeholder="Ex. : Hébergement 3 nuits, Restaurant…"
            />
          </div>

          <div className="alerte alerte-info" role="status">
            Le numéro de facture sera généré automatiquement.
          </div>

          <footer className="page-form-actions">
            <Link to="/finances?onglet=factures" className="bouton bouton-contour">
              <X size={16} aria-hidden="true" />
              Annuler
            </Link>
            <button
              type="submit"
              className="bouton bouton-primaire"
              disabled={enCours || !clientId}
            >
              <Check size={16} aria-hidden="true" />
              {enCours ? "Émission…" : "Émettre la facture"}
            </button>
          </footer>
        </form>
      )}
    </div>
  );
}