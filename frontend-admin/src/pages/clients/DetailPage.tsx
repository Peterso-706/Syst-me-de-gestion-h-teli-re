import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { Eye, Pencil } from "lucide-react";
import { apiRequete } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import {
  BanniereErreur,
  BanniereSucces,
  EtatChargement,
  EtatVide,
} from "../../components/Etats";
import { Client } from "./_types";

export function DetailPage() {
  const { id } = useParams<{ id: string }>();
  const { etablissementActif, aPermission } = utiliserAuth();
  const location = useLocation();

  const peutGerer = aPermission("client.gerer");

  const [client, setClient] = useState<Client | null>(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);

  const messageNavigation =
    typeof (location.state as { message?: unknown } | null)?.message === "string"
      ? (location.state as { message: string }).message
      : null;

  const charger = useCallback(async () => {
    if (!etablissementActif || !id) return;
    setChargement(true);
    setErreur(null);
    try {
      const data = await apiRequete<Client>(
        `/admin/etablissements/${etablissementActif.id}/clients/${id}`
      );
      setClient(data);
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setChargement(false);
    }
  }, [etablissementActif, id]);

  useEffect(() => {
    charger();
  }, [charger]);

  if (!etablissementActif) {
    return <div className="carte">Aucun établissement sélectionné.</div>;
  }

  if (chargement) {
    return (
      <div>
        <PageHeader titre="Dossier client" icone={<Eye />} />
        <EtatChargement message="Chargement du dossier client…" />
      </div>
    );
  }

  if (!client) {
    return (
      <div>
        <PageHeader titre="Dossier client" icone={<Eye />} />
        <BanniereErreur message={erreur || "Client introuvable."} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        titre={`${client.prenom} ${client.nom}`}
        description={`Client · ${etablissementActif.nom}`}
        icone={<Eye />}
        retourVers="/clients"
        retourLibelle="Liste des clients"
        filAriane={[
          { label: "Clients", to: "/clients" },
          { label: `${client.prenom} ${client.nom}` },
        ]}
        action={
          peutGerer && (
            <Link
              to={`/clients/${client.id}/modifier`}
              className="bouton bouton-primaire"
            >
              <Pencil size={16} aria-hidden="true" />
              Modifier
            </Link>
          )
        }
      />

      <BanniereErreur message={erreur} />
      <BanniereSucces message={messageNavigation} />

      <section className="carte form-carte">
        <div className="section-entete">
          <h2 className="section-titre">Informations du client</h2>
        </div>

        <div className="detail-grille">
          <div className="detail-champ">
            <span className="detail-champ-label">Nom complet</span>
            <span className="detail-champ-valeur">
              <strong>
                {client.prenom} {client.nom}
              </strong>
            </span>
          </div>
          <div className="detail-champ">
            <span className="detail-champ-label">Courriel</span>
            <span className="detail-champ-valeur">
              {client.email || "Non renseigné"}
            </span>
          </div>
          <div className="detail-champ">
            <span className="detail-champ-label">Téléphone</span>
            <span className="detail-champ-valeur">
              {client.telephone || "Non renseigné"}
            </span>
          </div>
          <div className="detail-champ">
            <span className="detail-champ-label">Nationalité</span>
            <span className="detail-champ-valeur">
              {client.nationalite || "Non renseignée"}
            </span>
          </div>
          <div className="detail-champ" style={{ gridColumn: "1 / -1" }}>
            <span className="detail-champ-label">Adresse</span>
            <span className="detail-champ-valeur">
              {client.adresse || "Non renseignée"}
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}