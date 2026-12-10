import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Check, ShieldCheck, X } from "lucide-react";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import { BanniereErreur, EtatChargement } from "../../components/Etats";
import { libelleRole } from "../../utils/libelles";
import {
  affecterRoleUtilisateur,
  lireUtilisateur,
  listerUtilisateursEtRoles,
  Role,
  UtilisateurDetail,
} from "../../services/utilisateurs";

export function AffecterPage() {
  const { id } = useParams<{ id: string }>();
  const { etablissements, etablissementActif, estCentral } = utiliserAuth();
  const navigate = useNavigate();

  const [utilisateur, setUtilisateur] = useState<UtilisateurDetail | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [codeRole, setCodeRole] = useState("RECEPTIONNISTE");
  const [idEtab, setIdEtab] = useState("");
  const [chargement, setChargement] = useState(true);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setChargement(true);
    Promise.all([
      lireUtilisateur(id, estCentral, etablissementActif?.id),
      listerUtilisateursEtRoles(estCentral, etablissementActif?.id),
    ])
      .then(([u, { roles: rs }]) => {
        setUtilisateur(u);
        setRoles(rs);
        if (rs.length > 0) setCodeRole(rs[0].code);
        if (estCentral && etablissements.length > 0) setIdEtab(etablissements[0].id);
        else if (etablissementActif) setIdEtab(etablissementActif.id);
      })
      .catch((e) => setErreur((e as Error).message))
      .finally(() => setChargement(false));
  }, [id, estCentral, etablissementActif, etablissements]);

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (!id) return;
    setEnCours(true);
    setErreur(null);
    try {
      await affecterRoleUtilisateur(
        id,
        { code_role: codeRole, id_etablissement: idEtab || null },
        estCentral,
        etablissementActif?.id
      );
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
        titre="Attribuer un rôle"
        description={
          utilisateur
            ? `${utilisateur.prenom} ${utilisateur.nom} (${utilisateur.email})`
            : undefined
        }
        icone={<ShieldCheck />}
        retourVers={urlRetour}
        retourLibelle="Retour aux détails"
        filAriane={[
          { label: "Utilisateurs", to: "/utilisateurs" },
          {
            label: utilisateur
              ? `${utilisateur.prenom} ${utilisateur.nom}`
              : "Détails",
            to: id ? `/utilisateurs/${id}` : undefined,
          },
          { label: "Attribuer un rôle" },
        ]}
      />

      <BanniereErreur message={erreur} />

      {chargement ? (
        <EtatChargement message="Chargement de l'utilisateur…" />
      ) : (
        <form onSubmit={soumettre} className="carte form-carte">
          <div className="grille-2">
            <div className="champ-groupe">
              <label htmlFor="aff-role">
                Rôle <span className="obligatoire">*</span>
              </label>
              <select
                id="aff-role"
                className="champ-controle"
                value={codeRole}
                onChange={(e) => setCodeRole(e.target.value)}
                required
              >
                {roles.map((r) => (
                  <option key={r.id} value={r.code}>
                    {libelleRole(r.code)}
                  </option>
                ))}
              </select>
            </div>

            {estCentral && (
              <div className="champ-groupe">
                <label htmlFor="aff-etab">Établissement</label>
                <select
                  id="aff-etab"
                  className="champ-controle"
                  value={idEtab}
                  onChange={(e) => setIdEtab(e.target.value)}
                >
                  <option value="">Accès central (tous établissements)</option>
                  {etablissements.map((et) => (
                    <option key={et.id} value={et.id}>
                      {et.nom} ({et.code})
                    </option>
                  ))}
                </select>
              </div>
            )}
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
              {enCours ? "Attribution…" : "Attribuer le rôle"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}