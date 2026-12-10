import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Check, ReceiptText, X } from "lucide-react";
import { apiRequete } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import {
  BadgeStatut,
  BanniereErreur,
  EtatChargement,
} from "../../components/Etats";
import { Sejour } from "./_types";

export function PrestationPage() {
  const { id } = useParams<{ id: string }>();
  const { etablissementActif, aPermission } = utiliserAuth();
  const navigate = useNavigate();

  const peutGerer = aPermission("reception.gerer");

  const [sejour, setSejour] = useState<Sejour | null>(null);
  const [libelle, setLibelle] = useState("");
  const [quantite, setQuantite] = useState("1");
  const [prix, setPrix] = useState("500.00");
  const [chargement, setChargement] = useState(true);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!etablissementActif || !id) return;
    setChargement(true);
    apiRequete<Sejour[]>(
      `/admin/etablissements/${etablissementActif.id}/reception/sejours`
    )
      .then((sejours) => {
        const trouve = sejours.find((s) => s.id === id);
        if (!trouve) throw new Error("Séjour introuvable.");
        setSejour(trouve);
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
        `/admin/etablissements/${etablissementActif.id}/reception/sejours/${id}/prestations`,
        {
          method: "POST",
          body: JSON.stringify({
            libelle,
            quantite,
            prix_unitaire_htg: prix,
          }),
        }
      );
      navigate(`/reception/${id}`, {
        replace: true,
        state: { message: "Prestation ajoutée avec succès." },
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
        <PageHeader titre="Ajouter une prestation" icone={<ReceiptText />} />
        <div className="alerte alerte-erreur">
          Vous ne disposez pas des droits nécessaires pour ajouter une
          prestation.
        </div>
      </div>
    );
  }

  if (chargement) {
    return (
      <div>
        <PageHeader titre="Ajouter une prestation" icone={<ReceiptText />} />
        <EtatChargement message="Chargement du séjour…" />
      </div>
    );
  }

  if (!sejour) {
    return (
      <div>
        <PageHeader titre="Ajouter une prestation" icone={<ReceiptText />} />
        <BanniereErreur message={erreur || "Séjour introuvable."} />
      </div>
    );
  }

  const total =
    Number(quantite) * Number(prix) || 0;

  return (
    <div>
      <PageHeader
        titre="Ajouter une prestation"
        description={`Séjour #${sejour.id.slice(0, 8)}`}
        icone={<ReceiptText />}
        retourVers={`/reception/${sejour.id}`}
        retourLibelle="Retour au séjour"
        filAriane={[
          { label: "Réception", to: "/reception" },
          {
            label: `Séjour #${sejour.id.slice(0, 8)}`,
            to: `/reception/${sejour.id}`,
          },
          { label: "Prestation" },
        ]}
      />

      <BanniereErreur message={erreur} />

      <form className="carte form-carte" onSubmit={soumettre}>
        <div className="detail-grille">
          <div className="detail-champ">
            <span className="detail-champ-label">Séjour</span>
            <span className="detail-champ-valeur">
              <strong>#{sejour.id.slice(0, 8)}</strong>
            </span>
          </div>
          <div className="detail-champ">
            <span className="detail-champ-label">Statut</span>
            <span className="detail-champ-valeur">
              <BadgeStatut statut={sejour.statut} />
            </span>
          </div>
        </div>

        <hr className="separateur" />

        <div className="champ-groupe">
          <label htmlFor="prestation-libelle">
            Libellé de la prestation <span className="obligatoire">*</span>
          </label>
          <input
            id="prestation-libelle"
            className="champ-controle"
            value={libelle}
            onChange={(e) => setLibelle(e.target.value)}
            required
            placeholder="Ex. : Restaurant, Minibar, Blanchisserie…"
          />
        </div>

        <div className="grille-2">
          <div className="champ-groupe">
            <label htmlFor="prestation-quantite">
              Quantité <span className="obligatoire">*</span>
            </label>
            <input
              id="prestation-quantite"
              type="number"
              min={0.01}
              step={0.01}
              className="champ-controle"
              value={quantite}
              onChange={(e) => setQuantite(e.target.value)}
              required
            />
          </div>
          <div className="champ-groupe">
            <label htmlFor="prestation-prix">
              Prix unitaire (HTG) <span className="obligatoire">*</span>
            </label>
            <input
              id="prestation-prix"
              type="number"
              min={0}
              step={0.01}
              className="champ-controle"
              value={prix}
              onChange={(e) => setPrix(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="recap-total">
          <span className="recap-total-label">Total de la prestation</span>
          <span className="recap-total-valeur">
            {total.toLocaleString("fr-FR", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}{" "}
            HTG
          </span>
        </div>

        <footer className="page-form-actions">
          <Link
            to={`/reception/${sejour.id}`}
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
            {enCours ? "Ajout…" : "Ajouter la prestation"}
          </button>
        </footer>
      </form>
    </div>
  );
}