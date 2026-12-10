import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ShieldCheck,
  Trash2,
  UserCheck,
  UserRoundPen,
  UserX,
  Users,
} from "lucide-react";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import {
  BadgeStatut,
  BanniereErreur,
  BanniereSucces,
  EtatChargement,
} from "../../components/Etats";
import { libelleRole } from "../../utils/libelles";
import {
  lireUtilisateur,
  listerUtilisateursEtRoles,
  revoquerAffectationUtilisateur,
  Role,
  UtilisateurDetail,
} from "../../services/utilisateurs";

export function DetailPage() {
  const { id } = useParams<{ id: string }>();
  const {
    etablissements,
    etablissementActif,
    estCentral,
    aPermission,
    aPermissionCentrale,
  } = utiliserAuth();

  const peutGerer = estCentral
    ? aPermissionCentrale("utilisateur.gerer")
    : aPermission("utilisateur.gerer");

  const [utilisateur, setUtilisateur] = useState<UtilisateurDetail | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);
  const [succes, setSucces] = useState<string | null>(null);

  const charger = useCallback(async () => {
    if (!id) return;
    setChargement(true);
    setErreur(null);
    try {
      const [det, { roles: rs }] = await Promise.all([
        lireUtilisateur(id, estCentral, etablissementActif?.id),
        listerUtilisateursEtRoles(estCentral, etablissementActif?.id),
      ]);
      setUtilisateur(det);
      setRoles(rs);
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setChargement(false);
    }
  }, [id, estCentral, etablissementActif]);

  useEffect(() => {
    charger();
  }, [charger]);

  async function revoquer(idAff: string) {
    if (!id) return;
    setErreur(null);
    setSucces(null);
    try {
      await revoquerAffectationUtilisateur(
        id,
        idAff,
        estCentral,
        etablissementActif?.id
      );
      setSucces("Affectation révoquée.");
      await charger();
    } catch (e) {
      setErreur((e as Error).message);
    }
  }

  return (
    <div>
      <PageHeader
        titre={
          utilisateur
            ? `${utilisateur.prenom} ${utilisateur.nom}`
            : "Détails de l'utilisateur"
        }
        description={utilisateur?.email}
        icone={<Users />}
        retourVers="/utilisateurs"
        retourLibelle="Liste des utilisateurs"
        filAriane={[
          { label: "Utilisateurs", to: "/utilisateurs" },
          {
            label: utilisateur
              ? `${utilisateur.prenom} ${utilisateur.nom}`
              : "Détails",
          },
        ]}
        action={
          utilisateur &&
          peutGerer && (
            <>
              <Link
                to={`/utilisateurs/${utilisateur.id}/modifier`}
                className="bouton bouton-contour"
              >
                <UserRoundPen size={16} aria-hidden="true" />
                Modifier
              </Link>
              <Link
                to={`/utilisateurs/${utilisateur.id}/affecter`}
                className="bouton bouton-primaire"
              >
                <ShieldCheck size={16} aria-hidden="true" />
                Attribuer un rôle
              </Link>
              <Link
                to={`/utilisateurs/${utilisateur.id}/supprimer`}
                className={`bouton ${
                  utilisateur.statut === "ACTIF"
                    ? "bouton-danger"
                    : "bouton-primaire"
                }`}
              >
                {utilisateur.statut === "ACTIF" ? (
                  <UserX size={16} aria-hidden="true" />
                ) : (
                  <UserCheck size={16} aria-hidden="true" />
                )}
                {utilisateur.statut === "ACTIF" ? "Suspendre" : "Réactiver"}
              </Link>
            </>
          )
        }
      />

      <BanniereErreur message={erreur} />
      <BanniereSucces message={succes} />

      {chargement ? (
        <EtatChargement message="Chargement de l'utilisateur…" />
      ) : !utilisateur ? null : (
        <div className="espace-vertical">
          <section className="carte">
            <h2 className="section-titre">Informations du compte</h2>
            <div className="detail-grille">
              <div className="detail-champ">
                <span className="detail-champ-label">Nom complet</span>
                <span className="detail-champ-valeur">
                  {utilisateur.prenom} {utilisateur.nom}
                </span>
              </div>
              <div className="detail-champ">
                <span className="detail-champ-label">Courriel</span>
                <span className="detail-champ-valeur">{utilisateur.email}</span>
              </div>
              <div className="detail-champ">
                <span className="detail-champ-label">Téléphone</span>
                <span className="detail-champ-valeur">
                  {utilisateur.telephone || "Non renseigné"}
                </span>
              </div>
              <div className="detail-champ">
                <span className="detail-champ-label">Statut</span>
                <span className="detail-champ-valeur">
                  <BadgeStatut statut={utilisateur.statut} />
                </span>
              </div>
            </div>
          </section>

          {estCentral && (
            <section className="carte">
              <div className="section-entete">
                <h2 className="section-titre">Rôles et affectations</h2>
                {peutGerer && (
                  <Link
                    to={`/utilisateurs/${utilisateur.id}/affecter`}
                    className="bouton bouton-contour"
                  >
                    <ShieldCheck size={15} aria-hidden="true" />
                    Ajouter une affectation
                  </Link>
                )}
              </div>

              {utilisateur.affectations.length === 0 ? (
                <p className="texte-muet">Aucune affectation enregistrée.</p>
              ) : (
                <div className="tableau-conteneur">
                  <table>
                    <thead>
                      <tr>
                        <th>Rôle</th>
                        <th>Établissement</th>
                        <th>État</th>
                        {peutGerer && <th>Action</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {utilisateur.affectations.map((a) => {
                        const role = roles.find((r) => r.id === a.id_role);
                        const etab = etablissements.find(
                          (et) => et.id === a.id_etablissement
                        );
                        return (
                          <tr key={a.id}>
                            <td>
                              <strong>
                                {role ? libelleRole(role.code) : a.id_role}
                              </strong>
                            </td>
                            <td>{etab ? etab.nom : "Accès central"}</td>
                            <td>
                              <BadgeStatut
                                statut={a.actif ? "ACTIF" : "INACTIF"}
                              />
                            </td>
                            {peutGerer && (
                              <td>
                                {a.actif && (
                                  <button
                                    type="button"
                                    className="bouton bouton-danger bouton-icone"
                                    onClick={() => revoquer(a.id)}
                                    aria-label="Révoquer l'affectation"
                                    data-tooltip="Révoquer"
                                    data-icone-appliquee="true"
                                  >
                                    <Trash2 size={15} aria-hidden="true" />
                                    <span className="sr-only">Révoquer</span>
                                  </button>
                                )}
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}