import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, Wrench, X } from "lucide-react";
import { apiRequete } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import { BanniereErreur } from "../../components/Etats";

export function CreerMaintenancePage() {
  const { etablissementActif } = utiliserAuth();
  const navigate = useNavigate();

  const [titre, setTitre] = useState("");
  const [description, setDescription] = useState("");
  const [priorite, setPriorite] = useState("HAUTE");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif) return;
    setEnCours(true);
    setErreur(null);
    try {
      await apiRequete(
        `/admin/etablissements/${etablissementActif.id}/operations/maintenance/demandes`,
        {
          method: "POST",
          body: JSON.stringify({ titre, description, priorite }),
        }
      );
      navigate("/operations?onglet=maintenance", {
        replace: true,
        state: { message: "Demande de maintenance créée." },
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
        titre="Nouvelle demande de maintenance"
        description={`Maintenance · ${etablissementActif.nom}`}
        icone={<Wrench />}
        retourVers="/operations?onglet=maintenance"
        retourLibelle="Retour à la maintenance"
        filAriane={[
          { label: "Opérations", to: "/operations?onglet=maintenance" },
          { label: "Nouvelle demande" },
        ]}
      />

      <BanniereErreur message={erreur} />

      <form onSubmit={soumettre} className="carte form-carte">
        <div className="grille-2">
          <div className="champ-groupe">
            <label htmlFor="m-titre">
              Titre <span className="obligatoire">*</span>
            </label>
            <input
              id="m-titre"
              className="champ-controle"
              value={titre}
              onChange={(e) => setTitre(e.target.value)}
              required
              placeholder="Ex. : Climatisation en panne"
            />
          </div>
          <div className="champ-groupe">
            <label htmlFor="m-prio">Priorité</label>
            <select
              id="m-prio"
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
            <label htmlFor="m-desc">
              Description <span className="obligatoire">*</span>
            </label>
            <textarea
              id="m-desc"
              rows={3}
              className="champ-controle"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              placeholder="Décrivez le problème en détail…"
            />
          </div>
        </div>

        <footer className="page-form-actions">
          <Link
            to="/operations?onglet=maintenance"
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
            {enCours ? "Enregistrement…" : "Soumettre la demande"}
          </button>
        </footer>
      </form>
    </div>
  );
}