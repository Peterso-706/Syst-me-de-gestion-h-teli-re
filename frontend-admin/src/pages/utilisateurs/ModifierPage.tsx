import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Check, UserRoundPen, X } from "lucide-react";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import { BanniereErreur, EtatChargement } from "../../components/Etats";
import {
  lireUtilisateur,
  modifierUtilisateur,
} from "../../services/utilisateurs";

export function ModifierPage() {
  const { id } = useParams<{ id: string }>();
  const { etablissementActif, estCentral } = utiliserAuth();
  const navigate = useNavigate();

  const [nom, setNom] = useState("");
  const [prenom, setPrenom] = useState("");
  const [telephone, setTelephone] = useState("");
  const [email, setEmail] = useState("");
  const [chargement, setChargement] = useState(true);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setChargement(true);
    lireUtilisateur(id, estCentral, etablissementActif?.id)
      .then((u) => {
        setNom(u.nom);
        setPrenom(u.prenom);
        setTelephone(u.telephone || "");
        setEmail(u.email);
      })
      .catch((e) => setErreur((e as Error).message))
      .finally(() => setChargement(false));
  }, [id, estCentral, etablissementActif]);

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (!id) return;
    setEnCours(true);
    setErreur(null);
    try {
      await modifierUtilisateur(id, {
        nom,
        prenom,
        telephone: telephone.trim() || undefined,
      });
      navigate(`/utilisateurs/${id}`);
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setEnCours(false);
    }
  }

  const urlRetour = id ? `/utilisateurs/${id}` : "/utilisateurs";

  return (
    <div>
      <PageHeader
        titre="Modifier l'utilisateur"
        description={email}
        icone={<UserRoundPen />}
        retourVers={urlRetour}
        retourLibelle="Retour aux détails"
        filAriane={[
          { label: "Utilisateurs", to: "/utilisateurs" },
          {
            label: `${prenom} ${nom}`.trim() || "Détails",
            to: id ? `/utilisateurs/${id}` : undefined,
          },
          { label: "Modifier" },
        ]}
      />

      <BanniereErreur message={erreur} />

      {chargement ? (
        <EtatChargement message="Chargement de l'utilisateur…" />
      ) : (
        <form onSubmit={soumettre} className="carte form-carte">
          <div className="grille-2">
            <div className="champ-groupe">
              <label htmlFor="m-prenom">
                Prénom <span className="obligatoire">*</span>
              </label>
              <input
                id="m-prenom"
                className="champ-controle"
                value={prenom}
                onChange={(e) => setPrenom(e.target.value)}
                required
                autoComplete="given-name"
              />
            </div>
            <div className="champ-groupe">
              <label htmlFor="m-nom">
                Nom <span className="obligatoire">*</span>
              </label>
              <input
                id="m-nom"
                className="champ-controle"
                value={nom}
                onChange={(e) => setNom(e.target.value)}
                required
                autoComplete="family-name"
              />
            </div>
            <div className="champ-groupe">
              <label htmlFor="m-tel">Téléphone</label>
              <input
                id="m-tel"
                type="tel"
                className="champ-controle"
                value={telephone}
                onChange={(e) => setTelephone(e.target.value)}
                autoComplete="tel"
              />
            </div>
          </div>

          <div className="page-form-actions">
            <Link to={urlRetour} className="bouton bouton-contour">
              <X size={16} aria-hidden="true" />
              Annuler
            </Link>
            <button
              type="submit"
              className="bouton bouton-primaire"
              disabled={enCours}
            >
              <Check size={16} aria-hidden="true" />
              {enCours ? "Enregistrement…" : "Enregistrer les modifications"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}