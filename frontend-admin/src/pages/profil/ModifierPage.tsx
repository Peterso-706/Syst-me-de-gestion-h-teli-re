import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, Copy, KeyRound, ShieldCheck, X } from "lucide-react";
import { apiRequete } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import {
  BanniereErreur,
  BanniereSucces,
  EtatVide,
} from "../../components/Etats";

export function ModifierPage() {
  const { profil, rafraichirContexte } = utiliserAuth();
  const navigate = useNavigate();

  const [secret, setSecret] = useState<string | null>(null);
  const [uri, setUri] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [copie, setCopie] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [succes, setSucces] = useState<string | null>(null);

  async function preparerMfa() {
    setErreur(null);
    setEnCours(true);
    try {
      const res = await apiRequete<{ secret: string; uri_otpauth: string }>(
        "/auth/mfa/preparer",
        { method: "POST" }
      );
      setSecret(res.secret);
      setUri(res.uri_otpauth);
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setEnCours(false);
    }
  }

  async function copierSecret() {
    if (!secret) return;
    try {
      await navigator.clipboard.writeText(secret);
      setCopie(true);
      setTimeout(() => setCopie(false), 2000);
    } catch {
      setErreur("Impossible de copier. Sélectionnez le code manuellement.");
    }
  }

  async function activerMfa(e: FormEvent) {
    e.preventDefault();
    setErreur(null);
    setEnCours(true);
    try {
      const res = await apiRequete<{ message: string }>("/auth/mfa/activer", {
        method: "POST",
        body: JSON.stringify({ code }),
      });
      setSucces(res.message);
      await rafraichirContexte();
      /* Délai pour laisser voir le message de succès */
      setTimeout(() => navigate("/profil"), 900);
    } catch (err) {
      setErreur((err as Error).message);
      setEnCours(false);
    }
  }

  /* Profil introuvable */
  if (!profil) {
    return (
      <div>
        <PageHeader
          titre="Configurer l'authentification multifacteur"
          icone={<ShieldCheck />}
        />
        <EtatVide message="Profil introuvable. Reconnectez-vous." />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        titre="Configurer l'authentification multifacteur (MFA)"
        description={profil.email}
        icone={<ShieldCheck />}
        retourVers="/profil"
        retourLibelle="Retour au profil"
        filAriane={[
          { label: "Mon profil", to: "/profil" },
          { label: "Configurer la MFA" },
        ]}
      />

      <BanniereErreur message={erreur} />
      <BanniereSucces message={succes} />

      <div className="form-carte">
        {/* --------------------------------------------------------------
            Cas 1 : MFA déjà activée
            -------------------------------------------------------------- */}
        {profil.mfa_active ? (
          <section className="carte carte-accent">
            <div className="section-entete">
              <h2 className="section-titre">MFA déjà activée</h2>
              <ShieldCheck
                size={22}
                aria-hidden="true"
                style={{ color: "var(--success)" }}
              />
            </div>
            <p className="texte-muet" style={{ margin: 0 }}>
              L'authentification multifacteur est déjà activée sur votre compte.
              Votre compte est protégé par un second facteur d'authentification.
            </p>
          </section>
        ) : !secret ? (
          /* ------------------------------------------------------------
             Cas 2 : pas encore généré — explication + bouton
             ------------------------------------------------------------ */
          <section className="carte">
            <h2 className="section-titre">Pourquoi activer la MFA ?</h2>
            <p>
              Renforcez la sécurité de votre compte en associant une application
              d'authentification (<strong>Google Authenticator</strong>,{" "}
              <strong>Authy</strong>, <strong>Microsoft Authenticator</strong>…).
            </p>
            <ol className="mfa-etapes">
              <li>Générez une clé secrète (bouton ci-dessous).</li>
              <li>Ajoutez cette clé dans votre application d'authentification.</li>
              <li>Saisissez le code à 6 chiffres pour valider l'activation.</li>
            </ol>
            <div className="page-form-actions">
              <Link to="/profil" className="bouton bouton-contour">
                <X size={16} aria-hidden="true" />
                Annuler
              </Link>
              <button
                type="button"
                className="bouton bouton-primaire"
                onClick={preparerMfa}
                disabled={enCours}
              >
                <KeyRound size={16} aria-hidden="true" />
                {enCours ? "Génération…" : "Générer la clé MFA"}
              </button>
            </div>
          </section>
        ) : (
          /* ------------------------------------------------------------
             Cas 3 : clé générée — formulaire d'activation
             ------------------------------------------------------------ */
          <form onSubmit={activerMfa} className="carte">
            <h2 className="section-titre">Activer la MFA</h2>

            {/* Clé secrète + bouton copier */}
            <div className="champ-groupe">
              <label>Clé secrète</label>
              <div className="mfa-secret-box">
                <code className="mfa-secret-code">{secret}</code>
                <button
                  type="button"
                  className="bouton bouton-contour bouton-icone"
                  onClick={copierSecret}
                  aria-label={copie ? "Clé copiée" : "Copier la clé"}
                  data-tooltip={copie ? "Copié !" : "Copier"}
                  data-icone-appliquee="true"
                >
                  {copie ? (
                    <Check size={16} aria-hidden="true" />
                  ) : (
                    <Copy size={16} aria-hidden="true" />
                  )}
                  <span className="sr-only">
                    {copie ? "Copié" : "Copier"}
                  </span>
                </button>
              </div>
              <small className="champ-aide">
                Conservez cette clé dans un endroit sûr. Elle sera nécessaire
                pour configurer un nouvel appareil.
              </small>
            </div>

            {/* URI OTPAuth (caché) */}
            {uri && (
              <details className="mfa-uri-details">
                <summary>URI OTPAuth (usage avancé)</summary>
                <p className="mfa-uri-texte">{uri}</p>
              </details>
            )}

            <div className="alerte alerte-info" role="status">
              Ajoutez la clé dans votre application d'authentification, puis
              saisissez le code à 6 chiffres qu'elle génère.
            </div>

            {/* Code à 6 chiffres */}
            <div className="champ-groupe">
              <label htmlFor="mfa-code">
                Code à 6 chiffres <span className="obligatoire">*</span>
              </label>
              <input
                id="mfa-code"
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                className="champ-controle"
                value={code}
                onChange={(e) =>
                  setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                required
                autoFocus
                autoComplete="one-time-code"
                placeholder="000000"
              />
            </div>

            <div className="page-form-actions">
              <Link to="/profil" className="bouton bouton-contour">
                <X size={16} aria-hidden="true" />
                Annuler
              </Link>
              <button
                type="submit"
                className="bouton bouton-primaire"
                disabled={enCours || code.length !== 6}
              >
                <Check size={16} aria-hidden="true" />
                {enCours ? "Activation…" : "Activer la MFA"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}