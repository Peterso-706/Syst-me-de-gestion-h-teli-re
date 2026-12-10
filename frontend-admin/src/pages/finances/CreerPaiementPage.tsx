import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Check, CreditCard, X } from "lucide-react";
import { apiRequete, formaterHTG } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import { BanniereErreur, EtatVide } from "../../components/Etats";
import { Caisse, Facture, FactureDetail } from "./_types";

export function CreerPaiementPage() {
  const { etablissementActif } = utiliserAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const reservationId = searchParams.get("reservationId");
  const factureIdInitiale = searchParams.get("factureId");

  const [factures, setFactures] = useState<Facture[]>([]);
  const [caisses, setCaisses] = useState<Caisse[]>([]);
  const [factureId, setFactureId] = useState("");
  const [caisseId, setCaisseId] = useState("");
  const [moyen, setMoyen] = useState("ESPECES");
  const [montant, setMontant] = useState("1000.00");
  const [chargement, setChargement] = useState(true);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!etablissementActif) return;
    setChargement(true);
    Promise.all([
      apiRequete<Facture[]>(
        `/admin/etablissements/${etablissementActif.id}/factures`
      ),
      apiRequete<Caisse[]>(
        `/admin/etablissements/${etablissementActif.id}/finances/caisses`
      ),
    ])
      .then(async ([facs, cs]) => {
        setFactures(facs);
        setCaisses(cs);
        const factureSelectionnee = facs.find(
          (facture) => facture.id === factureIdInitiale,
        );
        if (factureSelectionnee) {
          setFactureId(factureSelectionnee.id);
          const detail = await apiRequete<FactureDetail>(
            `/admin/etablissements/${etablissementActif.id}/factures/${factureSelectionnee.id}`,
          );
          setMontant(detail.solde_restant_htg);
        } else if (facs.length > 0) {
          setFactureId(facs[0].id);
        }
        if (cs.length > 0) setCaisseId(cs[0].id);
      })
      .catch((e) => setErreur((e as Error).message))
      .finally(() => setChargement(false));
  }, [etablissementActif, factureIdInitiale]);

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif) return;
    setEnCours(true);
    setErreur(null);
    try {
      const res = await apiRequete<{ id: string }>(
        `/admin/etablissements/${etablissementActif.id}/paiements`,
        {
          method: "POST",
          headers: { "Idempotency-Key": `UI-${Date.now()}` },
          body: JSON.stringify({
            id_facture: factureId,
            id_caisse: caisseId || undefined,
            moyen,
            montant_htg: montant,
            statut: "CONFIRME",
          }),
        }
      );
      if (reservationId) {
        navigate(`/reservations/${reservationId}`, {
          state: { message: "Acompte encaissé avec succès." },
        });
      } else {
        navigate(
          res?.id
            ? `/finances/paiements/${res.id}`
            : "/finances?onglet=paiements",
          { state: { message: "Paiement encaissé avec succès." } },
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
        titre="Encaisser un paiement"
        description={`Paiements · ${etablissementActif.nom}`}
        icone={<CreditCard />}
        retourVers={reservationId ? `/reservations/${reservationId}` : "/finances?onglet=paiements"}
        retourLibelle={reservationId ? "Retour à la réservation" : "Liste des paiements"}
        filAriane={[
          { label: "Finances", to: "/finances?onglet=paiements" },
          { label: "Encaisser" },
        ]}
      />

      <BanniereErreur message={erreur} />

      {chargement ? (
        <div className="carte">Chargement des données…</div>
      ) : factures.length === 0 ? (
        <EtatVide message="Aucune facture disponible. Émettez d'abord une facture." />
      ) : (
        <form onSubmit={soumettre} className="carte form-carte">
          <div className="grille-2">
            <div className="champ-groupe">
              <label htmlFor="pay-fac">
                Facture <span className="obligatoire">*</span>
              </label>
              <select
                id="pay-fac"
                className="champ-controle"
                value={factureId}
                onChange={(e) => setFactureId(e.target.value)}
                required
              >
                <option value="">Choisir une facture</option>
                {factures.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.numero} — {formaterHTG(f.montant_total_htg)}
                  </option>
                ))}
              </select>
            </div>

            <div className="champ-groupe">
              <label htmlFor="pay-caisse">Caisse</label>
              <select
                id="pay-caisse"
                className="champ-controle"
                value={caisseId}
                onChange={(e) => setCaisseId(e.target.value)}
              >
                <option value="">Aucune caisse</option>
                {caisses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nom} ({c.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="champ-groupe">
              <label htmlFor="pay-moyen">
                Moyen de paiement <span className="obligatoire">*</span>
              </label>
              <select
                id="pay-moyen"
                className="champ-controle"
                value={moyen}
                onChange={(e) => setMoyen(e.target.value)}
              >
                <option value="ESPECES">Espèces</option>
                <option value="CARTE">Carte</option>
                <option value="VIREMENT">Virement</option>
                <option value="MOBILE_MONEY">Mobile Money</option>
                <option value="CHEQUE">Chèque</option>
              </select>
            </div>

            <div className="champ-groupe">
              <label htmlFor="pay-montant">
                Montant (HTG) <span className="obligatoire">*</span>
              </label>
              <input
                id="pay-montant"
                type="number"
                step="0.01"
                min="0.01"
                className="champ-controle"
                value={montant}
                onChange={(e) => setMontant(e.target.value)}
                required
              />
            </div>
          </div>

          <footer className="page-form-actions">
            <Link
              to="/finances?onglet=paiements"
              className="bouton bouton-contour"
            >
              <X size={16} aria-hidden="true" />
              Annuler
            </Link>
            <button
              type="submit"
              className="bouton bouton-primaire"
              disabled={enCours || !factureId}
            >
              <Check size={16} aria-hidden="true" />
              {enCours ? "Encaissement…" : "Confirmer l'encaissement"}
            </button>
          </footer>
        </form>
      )}
    </div>
  );
}