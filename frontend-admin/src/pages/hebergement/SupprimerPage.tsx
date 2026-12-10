import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Ban, Check, Loader2, X } from "lucide-react";
import { apiRequete } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import { ConfirmationAction } from "../../components/ConfirmationAction";
import {
  BadgeStatut,
  BanniereErreur,
  EtatChargement,
  EtatVide,
} from "../../components/Etats";
import { Categorie, Chambre } from "./_types";

export function SupprimerPage() {
  const { id } = useParams<{ id: string }>();
  const { etablissementActif, aPermission } = utiliserAuth();

  const peutGerer = aPermission("chambre.gerer");

  const [chambre, setChambre] = useState<Chambre | null>(null);
  const [categories, setCategories] = useState<Categorie[]>([]);
  const [chargement, setChargement] = useState(true);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const charger = useCallback(async () => {
    if (!etablissementActif || !id) return;
    setChargement(true);
    setErreur(null);
    try {
      const base = `/admin/etablissements/${etablissementActif.id}/hebergement`;
      const [cats, chs] = await Promise.all([
        apiRequete<Categorie[]>(`${base}/categories`),
        apiRequete<Chambre[]>(`${base}/chambres`),
      ]);
      const trouvee = chs.find((c) => c.id === id);
      if (!trouvee) throw new Error("Chambre introuvable.");
      setCategories(cats);
      setChambre(trouvee);
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setChargement(false);
    }
  }, [etablissementActif, id]);

  useEffect(() => {
    charger();
  }, [charger]);

  async function confirmer() {
    if (!etablissementActif || !id || !peutGerer) return;
    setEnCours(true);
    setErreur(null);
    try {
      await apiRequete(
        `/admin/etablissements/${etablissementActif.id}/hebergement/chambres/${id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ actif: false }),
        }
      );
      window.location.href = "/hebergement";
    } catch (e) {
      setErreur((e as Error).message);
      setEnCours(false);
    }
  }

  if (!etablissementActif) {
    return <div className="carte">Aucun établissement sélectionné.</div>;
  }

  if (!peutGerer) {
    return (
      <div>
        <PageHeader titre="Désactiver la chambre" icone={<Ban />} />
        <div className="alerte alerte-erreur">
          Vous ne disposez pas des droits nécessaires pour désactiver une
          chambre.
        </div>
      </div>
    );
  }

  if (chargement) {
    return (
      <div>
        <PageHeader titre="Désactiver la chambre" icone={<Ban />} />
        <EtatChargement message="Chargement de la chambre…" />
      </div>
    );
  }

  if (!chambre) {
    return (
      <div>
        <PageHeader titre="Désactiver la chambre" icone={<Ban />} />
        <BanniereErreur message={erreur || "Chambre introuvable."} />
      </div>
    );
  }

  /* Chambre déjà désactivée */
  if (!chambre.actif) {
    return (
      <div>
        <PageHeader
          titre="Désactiver la chambre"
          icone={<Ban />}
          retourVers={`/hebergement/${chambre.id}`}
          retourLibelle="Retour à la chambre"
        />
        <EtatVide
          message="Cette chambre est déjà désactivée."
          action={
            <Link to="/hebergement" className="bouton bouton-contour">
              Retour aux chambres
            </Link>
          }
        />
      </div>
    );
  }

  const categorie = categories.find((c) => c.id === chambre.id_categorie);

  return (
    <div>
      <PageHeader
        titre={`Désactiver la chambre ${chambre.numero}`}
        description={`Hébergement · ${etablissementActif.nom}`}
        icone={<Ban />}
        retourVers={`/hebergement/${chambre.id}`}
        retourLibelle="Retour à la chambre"
        filAriane={[
          { label: "Hébergement", to: "/hebergement" },
          { label: `Chambre ${chambre.numero}`, to: `/hebergement/${chambre.id}` },
          { label: "Désactiver" },
        ]}
      />

      <BanniereErreur message={erreur} />

      <ConfirmationAction
        titre="Confirmer la désactivation de la chambre"
        description="La chambre ne sera plus disponible à la réservation. Son historique est conservé et elle peut être réactivée manuellement plus tard."
        libelleConfirmer="Désactiver la chambre"
        retourVers={`/hebergement/${chambre.id}`}
        libelleAnnuler="Annuler et revenir"
        enCours={enCours}
        danger
        onConfirmer={confirmer}
        details={
          <div className="detail-grille">
            <div className="detail-champ">
              <span className="detail-champ-label">Chambre</span>
              <span className="detail-champ-valeur">
                <strong>N° {chambre.numero}</strong>
              </span>
            </div>
            <div className="detail-champ">
              <span className="detail-champ-label">Catégorie</span>
              <span className="detail-champ-valeur">
                {categorie?.nom || "—"}
              </span>
            </div>
            <div className="detail-champ">
              <span className="detail-champ-label">Statut commercial</span>
              <span className="detail-champ-valeur">
                <BadgeStatut statut={chambre.statut_commercial} />
              </span>
            </div>
            <div className="detail-champ">
              <span className="detail-champ-label">État</span>
              <span className="detail-champ-valeur">
                <BadgeStatut statut={chambre.actif ? "ACTIF" : "INACTIF"} />
              </span>
            </div>
          </div>
        }
      />
    </div>
  );
}