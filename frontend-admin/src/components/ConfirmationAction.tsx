import { ReactNode } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, Check, Loader2, X } from "lucide-react";

interface ConfirmationActionProps {
  titre: string;
  description: string;
  details?: ReactNode;
  libelleConfirmer: string;
  retourVers: string;
  libelleAnnuler?: string;
  enCours?: boolean;
  danger?: boolean;
  onConfirmer: () => void | Promise<void>;
}

export function ConfirmationAction({
  titre,
  description,
  details,
  libelleConfirmer,
  retourVers,
  libelleAnnuler = "Annuler et revenir",
  enCours = false,
  danger = true,
  onConfirmer,
}: ConfirmationActionProps) {
  const texteConfirmer = enCours ? "Traitement en cours…" : libelleConfirmer;

  return (
    <div className="carte carte-confirmation">
      {/* En-tête avec icône d'alerte */}
      <div className="confirmation-entete">
        <span
          className={`confirmation-icone ${
            danger ? "confirmation-icone-danger" : "confirmation-icone-attention"
          }`}
          aria-hidden="true"
        >
          <AlertTriangle size={22} />
        </span>
        <div>
          <h2 className="confirmation-titre">{titre}</h2>
          <p className="confirmation-description">{description}</p>
        </div>
      </div>

      {/* Détails optionnels */}
      {details && <div className="confirmation-details">{details}</div>}

      {/* Actions : icônes seules sur mobile, icônes + texte sur desktop */}
      <div className="page-form-actions">
        <button
          type="button"
          className={`bouton bouton-icone ${danger ? "bouton-danger" : "bouton-primaire"}`}
          disabled={enCours}
          onClick={onConfirmer}
          aria-label={texteConfirmer}
          data-tooltip={texteConfirmer}
          data-icone-appliquee="true"
        >
          {enCours ? (
            <Loader2 className="icone-tournante" size={18} aria-hidden="true" />
          ) : (
            <Check size={18} aria-hidden="true" />
          )}
          <span className="sr-only">{texteConfirmer}</span>
        </button>

        <Link
          to={retourVers}
          className="bouton bouton-contour bouton-icone"
          aria-label={libelleAnnuler}
          data-tooltip={libelleAnnuler}
          data-icone-appliquee="true"
        >
          <X size={18} aria-hidden="true" />
          <span className="sr-only">{libelleAnnuler}</span>
        </Link>
      </div>
    </div>
  );
}