import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Check, Pencil, X } from "lucide-react";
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

export function ModifierPage() {
  const { id } = useParams<{ id: string }>();
  const { etablissementActif, aPermission } = utiliserAuth();
  const navigate = useNavigate();

  const peutGerer = aPermission("chambre.gerer");

  const [chambre, setChambre] = useState<Chambre | null>(null);
  const [categories, setCategories] = useState<Categorie[]>([]);
  const [idCategorie, setIdCategorie] = useState("");
  const [etage, setEtage] = useState("");
  const [notes, setNotes] = useState("");
  const [chargement, setChargement] = useState(true);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!etablissementActif || !id) return;
    setChargement(true);
    setErreur(null);
    const base = `/admin/etablissements/${etablissementActif.id}/hebergement`;
    Promise.all([
      apiRequete<Categorie[]>(`${base}/categories`),
      apiRequete<Chambre[]>(`${base}/chambres`),
    ])
      .then(([cats, chs]) => {
        const trouvee = chs.find((c) => c.id === id);
        if (!trouvee) throw new Error("Chambre introuvable.");
        setCategories(cats);
        setChambre(trouvee);
        setIdCategorie(trouvee.id_categorie);
        setEtage(trouvee.etage || "");
        setNotes(trouvee.notes || "");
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
        `/admin/etablissements/${etablissementActif.id}/hebergement/chambres/${id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            id_categorie: idCategorie,
            etage: etage || undefined,
            notes: notes || undefined,
          }),
        }
      );
      navigate(`/hebergement/${id}`, {
        replace: true,
        state: { message: "Chambre modifiée avec succès." },
      });
    } catch (err) {
      setErreur((err as Error).message);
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
        <PageHeader titre="Modifier la chambre" icone={<Pencil />} />
        <div className="alerte alerte-erreur">
          Vous ne disposez pas des droits nécessaires pour gérer les chambres.
        </div>
      </div>
    );
  }

  if (chargement) {
    return (
      <div>
        <PageHeader titre="Modifier la chambre" icone={<Pencil />} />
        <EtatChargement message="Chargement de la chambre…" />
      </div>
    );
  }

  if (!chambre) {
    return (
      <div>
        <PageHeader titre="Modifier la chambre" icone={<Pencil />} />
        <BanniereErreur message={erreur || "Chambre introuvable."} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        titre={`Modifier la chambre ${chambre.numero}`}
        description={`Hébergement · ${etablissementActif.nom}`}
        icone={<Pencil />}
        retourVers={`/hebergement/${chambre.id}`}
        retourLibelle="Retour au détail"
        filAriane={[
          { label: "Hébergement", to: "/hebergement" },
          { label: `Chambre ${chambre.numero}`, to: `/hebergement/${chambre.id}` },
          { label: "Modifier" },
        ]}
      />

      <BanniereErreur message={erreur} />

      <form onSubmit={soumettre} className="carte form-carte">
        <div className="detail-grille">
          <div className="detail-champ">
            <span className="detail-champ-label">Numéro</span>
            <span className="detail-champ-valeur">
              <strong>{chambre.numero}</strong>
            </span>
          </div>
          <div className="detail-champ">
            <span className="detail-champ-label">Statut commercial</span>
            <span className="detail-champ-valeur">
              {libelleStatut(chambre.statut_commercial)}
            </span>
          </div>
        </div>

        <hr className="separateur" />

        <div className="champ-groupe">
          <label htmlFor="chambre-categorie">
            Catégorie <span className="obligatoire">*</span>
          </label>
          <select
            id="chambre-categorie"
            className="champ-controle"
            value={idCategorie}
            onChange={(e) => setIdCategorie(e.target.value)}
            required
          >
            <option value="">Choisir une catégorie</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nom} (capacité {c.capacite_max})
              </option>
            ))}
          </select>
        </div>

        <div className="champ-groupe">
          <label htmlFor="chambre-etage">Étage</label>
          <input
            id="chambre-etage"
            className="champ-controle"
            maxLength={20}
            value={etage}
            onChange={(e) => setEtage(e.target.value)}
            placeholder="Ex. : 1, 2, RDC…"
          />
        </div>

        <div className="champ-groupe">
          <label htmlFor="chambre-notes">Notes</label>
          <textarea
            id="chambre-notes"
            className="champ-controle"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notes internes…"
          />
        </div>

        <footer className="page-form-actions">
          <Link
            to={`/hebergement/${chambre.id}`}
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
            {enCours ? "Enregistrement…" : "Enregistrer"}
          </button>
        </footer>
      </form>
    </div>
  );
}