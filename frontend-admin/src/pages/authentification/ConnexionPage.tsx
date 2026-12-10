import { FormEvent, KeyboardEvent, useState } from "react";
import {
  ArrowLeft,
  Check,
  Hotel,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  Send,
} from "lucide-react";
import { apiRequete } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import {
  BanniereErreur,
  BanniereSucces,
} from "../../components/Etats";
import { MODES_AUTHENTIFICATION, ModeAuth } from "./_types";

export function ConnexionPage() {
  const { connecter } = utiliserAuth();

  const [mode, setMode] = useState<ModeAuth>("connexion");
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [codeMfa, setCodeMfa] = useState("");
  const [jeton, setJeton] = useState("");
  const [nouveauMdp, setNouveauMdp] = useState("");
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [succes, setSucces] = useState<string | null>(null);

  async function soumettreConnexion(e: FormEvent) {
    e.preventDefault();
    setErreur(null);
    setSucces(null);
    setChargement(true);
    try {
      await connecter(email, motDePasse, codeMfa || undefined);
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setChargement(false);
    }
  }

  async function soumettreRecuperation(e: FormEvent) {
    e.preventDefault();
    setErreur(null);
    setSucces(null);
    setChargement(true);
    try {
      const res = await apiRequete<{ message: string }>(
        "/auth/recuperation-mot-de-passe",
        {
          method: "POST",
          body: JSON.stringify({ email }),
        }
      );
      setSucces(res.message);
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setChargement(false);
    }
  }

  async function soumettreReinit(e: FormEvent) {
    e.preventDefault();
    setErreur(null);
    setSucces(null);
    setChargement(true);
    try {
      const res = await apiRequete<{ message: string }>(
        "/auth/reinitialisation-mot-de-passe",
        {
          method: "POST",
          body: JSON.stringify({
            jeton,
            nouveau_mot_de_passe: nouveauMdp,
          }),
        }
      );
      setSucces(res.message);
      setMode("connexion");
      setJeton("");
      setNouveauMdp("");
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setChargement(false);
    }
  }

  function changerMode(nouveauMode: ModeAuth) {
    setMode(nouveauMode);
    setErreur(null);
    setSucces(null);
  }

  function naviguerOnglets(
    evenement: KeyboardEvent<HTMLButtonElement>,
    modeActuel: ModeAuth
  ) {
    const indexActuel = MODES_AUTHENTIFICATION.indexOf(modeActuel);
    let indexSuivant: number | null = null;

    if (evenement.key === "ArrowRight") {
      indexSuivant = (indexActuel + 1) % MODES_AUTHENTIFICATION.length;
    } else if (evenement.key === "ArrowLeft") {
      indexSuivant =
        (indexActuel - 1 + MODES_AUTHENTIFICATION.length) %
        MODES_AUTHENTIFICATION.length;
    } else if (evenement.key === "Home") {
      indexSuivant = 0;
    } else if (evenement.key === "End") {
      indexSuivant = MODES_AUTHENTIFICATION.length - 1;
    }

    if (indexSuivant === null) return;

    evenement.preventDefault();
    const modeSuivant = MODES_AUTHENTIFICATION[indexSuivant];
    changerMode(modeSuivant);
    document.getElementById(`auth-onglet-${modeSuivant}`)?.focus();
  }

  return (
    <div className="auth-page">
      <div className="auth-carte">
        {/* ------------------------------------------------------------
            En-tête avec logo
            ------------------------------------------------------------ */}
        <header className="auth-entete">
          <Hotel size={28} color="var(--accent)" aria-hidden="true" />
          <h1>Administration Hôtelière</h1>
        </header>

        {/* ------------------------------------------------------------
            Onglets de mode
            ------------------------------------------------------------ */}
        <div
          className="auth-onglets"
          role="tablist"
          aria-label="Options d'authentification"
        >
          <button
            id="auth-onglet-connexion"
            type="button"
            role="tab"
            aria-controls="auth-panneau-connexion"
            aria-selected={mode === "connexion"}
            tabIndex={mode === "connexion" ? 0 : -1}
            className={`auth-onglet ${mode === "connexion" ? "actif" : ""}`}
            onClick={() => changerMode("connexion")}
            onKeyDown={(e) => naviguerOnglets(e, "connexion")}
          >
            Connexion
          </button>
          <button
            id="auth-onglet-recuperation"
            type="button"
            role="tab"
            aria-controls="auth-panneau-recuperation"
            aria-selected={mode === "recuperation"}
            tabIndex={mode === "recuperation" ? 0 : -1}
            className={`auth-onglet ${mode === "recuperation" ? "actif" : ""}`}
            onClick={() => changerMode("recuperation")}
            onKeyDown={(e) => naviguerOnglets(e, "recuperation")}
          >
            Mot de passe oublié
          </button>
          <button
            id="auth-onglet-reinit"
            type="button"
            role="tab"
            aria-controls="auth-panneau-reinit"
            aria-selected={mode === "reinit"}
            tabIndex={mode === "reinit" ? 0 : -1}
            className={`auth-onglet ${mode === "reinit" ? "actif" : ""}`}
            onClick={() => changerMode("reinit")}
            onKeyDown={(e) => naviguerOnglets(e, "reinit")}
          >
            J'ai un jeton
          </button>
        </div>

        <BanniereErreur message={erreur} />
        <BanniereSucces message={succes} />

        {/* ------------------------------------------------------------
            Mode : Connexion
            ------------------------------------------------------------ */}
        <div
          id="auth-panneau-connexion"
          role="tabpanel"
          aria-labelledby="auth-onglet-connexion"
          className="auth-panneau"
          hidden={mode !== "connexion"}
        >
          {mode === "connexion" && (
          <form onSubmit={soumettreConnexion} className="auth-form">
            <div className="champ-groupe">
              <label htmlFor="login-email">
                Adresse courriel <span className="obligatoire" aria-hidden="true">*</span>
              </label>
              <div className="champ-avec-icone">
                <Mail size={16} className="champ-icone" aria-hidden="true" />
                <input
                  id="login-email"
                  type="email"
                  className="champ-controle"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  autoFocus
                  placeholder="vous@exemple.com"
                />
              </div>
            </div>

            <div className="champ-groupe">
              <label htmlFor="login-mdp">
                Mot de passe <span className="obligatoire" aria-hidden="true">*</span>
              </label>
              <div className="champ-avec-icone">
                <Lock size={16} className="champ-icone" aria-hidden="true" />
                <input
                  id="login-mdp"
                  type="password"
                  className="champ-controle"
                  value={motDePasse}
                  onChange={(e) => setMotDePasse(e.target.value)}
                  required
                  autoComplete="current-password"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <div className="champ-groupe">
              <label htmlFor="login-mfa">
                Code MFA <span className="champ-aide-inline">(si activé)</span>
              </label>
              <div className="champ-avec-icone">
                <KeyRound
                  size={16}
                  className="champ-icone"
                  aria-hidden="true"
                />
                <input
                  id="login-mfa"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  className="champ-controle"
                  placeholder="6 chiffres"
                  value={codeMfa}
                  onChange={(e) =>
                    setCodeMfa(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  autoComplete="one-time-code"
                />
              </div>
            </div>

            <button
              type="submit"
              className="bouton bouton-primaire bouton-submit bouton-icone auth-bouton-icone"
              aria-label="Se connecter"
              data-tooltip="Connexion"
              data-icone-appliquee="true"
              disabled={chargement}
            >
              <LogIn size={17} aria-hidden="true" />
              <span className="sr-only">
                {chargement ? "Connexion en cours" : "Se connecter"}
              </span>
            </button>
          </form>
          )}
        </div>

        {/* ------------------------------------------------------------
            Mode : Récupération
            ------------------------------------------------------------ */}
        <div
          id="auth-panneau-recuperation"
          role="tabpanel"
          aria-labelledby="auth-onglet-recuperation"
          className="auth-panneau"
          hidden={mode !== "recuperation"}
        >
          {mode === "recuperation" && (
          <form onSubmit={soumettreRecuperation} className="auth-form">
            <p className="auth-description">
              Saisissez votre adresse courriel. Un lien de réinitialisation vous
              sera envoyé.
            </p>

            <div className="champ-groupe">
              <label htmlFor="recup-email">
                Adresse courriel <span className="obligatoire" aria-hidden="true">*</span>
              </label>
              <div className="champ-avec-icone">
                <Mail size={16} className="champ-icone" aria-hidden="true" />
                <input
                  id="recup-email"
                  type="email"
                  className="champ-controle"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  autoFocus
                  placeholder="vous@exemple.com"
                />
              </div>
            </div>

            <button
              type="submit"
              className="bouton bouton-primaire bouton-submit bouton-icone auth-bouton-icone"
              aria-label="Envoyer la demande de réinitialisation"
              data-tooltip="Envoyer"
              data-icone-appliquee="true"
              disabled={chargement}
            >
              <Send size={17} aria-hidden="true" />
              <span className="sr-only">
                {chargement ? "Envoi en cours" : "Envoyer la demande"}
              </span>
            </button>

            <button
              type="button"
              className="bouton bouton-contour bouton-submit bouton-submit-secondaire bouton-icone auth-bouton-icone"
              aria-label="Retour à la connexion"
              data-tooltip="Retour"
              data-icone-appliquee="true"
              onClick={() => changerMode("connexion")}
            >
              <ArrowLeft size={17} aria-hidden="true" />
              <span className="sr-only">Retour à la connexion</span>
            </button>
          </form>
          )}
        </div>

        {/* ------------------------------------------------------------
            Mode : Réinitialisation
            ------------------------------------------------------------ */}
        <div
          id="auth-panneau-reinit"
          role="tabpanel"
          aria-labelledby="auth-onglet-reinit"
          className="auth-panneau"
          hidden={mode !== "reinit"}
        >
          {mode === "reinit" && (
          <form onSubmit={soumettreReinit} className="auth-form">
            <p className="auth-description">
              Si vous avez reçu un jeton de réinitialisation, saisissez-le
              ci-dessous avec votre nouveau mot de passe.
            </p>

            <div className="champ-groupe">
              <label htmlFor="reinit-jeton">
                Jeton de récupération <span className="obligatoire" aria-hidden="true">*</span>
              </label>
              <div className="champ-avec-icone">
                <KeyRound
                  size={16}
                  className="champ-icone"
                  aria-hidden="true"
                />
                <input
                  id="reinit-jeton"
                  className="champ-controle"
                  value={jeton}
                  onChange={(e) => setJeton(e.target.value)}
                  required
                  autoComplete="off"
                  placeholder="Collez le jeton reçu"
                />
              </div>
            </div>

            <div className="champ-groupe">
              <label htmlFor="reinit-mdp">
                Nouveau mot de passe{" "}
                <span className="champ-aide-inline">(10 caractères min.)</span>
                <span className="obligatoire" aria-hidden="true">*</span>
              </label>
              <div className="champ-avec-icone">
                <Lock size={16} className="champ-icone" aria-hidden="true" />
                <input
                  id="reinit-mdp"
                  type="password"
                  minLength={10}
                  className="champ-controle"
                  value={nouveauMdp}
                  onChange={(e) => setNouveauMdp(e.target.value)}
                  required
                  autoComplete="new-password"
                  placeholder="••••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              className="bouton bouton-primaire bouton-submit bouton-icone auth-bouton-icone"
              aria-label="Réinitialiser le mot de passe"
              data-tooltip="Réinitialiser"
              data-icone-appliquee="true"
              disabled={chargement}
            >
              <Check size={17} aria-hidden="true" />
              <span className="sr-only">
                {chargement
                  ? "Réinitialisation en cours"
                  : "Réinitialiser le mot de passe"}
              </span>
            </button>

            <button
              type="button"
              className="bouton bouton-contour bouton-submit bouton-submit-secondaire bouton-icone auth-bouton-icone"
              aria-label="Retour à la connexion"
              data-tooltip="Retour"
              data-icone-appliquee="true"
              onClick={() => changerMode("connexion")}
            >
              <ArrowLeft size={17} aria-hidden="true" />
              <span className="sr-only">Retour à la connexion</span>
            </button>
          </form>
          )}
        </div>

        <p className="auth-pied">
          © Système de gestion hôtelière — Administration
        </p>
      </div>
    </div>
  );
}