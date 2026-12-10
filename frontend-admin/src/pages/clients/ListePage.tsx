import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Eye, Pencil, Search, UserPlus, Users, X } from "lucide-react";
import { apiRequete, ReponsePaginee } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import {
  BanniereErreur,
  BanniereSucces,
  EtatChargement,
  EtatVide,
} from "../../components/Etats";
import { Client } from "./_types";

export function ListePage() {
  const { etablissementActif, aPermission } = utiliserAuth();
  const location = useLocation();

  const peutGerer = aPermission("client.gerer");

  const [clients, setClients] = useState<Client[]>([]);
  const [recherche, setRecherche] = useState("");
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);

  const messageNavigation =
    typeof (location.state as { message?: unknown } | null)?.message === "string"
      ? (location.state as { message: string }).message
      : null;

  const charger = useCallback(async () => {
    if (!etablissementActif) return;
    setChargement(true);
    setErreur(null);
    try {
      const qs = recherche
        ? `?recherche=${encodeURIComponent(recherche)}`
        : "";
      const res = await apiRequete<ReponsePaginee<Client>>(
        `/admin/etablissements/${etablissementActif.id}/clients${qs}`
      );
      setClients(res.elements);
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setChargement(false);
    }
  }, [etablissementActif, recherche]);

  useEffect(() => {
    charger();
  }, [charger]);

  function initialesClient(client: Client): string {
    return `${client.prenom.charAt(0)}${client.nom.charAt(0)}`.toLocaleUpperCase(
      "fr-FR"
    );
  }

  function renduActions(client: Client) {
    return (
      <div className="actions-ligne actions-client-pro">
        <Link
          to={`/clients/${client.id}`}
          className="bouton bouton-contour bouton-icone"
          aria-label={`Voir le dossier de ${client.prenom} ${client.nom}`}
          data-tooltip="Voir"
          data-icone-appliquee="true"
        >
          <Eye size={16} aria-hidden="true" />
          <span className="sr-only">Voir le dossier</span>
        </Link>
        {peutGerer && (
          <Link
            to={`/clients/${client.id}/modifier`}
            className="bouton bouton-contour bouton-icone"
            aria-label={`Modifier ${client.prenom} ${client.nom}`}
            data-tooltip="Modifier"
            data-icone-appliquee="true"
          >
            <Pencil size={16} aria-hidden="true" />
            <span className="sr-only">Modifier</span>
          </Link>
        )}
      </div>
    );
  }

  if (!etablissementActif) {
    return (
      <div>
        <PageHeader titre="Clients" icone={<Users />} />
        <EtatVide message="Aucun établissement sélectionné." />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        titre={`Clients — ${etablissementActif.nom}`}
        description="Dossiers clients et coordonnées"
        icone={<Users />}
        action={
          peutGerer && (
            <Link to="/clients/creer" className="bouton bouton-primaire">
              <UserPlus size={16} aria-hidden="true" />
              Nouveau client
            </Link>
          )
        }
      />

      <BanniereErreur message={erreur} />
      <BanniereSucces message={messageNavigation} />

      {/* Barre de recherche */}
      <div className="carte formulaire-filtres">
        <div className="champ-groupe">
          <label htmlFor="rech-client">Rechercher un client</label>
          <div className="champ-avec-icone">
            <Search size={16} aria-hidden="true" className="champ-icone" />
            <input
              id="rech-client"
              className="champ-controle"
              placeholder="Nom, prénom, courriel ou téléphone…"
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

      {/* Tableau */}
      {chargement ? (
        <EtatChargement message="Chargement des clients…" />
      ) : clients.length === 0 ? (
        <EtatVide
          message={
            recherche
              ? `Aucun client ne correspond à « ${recherche} ».`
              : "Aucun client pour le moment."
          }
          action={
            peutGerer && (
              <Link to="/clients/creer" className="bouton bouton-primaire">
                <UserPlus size={16} aria-hidden="true" />
                Créer un client
              </Link>
            )
          }
        />
      ) : (
        <>
          <div className="carte tableau-conteneur vue-tableau">
            <table className="tableau-pro">
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Courriel</th>
                  <th>Téléphone</th>
                  <th>Nationalité</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {clients.map((client) => (
                  <tr key={client.id}>
                    <td>
                      <div className="cellule-client-pro">
                        <div className="avatar-client-pro" aria-hidden="true">
                          {initialesClient(client)}
                        </div>
                        <Link
                          to={`/clients/${client.id}`}
                          className="lien-client"
                        >
                          <strong>
                            {client.prenom} {client.nom}
                          </strong>
                        </Link>
                      </div>
                    </td>
                    <td>{client.email || "—"}</td>
                    <td>{client.telephone || "—"}</td>
                    <td>{client.nationalite || "—"}</td>
                    <td className="text-right">{renduActions(client)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="vue-cartes-clients">
            {clients.map((client) => (
              <article key={client.id} className="carte-client-pro">
                <header className="carte-client-entete">
                  <div className="cellule-client-pro">
                    <div className="avatar-client-pro" aria-hidden="true">
                      {initialesClient(client)}
                    </div>
                    <h2 className="carte-client-nom">
                      <Link
                        to={`/clients/${client.id}`}
                        className="lien-client"
                      >
                        {client.prenom} {client.nom}
                      </Link>
                    </h2>
                  </div>
                </header>

                <dl className="carte-client-infos">
                  <div className="carte-client-info">
                    <dt>Courriel</dt>
                    <dd>{client.email || "—"}</dd>
                  </div>
                  <div className="carte-client-info">
                    <dt>Téléphone</dt>
                    <dd>{client.telephone || "—"}</dd>
                  </div>
                  <div className="carte-client-info">
                    <dt>Nationalité</dt>
                    <dd>{client.nationalite || "—"}</dd>
                  </div>
                </dl>

                <footer className="carte-client-actions">
                  {renduActions(client)}
                </footer>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}