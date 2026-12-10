import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, ClipboardCheck, X } from "lucide-react";
import { apiRequete } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import { BanniereErreur, EtatVide } from "../../components/Etats";
import { ChambreOption } from "./_types";

export function CreerTachePage() {
  const { etablissementActif } = utiliserAuth();
  const navigate = useNavigate();

  const [chambres, setChambres] = useState<ChambreOption[]>([]);
  const [chambreId, setChambreId] = useState("");
  const [titre, setTitre] = useState("");
  const [priorite, setPriorite] = useState("NORMALE");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!etablissementActif) return;
    apiRequete<ChambreOption[]>(
      `/admin/etablissements/${etablissementActif.id}/hebergement/chambres`
    )
      .then((res) => {
        setChambres(res);
        if (res.length > 0) setChambreId(res[0].id);
      })
      .catch((e) => setErreur((e as Error).message));
  }, [etablissementActif]);

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif) return;
    setEnCours(true);
    setErreur(null);
    try {
      await apiRequete(
        `/admin/etablissements/${etablissementActif.id}/operations/entretien/taches`,
        {
          method: "POST",
          body: JSON.stringify({ id_chambre: chambreId, titre, priorite }),
        }
      );
      navigate("/operations?onglet=entretien", {
        replace: true,
        state: { message: "Tâche d'entretien créée." },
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

  return (
    <div>
      <PageHeader
        titre="Créer une tâche d'entretien"
        description={`Entretien · ${etablissementActif.nom}`}
        icone={<ClipboardCheck />}
        retourVers="/operations?onglet=entretien"
        retourLibelle="Retour à l'entretien"
        filAriane={[
          { label: "Opérations", to: "/operations?onglet=entretien" },
          { label: "Nouvelle tâche" },
        ]}
      />

      <BanniereErreur message={erreur} />

      {chambres.length === 0 ? (
        <EtatVide message="Aucune chambre disponible. Créez d'abord une chambre." />
      ) : (
        <form onSubmit={soumettre} className="carte form-carte">
          <div className="grille-2">
            <div className="champ-groupe">
              <label htmlFor="tache-ch">
                Chambre <span className="obligatoire">*</span>
              </label>
              <select
                id="tache-ch"
                className="champ-controle"
                value={chambreId}
                onChange={(e) => setChambreId(e.target.value)}
                required
              >
                {chambres.map((c) => (
                  <option key={c.id} value={c.id}>
                    Chambre {c.numero}
                  </option>
                ))}
              </select>
            </div>
            <div className="champ-groupe">
              <label htmlFor="tache-prio">Priorité</label>
              <select
                id="tache-prio"
                className="champ-controle"
                value={priorite}
                onChange={(e) => setPriorite(e.target.value)}
              >
                <option value="BASSE">Basse</option>
                <option value="NORMALE">Normale</option>
                <option value="HAUTE">Haute</option>
                <option value="URGENTE">Urgente</option>
              </select>
            </div>
            <div className="champ-groupe" style={{ gridColumn: "1 / -1" }}>
              <label htmlFor="tache-titre">
                Titre de la tâche <span className="obligatoire">*</span>
              </label>
              <input
                id="tache-titre"
                className="champ-controle"
                value={titre}
                onChange={(e) => setTitre(e.target.value)}
                required
                placeholder="Ex. : Nettoyage complet, Changement literie…"
              />
            </div>
          </div>

          <footer className="page-form-actions">
            <Link
              to="/operations?onglet=entretien"
              className="bouton bouton-contour"
            >
              <X size={16} aria-hidden="true" />
              Annuler
            </Link>
            <button
              type="submit"
              className="bouton bouton-primaire"
              disabled={enCours || !chambreId}
            >
              <Check size={16} aria-hidden="true" />
              {enCours ? "Création…" : "Créer la tâche"}
            </button>
          </footer>
        </form>
      )}
    </div>
  );
}