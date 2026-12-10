import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { UserCheck, UserX } from "lucide-react";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import { ConfirmationAction } from "../../components/ConfirmationAction";
import {
  BadgeStatut,
  BanniereErreur,
  EtatChargement,
} from "../../components/Etats";
import {
  changerStatutUtilisateur,
  lireUtilisateur,
  UtilisateurDetail,
} from "../../services/utilisateurs";

export function SupprimerPage() {
  const { id } = useParams<{ id: string }>();
  const { etablissementActif, estCentral } = utiliserAuth();
  const navigate = useNavigate();

  const [utilisateur, setUtilisateur] = useState<UtilisateurDetail | null>(null);
  const [chargement, setChargement] = useState(true);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setChargement(true);
    lireUtilisateur(id, estCentral, etablissementActif?.id)
      .then(setUtilisateur)
      .catch((e) => setErreur((e as Error).message))
      .finally(() => setChargement(false));
  }, [id, estCentral, etablissementActif]);

  const estActif = utilisateur?.statut === "ACTIF";
  const nouveauStatut = estActif ? "SUSPENDU" : "ACTIF";

  async function confirmer() {
    if (!id) return;
    setEnCours(true);
    setErreur(null);
    try {
      await changerStatutUtilisateur(id, nouveauStatut);
      navigate("/utilisateurs");
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div>
      <PageHeader
        titre={estActif ? "Suspendre l'utilisateur" : "Réactiver l'utilisateur"}
        icone={estActif ? <UserX /> : <UserCheck />}
        retourVers={id ? `/utilisateurs/${id}` : "/utilisateurs"}
        retourLibelle="Retour"
        filAriane={[
          { label: "Utilisateurs", to: "/utilisateurs" },
          {
            label: utilisateur
              ? `${utilisateur.prenom} ${utilisateur.nom}`
              : "Utilisateur",
            to: id ? `/utilisateurs/${id}` : undefined,
          },
          { label: estActif ? "Suspendre" : "Réactiver" },
        ]}
      />

      <BanniereErreur message={erreur} />

      {chargement ? (
        <EtatChargement message="Chargement de l'utilisateur…" />
      ) : !utilisateur ? null : (
        <ConfirmationAction
          titre={
            estActif
              ? "Confirmer la suspension du compte"
              : "Confirmer la réactivation du compte"
          }
          description={
            estActif
              ? "L'utilisateur ne pourra plus se connecter à l'administration tant que son compte reste suspendu."
              : "L'utilisateur retrouvera l'accès à son compte selon ses rôles existants."
          }
          libelleConfirmer={
            estActif ? "Suspendre ce compte" : "Réactiver ce compte"
          }
          retourVers={`/utilisateurs/${utilisateur.id}`}
          enCours={enCours}
          danger={estActif}
          onConfirmer={confirmer}
          details={
            <div className="detail-grille">
              <div className="detail-champ">
                <span className="detail-champ-label">Utilisateur</span>
                <span className="detail-champ-valeur">
                  {utilisateur.prenom} {utilisateur.nom}
                </span>
              </div>
              <div className="detail-champ">
                <span className="detail-champ-label">Courriel</span>
                <span className="detail-champ-valeur">{utilisateur.email}</span>
              </div>
              <div className="detail-champ">
                <span className="detail-champ-label">Statut actuel</span>
                <span className="detail-champ-valeur">
                  <BadgeStatut statut={utilisateur.statut} />
                </span>
              </div>
            </div>
          }
        />
      )}
    </div>
  );
}