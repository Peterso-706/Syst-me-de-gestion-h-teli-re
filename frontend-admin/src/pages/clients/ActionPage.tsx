import { FormEvent, useEffect, useState } from "react";
import { ArrowLeft, Eye, Save, UserPlus, UserRoundPen } from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { apiRequete } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";

interface Client {
  id: string;
  nom: string;
  prenom: string;
  email: string | null;
  telephone: string | null;
  nationalite: string | null;
  adresse: string | null;
}

type ActionClient = "creer" | "detail" | "modifier" | "supprimer";

export function ActionClientPage({ action }: { action: ActionClient }) {
  const { id } = useParams<{ id: string }>();
  const { etablissementActif, aPermission } = utiliserAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [client, setClient] = useState<Client | null>(null);
  const [nom, setNom] = useState("");
  const [prenom, setPrenom] = useState("");
  const [email, setEmail] = useState("");
  const [telephone, setTelephone] = useState("");
  const [nationalite, setNationalite] = useState("");
  const [adresse, setAdresse] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [chargement, setChargement] = useState(action !== "creer");
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    if (action === "creer" || !id || !etablissementActif) return;
    setChargement(true);
    apiRequete<Client>(`/admin/etablissements/${etablissementActif.id}/clients/${id}`)
      .then((donnee) => {
        setClient(donnee);
        setNom(donnee.nom);
        setPrenom(donnee.prenom);
        setEmail(donnee.email || "");
        setTelephone(donnee.telephone || "");
        setNationalite(donnee.nationalite || "");
        setAdresse(donnee.adresse || "");
      })
      .catch((e: Error) => setErreur(e.message))
      .finally(() => setChargement(false));
  }, [action, etablissementActif, id]);

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif || !aPermission("client.gerer")) return;
    setErreur(null);
    setEnvoi(true);
    try {
      if (action === "creer") {
        const resultat = await apiRequete<{ client: Client; doublons_potentiels: string[] }>(
          `/admin/etablissements/${etablissementActif.id}/clients`,
          {
            method: "POST",
            body: JSON.stringify({
              nom,
              prenom,
              email: email || undefined,
              telephone: telephone || undefined,
            }),
          }
        );
        navigate(`/clients/${resultat.client.id}`, {
          replace: true,
          state: {
            message:
              resultat.doublons_potentiels.length > 0
                ? `Client créé. ${resultat.doublons_potentiels.length} doublon(s) potentiel(s) détecté(s).`
                : "Dossier client créé avec succès.",
          },
        });
      } else if (action === "modifier" && id) {
        await apiRequete(`/admin/etablissements/${etablissementActif.id}/clients/${id}`, {
          method: "PATCH",
          body: JSON.stringify({
            nom,
            prenom,
            email: email || undefined,
            telephone: telephone || undefined,
            nationalite: nationalite || undefined,
            adresse: adresse || undefined,
          }),
        });
        navigate(`/clients/${id}`, { replace: true, state: { message: "Dossier client mis à jour." } });
      }
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setEnvoi(false);
    }
  }

  if (!etablissementActif) return <div className="carte">Aucun établissement sélectionné.</div>;
  if (chargement) return <div className="carte">Chargement du dossier client…</div>;
  if ((action === "creer" || action === "modifier") && !aPermission("client.gerer")) {
    return <div className="alerte alerte-erreur">Vous ne disposez pas des droits nécessaires pour gérer les clients.</div>;
  }
  if (action !== "creer" && !client) {
    return <div className="alerte alerte-erreur">{erreur || "Client introuvable."}</div>;
  }

  const icone = action === "creer" ? <UserPlus /> : action === "detail" ? <Eye /> : <UserRoundPen />;
  const titre = {
    creer: "Créer un dossier client",
    detail: "Dossier client",
    modifier: "Modifier le client",
    supprimer: "Suppression du client",
  }[action];

  return (
    <div>
      <PageHeader titre={titre} icone={icone} description={`Informations du client · ${etablissementActif.nom}`} />
      {typeof (location.state as { message?: unknown } | null)?.message === "string" && (
        <div className="alerte alerte-succes" role="status">{(location.state as { message: string }).message}</div>
      )}
      {erreur && <div className="alerte alerte-erreur" role="alert">{erreur}</div>}
      {action === "supprimer" ? (
        <section className="carte">
          <p>La suppression de dossiers clients n’est pas disponible dans l’API afin de préserver l’historique des réservations.</p>
          <Link className="bouton bouton-contour" to="/clients"><ArrowLeft size={17} /> Retour aux clients</Link>
        </section>
      ) : action === "detail" && client ? (
        <section className="carte">
          <h2>{client.prenom} {client.nom}</h2>
          <dl className="grille-2">
            <div><dt>Courriel</dt><dd>{client.email || "Non renseigné"}</dd></div>
            <div><dt>Téléphone</dt><dd>{client.telephone || "Non renseigné"}</dd></div>
            <div><dt>Nationalité</dt><dd>{client.nationalite || "Non renseignée"}</dd></div>
            <div><dt>Adresse</dt><dd>{client.adresse || "Non renseignée"}</dd></div>
          </dl>
          <div className="page-form-actions">
            <Link className="bouton bouton-contour" to="/clients"><ArrowLeft size={17} /> Retour à la liste</Link>
            {aPermission("client.gerer") && <Link className="bouton bouton-primaire" to={`/clients/${client.id}/modifier`}><UserRoundPen size={17} /> Modifier</Link>}
          </div>
        </section>
      ) : (
        <form className="carte" onSubmit={soumettre}>
          <div className="grille-2">
            <div className="champ-groupe"><label htmlFor="client-nom">Nom *</label><input id="client-nom" className="champ-controle" value={nom} onChange={(e) => setNom(e.target.value)} required /></div>
            <div className="champ-groupe"><label htmlFor="client-prenom">Prénom *</label><input id="client-prenom" className="champ-controle" value={prenom} onChange={(e) => setPrenom(e.target.value)} required /></div>
            <div className="champ-groupe"><label htmlFor="client-email">Courriel</label><input id="client-email" type="email" className="champ-controle" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            <div className="champ-groupe"><label htmlFor="client-telephone">Téléphone</label><input id="client-telephone" type="tel" inputMode="tel" pattern="\+?[0-9][0-9 .\(\)\-]*" minLength={7} maxLength={50} className="champ-controle" value={telephone} onChange={(e) => setTelephone(e.target.value)} /></div>
            {action === "modifier" && <>
              <div className="champ-groupe"><label htmlFor="client-nationalite">Nationalité</label><input id="client-nationalite" className="champ-controle" value={nationalite} onChange={(e) => setNationalite(e.target.value)} /></div>
              <div className="champ-groupe"><label htmlFor="client-adresse">Adresse</label><input id="client-adresse" className="champ-controle" value={adresse} onChange={(e) => setAdresse(e.target.value)} /></div>
            </>}
          </div>
          <footer className="page-form-actions">
            <Link className="bouton bouton-contour" to="/clients"><ArrowLeft size={17} /> Annuler</Link>
            <button type="submit" className="bouton bouton-primaire" disabled={envoi}>
              {action === "creer" ? <UserPlus size={17} /> : <Save size={17} />}
              {envoi ? "Enregistrement…" : action === "creer" ? "Créer le client" : "Enregistrer"}
            </button>
          </footer>
        </form>
      )}
    </div>
  );
}
