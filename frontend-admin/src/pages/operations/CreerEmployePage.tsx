import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, UserPlus, X } from "lucide-react";
import { apiRequete } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import { BanniereErreur } from "../../components/Etats";

const DEPARTEMENTS = [
  "Hébergement",
  "Restauration",
  "Réception",
  "Entretien",
  "Administration",
  "Sécurité",
  "Autre",
];

export function CreerEmployePage() {
  const { etablissementActif } = utiliserAuth();
  const navigate = useNavigate();

  const [nom, setNom] = useState("");
  const [prenom, setPrenom] = useState("");
  const [poste, setPoste] = useState("");
  const [departement, setDepartement] = useState("Hébergement");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif) return;
    setEnCours(true);
    setErreur(null);
    try {
      await apiRequete(
        `/admin/etablissements/${etablissementActif.id}/operations/employes`,
        {
          method: "POST",
          body: JSON.stringify({ nom, prenom, poste, departement }),
        }
      );
      navigate("/operations?onglet=personnel", {
        replace: true,
        state: { message: "Employé ajouté au personnel." },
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
        titre="Ajouter un employé"
        description={`Personnel · ${etablissementActif.nom}`}
        icone={<UserPlus />}
        retourVers="/operations?onglet=personnel"
        retourLibelle="Liste du personnel"
        filAriane={[
          { label: "Opérations", to: "/operations?onglet=personnel" },
          { label: "Nouvel employé" },
        ]}
      />

      <BanniereErreur message={erreur} />

      <form onSubmit={soumettre} className="carte form-carte">
        <div className="grille-2">
          <div className="champ-groupe">
            <label htmlFor="emp-prenom">
              Prénom <span className="obligatoire">*</span>
            </label>
            <input
              id="emp-prenom"
              className="champ-controle"
              value={prenom}
              onChange={(e) => setPrenom(e.target.value)}
              required
              autoComplete="given-name"
            />
          </div>
          <div className="champ-groupe">
            <label htmlFor="emp-nom">
              Nom <span className="obligatoire">*</span>
            </label>
            <input
              id="emp-nom"
              className="champ-controle"
              value={nom}
              onChange={(e) => setNom(e.target.value)}
              required
              autoComplete="family-name"
            />
          </div>
          <div className="champ-groupe">
            <label htmlFor="emp-poste">
              Poste <span className="obligatoire">*</span>
            </label>
            <input
              id="emp-poste"
              className="champ-controle"
              value={poste}
              onChange={(e) => setPoste(e.target.value)}
              required
              placeholder="Ex. : Femme de chambre, Cuisinier…"
            />
          </div>
          <div className="champ-groupe">
            <label htmlFor="emp-dept">
              Département <span className="obligatoire">*</span>
            </label>
            <select
              id="emp-dept"
              className="champ-controle"
              value={departement}
              onChange={(e) => setDepartement(e.target.value)}
              required
            >
              {DEPARTEMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        <footer className="page-form-actions">
          <Link
            to="/operations?onglet=personnel"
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
            {enCours ? "Enregistrement…" : "Ajouter l'employé"}
          </button>
        </footer>
      </form>
    </div>
  );
}