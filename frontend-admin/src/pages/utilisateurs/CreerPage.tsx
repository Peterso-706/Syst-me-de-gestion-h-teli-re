import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, UserPlus, X } from "lucide-react";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import { BanniereErreur } from "../../components/Etats";
import { creerUtilisateur } from "../../services/utilisateurs";

export function CreerPage() {
  const { etablissementActif, estCentral } = utiliserAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [nom, setNom] = useState("");
  const [prenom, setPrenom] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    setEnCours(true);
    setErreur(null);
    try {
      const cree = await creerUtilisateur(
        { email, nom, prenom, mot_de_passe: motDePasse },
        estCentral,
        etablissementActif?.id
      );
      navigate(cree?.id ? `/utilisateurs/${cree.id}` : "/utilisateurs");
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div>
      <PageHeader
        titre="Créer un utilisateur"
        description="Ajouter un nouveau compte d'accès à l'administration"
        icone={<UserPlus />}
        retourVers="/utilisateurs"
        retourLibelle="Liste des utilisateurs"
        filAriane={[
          { label: "Utilisateurs", to: "/utilisateurs" },
          { label: "Créer" },
        ]}
      />

      <BanniereErreur message={erreur} />

      <form onSubmit={soumettre} className="carte form-carte">
        <div className="grille-2">
          <div className="champ-groupe">
            <label htmlFor="u-prenom">
              Prénom <span className="obligatoire">*</span>
            </label>
            <input
              id="u-prenom"
              className="champ-controle"
              value={prenom}
              onChange={(e) => setPrenom(e.target.value)}
              required
              autoComplete="given-name"
            />
          </div>
          <div className="champ-groupe">
            <label htmlFor="u-nom">
              Nom <span className="obligatoire">*</span>
            </label>
            <input
              id="u-nom"
              className="champ-controle"
              value={nom}
              onChange={(e) => setNom(e.target.value)}
              required
              autoComplete="family-name"
            />
          </div>
          <div className="champ-groupe">
            <label htmlFor="u-email">
              Courriel <span className="obligatoire">*</span>
            </label>
            <input
              id="u-email"
              type="email"
              className="champ-controle"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </div>
          <div className="champ-groupe">
            <label htmlFor="u-mdp">
              Mot de passe initial <span className="obligatoire">*</span>
            </label>
            <input
              id="u-mdp"
              type="password"
              minLength={8}
              className="champ-controle"
              value={motDePasse}
              onChange={(e) => setMotDePasse(e.target.value)}
              required
              autoComplete="new-password"
            />
            <small className="champ-aide">Au moins 8 caractères.</small>
          </div>
        </div>

        <div className="page-form-actions">
          <Link to="/utilisateurs" className="bouton bouton-contour">
            <X size={16} aria-hidden="true" />
            Annuler
          </Link>
          <button
            type="submit"
            className="bouton bouton-primaire"
            disabled={enCours}
          >
            <Check size={16} aria-hidden="true" />
            {enCours ? "Création en cours…" : "Créer l'utilisateur"}
          </button>
        </div>
      </form>
    </div>
  );
}