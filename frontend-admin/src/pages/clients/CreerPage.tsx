import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, UserPlus, X } from "lucide-react";
import { apiRequete } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import { BanniereErreur } from "../../components/Etats";
import { ResultatCreationClient } from "./_types";

export function CreerPage() {
  const { etablissementActif, aPermission } = utiliserAuth();
  const navigate = useNavigate();

  const peutGerer = aPermission("client.gerer");

  const [nom, setNom] = useState("");
  const [prenom, setPrenom] = useState("");
  const [email, setEmail] = useState("");
  const [telephone, setTelephone] = useState("");
  const [nationalite, setNationalite] = useState("");
  const [adresse, setAdresse] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif || !peutGerer) return;
    setEnCours(true);
    setErreur(null);
    try {
      const res = await apiRequete<ResultatCreationClient>(
        `/admin/etablissements/${etablissementActif.id}/clients`,
        {
          method: "POST",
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
      const message =
        res.doublons_potentiels.length > 0
          ? `Client créé. ${res.doublons_potentiels.length} doublon(s) potentiel(s) détecté(s).`
          : "Dossier client créé avec succès.";
      navigate(`/clients/${res.client.id}`, {
        replace: true,
        state: { message },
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
        <PageHeader
          titre="Créer un dossier client"
          icone={<UserPlus />}
          retourVers="/clients"
        />
        <div className="alerte alerte-erreur">
          Vous ne disposez pas des droits nécessaires pour gérer les clients.
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        titre="Créer un dossier client"
        description={`Clients · ${etablissementActif.nom}`}
        icone={<UserPlus />}
        retourVers="/clients"
        retourLibelle="Liste des clients"
        filAriane={[
          { label: "Clients", to: "/clients" },
          { label: "Nouveau client" },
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
              placeholder="Ex. : client@example.com"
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
              placeholder="Ex. : +509 22 00 00 00"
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
              placeholder="Ex. : Haïtienne"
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
              placeholder="Ex. : 12, Rue Capois"
            />
          </div>
        </div>

        <footer className="page-form-actions">
          <Link to="/clients" className="bouton bouton-contour">
            <X size={16} aria-hidden="true" />
            Annuler
          </Link>
          <button
            type="submit"
            className="bouton bouton-primaire"
            disabled={enCours}
          >
            <Check size={16} aria-hidden="true" />
            {enCours ? "Création…" : "Créer le client"}
          </button>
        </footer>
      </form>
    </div>
  );
}