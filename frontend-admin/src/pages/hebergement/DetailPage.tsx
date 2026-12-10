import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Ban,
  BedDouble,
  Eye,
  Pencil,
} from "lucide-react";
import { apiRequete } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import {
  BadgeStatut,
  BanniereErreur,
  EtatChargement,
} from "../../components/Etats";
import { libelleStatut } from "../../utils/libelles";
import { Categorie, Chambre } from "./_types";

export function DetailPage() {
  const { id } = useParams<{ id: string }>();
  const { etablissementActif, aPermission } = utiliserAuth();

  const peutGerer = aPermission("chambre.gerer");

  const [chambre, setChambre] = useState<Chambre | null>(null);
  const [categories, setCategories] = useState<Categorie[]>([]);
  const [chargement, setChargement] = useState(true);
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

  if (!etablissementActif) {
    return <div className="carte">Aucun établissement sélectionné.</div>;
  }

  if (chargement) {
    return (
      <div>
        <PageHeader titre="Détail de la chambre" icone={<Eye />} />
        <EtatChargement message="Chargement de la chambre…" />
      </div>
    );
  }

  if (!chambre) {
    return (
      <div>
        <PageHeader titre="Détail de la chambre" icone={<Eye />} />
        <BanniereErreur message={erreur || "Chambre introuvable."} />
      </div>
    );
  }

  const categorie = categories.find((c) => c.id === chambre.id_categorie);

  return (
    <div>
      <PageHeader
        titre={`Chambre ${chambre.numero}`}
        description={`Hébergement · ${etablissementActif.nom}`}
        icone={<Eye />}
        retourVers="/hebergement"
        retourLibelle="Retour aux chambres"
        filAriane={[
          { label: "Hébergement", to: "/hebergement" },
          { label: `Chambre ${chambre.numero}` },
        ]}
        action={
          peutGerer && (
            <>
              <Link
                to={`/hebergement/${chambre.id}/modifier`}
                className="bouton bouton-contour"
              >
                <Pencil size={16} aria-hidden="true" />
                Modifier
              </Link>
              {chambre.actif && (
                <Link
                  to={`/hebergement/${chambre.id}/supprimer`}
                  className="bouton bouton-danger"
                >
                  <Ban size={16} aria-hidden="true" />
                  Désactiver
                </Link>
              )}
            </>
          )
        }
      />

      <BanniereErreur message={erreur} />

      <section className="carte">
        <div className="section-entete">
          <h2 className="section-titre">Informations</h2>
          <BadgeStatut statut={chambre.actif ? "ACTIF" : "INACTIF"} />
        </div>

        <div className="detail-grille">
          <div className="detail-champ">
            <span className="detail-champ-label">Numéro</span>
            <span className="detail-champ-valeur">
              <strong>{chambre.numero}</strong>
            </span>
          </div>
          <div className="detail-champ">
            <span className="detail-champ-label">Catégorie</span>
            <span className="detail-champ-valeur">
              {categorie?.nom || "—"}
            </span>
          </div>
          <div className="detail-champ">
            <span className="detail-champ-label">Étage</span>
            <span className="detail-champ-valeur">
              {chambre.etage || "Non renseigné"}
            </span>
          </div>
          <div className="detail-champ">
            <span className="detail-champ-label">Statut commercial</span>
            <span className="detail-champ-valeur">
              <BadgeStatut statut={chambre.statut_commercial} />
            </span>
          </div>
          <div className="detail-champ">
            <span className="detail-champ-label">État opérationnel</span>
            <span className="detail-champ-valeur">
              <BadgeStatut statut={chambre.etat_operationnel} />
            </span>
          </div>
          <div className="detail-champ">
            <span className="detail-champ-label">Activation</span>
            <span className="detail-champ-valeur">
              <BadgeStatut statut={chambre.actif ? "ACTIF" : "INACTIF"} />
            </span>
          </div>
          <div className="detail-champ" style={{ gridColumn: "1 / -1" }}>
            <span className="detail-champ-label">Notes</span>
            <span className="detail-champ-valeur">
              {chambre.notes || "Aucune note"}
            </span>
          </div>
        </div>

        <footer className="page-form-actions">
          <Link to="/hebergement" className="bouton bouton-contour">
            <ArrowLeft size={16} aria-hidden="true" />
            Retour aux chambres
          </Link>
        </footer>
      </section>
    </div>
  );
}