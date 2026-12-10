import { Link, useLocation } from "react-router-dom";
import { Building2, Eye, Pencil } from "lucide-react";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import {
  BadgeStatut,
  BanniereSucces,
  EtatVide,
} from "../../components/Etats";

export function ListePage() {
  const { etablissementActif, etablissements, aPermission } = utiliserAuth();
  const location = useLocation();

  const peutGerer = aPermission(
    "etablissement.gerer",
    "etablissement.parametres"
  );

  const messageNavigation =
    typeof (location.state as { message?: unknown } | null)?.message === "string"
      ? (location.state as { message: string }).message
      : null;

  if (!etablissementActif) {
    return (
      <div>
        <PageHeader
          titre="Hôtel"
          icone={<Building2 />}
          description="Configuration de l'établissement actif"
        />
        <EtatVide message="Aucun établissement sélectionné. Configurez l'hôtel avant de continuer." />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        titre="Paramètres de l'hôtel"
        icone={<Building2 />}
        description={`Établissement actif : ${etablissementActif.nom} (${etablissementActif.code})`}
        action={
          <>
            <Link to="/hotel/detail" className="bouton bouton-contour">
              <Eye size={16} aria-hidden="true" />
              Détails complets
            </Link>
            {peutGerer && (
              <Link to="/hotel/modifier" className="bouton bouton-primaire">
                <Pencil size={16} aria-hidden="true" />
                Modifier les paramètres
              </Link>
            )}
          </>
        }
      />

      <BanniereSucces message={messageNavigation} />

      <div className="espace-vertical">
        {/* Établissement actif */}
        <section className="carte">
          <div className="section-entete">
            <h2 className="section-titre">Établissement actif</h2>
            <BadgeStatut statut={etablissementActif.statut} />
          </div>

          <div className="detail-grille">
            <div className="detail-champ">
              <span className="detail-champ-label">Nom</span>
              <span className="detail-champ-valeur">
                {etablissementActif.nom}
              </span>
            </div>
            <div className="detail-champ">
              <span className="detail-champ-label">Code</span>
              <span className="detail-champ-valeur">
                <code>{etablissementActif.code}</code>
              </span>
            </div>
            <div className="detail-champ">
              <span className="detail-champ-label">Ville / Pays</span>
              <span className="detail-champ-valeur">
                {etablissementActif.ville || "—"}, {etablissementActif.pays}
              </span>
            </div>
            <div className="detail-champ">
              <span className="detail-champ-label">Adresse</span>
              <span className="detail-champ-valeur">
                {etablissementActif.adresse}
              </span>
            </div>
            <div className="detail-champ">
              <span className="detail-champ-label">Téléphone</span>
              <span className="detail-champ-valeur">
                {etablissementActif.telephone || "—"}
              </span>
            </div>
            <div className="detail-champ">
              <span className="detail-champ-label">Portail public</span>
              <span className="detail-champ-valeur">
                <BadgeStatut
                  statut={etablissementActif.publie ? "PUBLIE" : "INACTIF"}
                />
              </span>
            </div>
          </div>
        </section>

        {/* Tous les établissements */}
        {etablissements.length > 1 && (
          <section className="carte">
            <div className="section-entete">
              <h2 className="section-titre">
                Tous les établissements accessibles
                <span className="section-compteur">
                  {" "}
                  · {etablissements.length}
                </span>
              </h2>
            </div>

            {/* Desktop : tableau */}
            <div className="tableau-conteneur vue-tableau">
              <table className="tableau-pro">
                <thead>
                  <tr>
                    <th>Établissement</th>
                    <th>Ville</th>
                    <th>Statut</th>
                    <th>Publication</th>
                  </tr>
                </thead>
                <tbody>
                  {etablissements.map((e) => (
                    <tr key={e.id}>
                      <td>
                        <div className="cellule-utilisateur">
                          <div className="avatar-initiales" aria-hidden="true">
                            {e.code.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <strong>{e.nom}</strong>
                            <span className="sous-texte">
                              <code>{e.code}</code>
                            </span>
                          </div>
                        </div>
                      </td>
                      <td>{e.ville || "—"}</td>
                      <td>
                        <BadgeStatut statut={e.statut} />
                      </td>
                      <td>
                        <BadgeStatut
                          statut={e.publie ? "PUBLIE" : "INACTIF"}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile : cartes */}
            <div className="vue-cartes vue-cartes-etablissements">
              {etablissements.map((e) => (
                <article key={e.id} className="carte-item-pro">
                  <div className="carte-item-haut">
                    <div className="cellule-utilisateur">
                      <div className="avatar-initiales" aria-hidden="true">
                        {e.code.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <strong>{e.nom}</strong>
                        <span className="sous-texte">
                          <code>{e.code}</code>
                          {e.ville ? ` · ${e.ville}` : ""}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="carte-item-infos">
                    <div className="info-item">
                      <span className="info-item-label">Statut</span>
                      <span className="info-item-valeur">
                        <BadgeStatut statut={e.statut} />
                      </span>
                    </div>
                    <div className="info-item">
                      <span className="info-item-label">Publication</span>
                      <span className="info-item-valeur">
                        <BadgeStatut
                          statut={e.publie ? "PUBLIE" : "INACTIF"}
                        />
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}