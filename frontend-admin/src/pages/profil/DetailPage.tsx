import { Link } from "react-router-dom";
import {
  Mail,
  ShieldAlert,
  ShieldCheck,
  User,
  UserCheck,
} from "lucide-react";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import { BadgeStatut, EtatVide } from "../../components/Etats";
import { libelleRole } from "../../utils/libelles";

export function DetailPage() {
  const { profil } = utiliserAuth();

  if (!profil) {
    return (
      <div>
        <PageHeader titre="Mon profil & Sécurité" icone={<UserCheck />} />
        <EtatVide message="Profil introuvable. Reconnectez-vous." />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        titre="Mon profil & Sécurité"
        description={profil.email}
        icone={<UserCheck />}
        action={
          !profil.mfa_active && (
            <Link to="/profil/modifier" className="bouton bouton-primaire">
              <ShieldCheck size={16} aria-hidden="true" />
              Configurer la MFA
            </Link>
          )
        }
        filAriane={[{ label: "Mon profil" }]}
      />

      <div className="espace-vertical">
        {/* --------------------------------------------------------------
            Section 1 : Informations personnelles
            -------------------------------------------------------------- */}
        <section className="carte">
          <div className="section-entete">
            <h2 className="section-titre">Informations personnelles</h2>
          </div>

          <div className="detail-grille">
            <div className="detail-champ">
              <span className="detail-champ-label">
                <User
                  size={14}
                  aria-hidden="true"
                  style={{
                    display: "inline",
                    verticalAlign: "middle",
                    marginRight: 4,
                  }}
                />
                Nom complet
              </span>
              <span className="detail-champ-valeur">
                {profil.prenom} {profil.nom}
              </span>
            </div>

            <div className="detail-champ">
              <span className="detail-champ-label">
                <Mail
                  size={14}
                  aria-hidden="true"
                  style={{
                    display: "inline",
                    verticalAlign: "middle",
                    marginRight: 4,
                  }}
                />
                Courriel
              </span>
              <span className="detail-champ-valeur">{profil.email}</span>
            </div>

            <div className="detail-champ">
              <span className="detail-champ-label">Rôles</span>
              <span className="detail-champ-valeur">
                {profil.roles.map((r) => libelleRole(r)).join(", ") || "—"}
              </span>
            </div>
          </div>
        </section>

        {/* --------------------------------------------------------------
            Section 2 : Sécurité
            -------------------------------------------------------------- */}
        <section
          className={`carte ${profil.mfa_active ? "carte-accent" : ""}`}
        >
          <div className="section-entete">
            <h2 className="section-titre">Sécurité du compte</h2>
            <BadgeStatut statut={profil.mfa_active ? "ACTIF" : "INACTIF"} />
          </div>

          <div className="detail-grille">
            <div className="detail-champ">
              <span className="detail-champ-label">
                Authentification multifacteur
              </span>
              <span className="detail-champ-valeur">
                {profil.mfa_active ? (
                  <>
                    <ShieldCheck
                      size={16}
                      aria-hidden="true"
                      style={{
                        display: "inline",
                        verticalAlign: "middle",
                        marginRight: 4,
                        color: "var(--success)",
                      }}
                    />
                    Activée
                  </>
                ) : (
                  <>
                    <ShieldAlert
                      size={16}
                      aria-hidden="true"
                      style={{
                        display: "inline",
                        verticalAlign: "middle",
                        marginRight: 4,
                        color: "var(--warning)",
                      }}
                    />
                    Non configurée
                  </>
                )}
              </span>
            </div>
          </div>

          {!profil.mfa_active && (
            <>
              <div className="alerte alerte-info" role="status">
                Nous vous recommandons fortement d'activer la MFA pour protéger
                votre compte contre les accès non autorisés.
              </div>
              <div className="page-form-actions">
                <Link
                  to="/profil/modifier"
                  className="bouton bouton-primaire"
                >
                  <ShieldCheck size={16} aria-hidden="true" />
                  Activer la MFA
                </Link>
              </div>
            </>
          )}

          {profil.mfa_active && (
            <p className="texte-muet" style={{ marginTop: "1rem", marginBottom: 0 }}>
              Votre compte est protégé par un second facteur d'authentification.
              Aucune action supplémentaire n'est requise.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}