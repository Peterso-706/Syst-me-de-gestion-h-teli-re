import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Eye,
  Search,
  ShieldCheck,
  UserCheck,
  UserPlus,
  UserRoundPen,
  UserX,
  Users,
  X,
} from "lucide-react";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import {
  BadgeStatut,
  BanniereErreur,
  BanniereSucces,
  EtatChargement,
  EtatVide,
} from "../../components/Etats";
import {
  listerUtilisateursEtRoles,
  Utilisateur,
} from "../../services/utilisateurs";

export function ListePage() {
  const {
    etablissementActif,
    estCentral,
    aPermission,
    aPermissionCentrale,
  } = utiliserAuth();
  const location = useLocation();

  const peutGerer = estCentral
    ? aPermissionCentrale("utilisateur.gerer")
    : aPermission("utilisateur.gerer");

  const [utilisateurs, setUtilisateurs] = useState<Utilisateur[]>([]);
  const [recherche, setRecherche] = useState("");
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);

  const messageNavigation =
    typeof (location.state as { message?: unknown } | null)?.message === "string"
      ? (location.state as { message: string }).message
      : null;

  const charger = useCallback(async () => {
    setChargement(true);
    setErreur(null);
    try {
      const { utilisateurs: liste } = await listerUtilisateursEtRoles(
        estCentral,
        etablissementActif?.id
      );
      setUtilisateurs(liste);
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setChargement(false);
    }
  }, [estCentral, etablissementActif]);

  useEffect(() => {
    charger();
  }, [charger]);

  const filtres = utilisateurs.filter((u) => {
    const q = recherche.trim().toLowerCase();
    if (!q) return true;
    return (
      u.nom.toLowerCase().includes(q) ||
      u.prenom.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q)
    );
  });

  function renduActions(u: Utilisateur) {
    return (
      <div className="actions-ligne">
        <Link
          to={`/utilisateurs/${u.id}`}
          className="bouton bouton-contour bouton-icone"
          data-tooltip="Détails"
          aria-label={`Détails de ${u.prenom} ${u.nom}`}
          data-icone-appliquee="true"
        >
          <Eye size={16} aria-hidden="true" />
          <span className="sr-only">Voir</span>
        </Link>

        {peutGerer && (
          <>
            <Link
              to={`/utilisateurs/${u.id}/modifier`}
              className="bouton bouton-contour bouton-icone"
              data-tooltip="Modifier"
              aria-label={`Modifier ${u.prenom} ${u.nom}`}
              data-icone-appliquee="true"
            >
              <UserRoundPen size={16} aria-hidden="true" />
              <span className="sr-only">Modifier</span>
            </Link>

            <Link
              to={`/utilisateurs/${u.id}/affecter`}
              className="bouton bouton-contour bouton-icone"
              data-tooltip="Rôle"
              aria-label={`Attribuer un rôle à ${u.prenom} ${u.nom}`}
              data-icone-appliquee="true"
            >
              <ShieldCheck size={16} aria-hidden="true" />
              <span className="sr-only">Rôle</span>
            </Link>

            <Link
              to={`/utilisateurs/${u.id}/supprimer`}
              className={`bouton bouton-icone ${
                u.statut === "ACTIF" ? "bouton-danger" : "bouton-primaire"
              }`}
              data-tooltip={u.statut === "ACTIF" ? "Suspendre" : "Réactiver"}
              aria-label={
                u.statut === "ACTIF"
                  ? `Suspendre ${u.prenom} ${u.nom}`
                  : `Réactiver ${u.prenom} ${u.nom}`
              }
              data-icone-appliquee="true"
            >
              {u.statut === "ACTIF" ? (
                <UserX size={16} aria-hidden="true" />
              ) : (
                <UserCheck size={16} aria-hidden="true" />
              )}
              <span className="sr-only">
                {u.statut === "ACTIF" ? "Suspendre" : "Réactiver"}
              </span>
            </Link>
          </>
        )}
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        titre={`Utilisateurs & Rôles${
          !estCentral && etablissementActif ? ` — ${etablissementActif.nom}` : ""
        }`}
        icone={<Users />}
        description="Gestion des comptes, rôles d'accès et statuts"
        action={
          peutGerer && (
            <Link to="/utilisateurs/creer" className="bouton bouton-primaire">
              <UserPlus size={16} aria-hidden="true" />
              Nouvel utilisateur
            </Link>
          )
        }
      />

      <BanniereErreur message={erreur} />
      <BanniereSucces message={messageNavigation} />

      <div className="carte formulaire-filtres">
        <div className="champ-groupe">
          <label htmlFor="rech-user">Rechercher un utilisateur</label>
          <div className="champ-avec-icone">
            <Search size={16} aria-hidden="true" className="champ-icone" />
            <input
              id="rech-user"
              className="champ-controle"
              placeholder="Nom, prénom ou courriel…"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
            />
            {recherche && (
              <button
                type="button"
                className="champ-effacer"
                onClick={() => setRecherche("")}
                aria-label="Effacer la recherche"
                data-tooltip="Effacer"
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>

      {chargement ? (
        <EtatChargement message="Chargement des utilisateurs…" />
      ) : filtres.length === 0 ? (
        <EtatVide
          message={
            recherche
              ? `Aucun résultat pour « ${recherche} ».`
              : "Aucun utilisateur pour le moment."
          }
          action={
            peutGerer && (
              <Link to="/utilisateurs/creer" className="bouton bouton-primaire">
                <UserPlus size={16} aria-hidden="true" />
                Créer un utilisateur
              </Link>
            )
          }
        />
      ) : (
        <>
          {/* VUE DESKTOP : TABLEAU PROPRE (>= 900px) */}
          <div className="carte tableau-conteneur vue-tableau">
            <table className="tableau-pro">
              <thead>
                <tr>
                  <th>Utilisateur</th>
                  <th>Contact</th>
                  <th>Statut</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtres.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <div className="cellule-utilisateur">
                        <div className="avatar-initiales">
                          {u.prenom.charAt(0)}{u.nom.charAt(0)}
                        </div>
                        <div>
                          <strong>{u.prenom} {u.nom}</strong>
                          <span className="sous-texte">{u.telephone || "—"}</span>
                        </div>
                      </div>
                    </td>
                    <td>{u.email}</td>
                    <td>
                      <BadgeStatut statut={u.statut} />
                    </td>
                    <td className="text-right">
                      <div style={{ display: "flex", justifyContent: "flex-end" }}>
                        {renduActions(u)}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* VUE MOBILE : BÈL KAT (< 900px) */}
          <div className="vue-cartes-utilisateurs">
            {filtres.map((u) => (
              <article key={u.id} className="carte-utilisateur-pro">
                <div className="carte-utilisateur-haut">
                  <div className="cellule-utilisateur">
                    <div className="avatar-initiales">
                      {u.prenom.charAt(0)}{u.nom.charAt(0)}
                    </div>
                    <div>
                      <strong>{u.prenom} {u.nom}</strong>
                      <span className="sous-texte">{u.email}</span>
                    </div>
                  </div>
                  <BadgeStatut statut={u.statut} />
                </div>
                
                <div className="carte-utilisateur-bas">
                  {renduActions(u)}
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}