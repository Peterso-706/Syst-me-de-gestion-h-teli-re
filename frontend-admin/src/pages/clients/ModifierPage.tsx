import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Check, Pencil, X } from "lucide-react";
import { apiRequete } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import { BanniereErreur, EtatChargement } from "../../components/Etats";
import { Client } from "./_types";

export function ModifierPage() {
  const { id } = useParams<{ id: string }>();
  const { etablissementActif, aPermission } = utiliserAuth();
  const navigate = useNavigate();

  const peutGerer = aPermission("client.gerer");

  const [client, setClient] = useState<Client | null>(null);
  const [nom, setNom] = useState("");
  const [prenom, setPrenom] = useState("");
  const [email, setEmail] = useState("");
  const [telephone, setTelephone] = useState("");
  const [nationalite, setNationalite] = useState("");
  const [adresse, setAdresse] = useState("");
  const [chargement, setChargement] = useState(true);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!etablissementActif || !id) return;
    setChargement(true);
    apiRequete<Client>(
      `/admin/etablissements/${etablissementActif.id}/clients/${id}`
    )
      .then((data) => {
        setClient(data);
        setNom(data.nom);
        setPrenom(data.prenom);
        setEmail(data.email || "");
        setTelephone(data.telephone || "");
        setNationalite(data.nationalite || "");
        setAdresse(data.adresse || "");
      })
      .catch((e) => setErreur((e as Error).message))
      .finally(() => setChargement(false));
  }, [etablissementActif, id]);

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif || !id || !peutGerer) return;
    setEnCours(true);
    setErreur(null);
    try {
      await apiRequete(
        `/admin/etablissements/${etablissementActif.id}/clients/${id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            nom,
            prenom,
            email: email || undefined,
            telephone: telephone || undefined,
            nationalite: nationalite || undefined,
            adresse: adresse || undefined,
          }),
        }
      );
      navigate(`/clients/${id}`, {
        replace: true,
        state: { message: "Dossier client mis à jour." },
      });
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setEnCours(false);
    }
  }

  if (!etablissementActif) {
    return <div className="carte">Aucun établissement sélectionné.</div>;
  }

  if (!peutGerer) {
    return (
      <div>
        <PageHeader titre="Modifier le client" icone={<Pencil />} />
        <div className="alerte alerte-erreur">
          Vous ne disposez pas des droits nécessaires pour gérer les clients.
        </div>
      </div>
    );
  }

  if (chargement) {
    return (
      <div>
        <PageHeader titre="Modifier le client" icone={<Pencil />} />
        <EtatChargement message="Chargement du dossier client…" />
      </div>
    );
  }

  if (!client) {
    return (
      <div>
        <PageHeader titre="Modifier le client" icone={<Pencil />} />
        <BanniereErreur message={erreur || "Client introuvable."} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        titre={`Modifier ${client.prenom} ${client.nom}`}
        description={`Client · ${etablissementActif.nom}`}
        icone={<Pencil />}
        retourVers={`/clients/${client.id}`}
        retourLibelle="Retour au dossier"
        filAriane={[
          { label: "Clients", to: "/clients" },
          {
            label: `${client.prenom} ${client.nom}`,
            to: `/clients/${client.id}`,
          },
          { label: "Modifier" },
        ]}
      />

      <BanniereErreur message={erreur} />

      <form onSubmit={soumettre} className="carte form-carte">
        <div className="grille-2">
          <div className="champ-groupe">
            <label htmlFor="client-prenom">
              Prénom <span className="obligatoire">*</span>
            </label>
            <input
              id="client-prenom"
              className="champ-controle"
              value={prenom}
              onChange={(e) => setPrenom(e.target.value)}
              required
              autoComplete="given-name"
            />
          </div>
          <div className="champ-groupe">
            <label htmlFor="client-nom">
              Nom <span className="obligatoire">*</span>
            </label>
            <input
              id="client-nom"
              className="champ-controle"
              value={nom}
              onChange={(e) => setNom(e.target.value)}
              required
              autoComplete="family-name"
            />
          </div>
          <div className="champ-groupe">
            <label htmlFor="client-email">Courriel</label>
            <input
              id="client-email"
              type="email"
              className="champ-controle"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
          </div>
          <div className="champ-groupe">
            <label htmlFor="client-telephone">Téléphone</label>
            <input
              id="client-telephone"
              type="tel"
              inputMode="tel"
              pattern="\+?[0-9][0-9 .\(\)\-]*"
              minLength={7}
              maxLength={50}
              className="champ-controle"
              value={telephone}
              onChange={(e) => setTelephone(e.target.value)}
              autoComplete="tel"
            />
          </div>
          <div className="champ-groupe">
            <label htmlFor="client-nationalite">Nationalité</label>
            <input
              id="client-nationalite"
              className="champ-controle"
              value={nationalite}
              onChange={(e) => setNationalite(e.target.value)}
              autoComplete="country-name"
            />
          </div>
          <div className="champ-groupe">
            <label htmlFor="client-adresse">Adresse</label>
            <input
              id="client-adresse"
              className="champ-controle"
              value={adresse}
              onChange={(e) => setAdresse(e.target.value)}
              autoComplete="street-address"
            />
          </div>
        </div>

        <footer className="page-form-actions">
          <Link
            to={`/clients/${client.id}`}
            className="bouton bouton-contour"
          >
            <X size={16} aria-hidden="true" />
            Annuler
          </Link>
          <button
            type="submit"
            className="bouton bouton-primaire"
            disabled={enCours}
          >
            <Check size={16} aria-hidden="true" />
            {enCours ? "Enregistrement…" : "Enregistrer"}
          </button>
        </footer>
      </form>
    </div>
  );
}