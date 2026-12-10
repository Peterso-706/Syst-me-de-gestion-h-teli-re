import { ReactNode } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { libelleStatut } from "../utils/libelles";

/* ----------------------------------------------------------------------------
   Bannière d'erreur
   ---------------------------------------------------------------------------- */
export function BanniereErreur({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="alerte alerte-erreur alerte-avec-icone" role="alert">
      <AlertCircle size={17} aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

/* ----------------------------------------------------------------------------
   Bannière de succès
   ---------------------------------------------------------------------------- */
export function BanniereSucces({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="alerte alerte-succes alerte-avec-icone" role="status">
      <CheckCircle2 size={17} aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

/* ----------------------------------------------------------------------------
   État de chargement
   ---------------------------------------------------------------------------- */
export function EtatChargement({
  message = "Chargement des données…",
}: {
  message?: string;
}) {
  return (
    <div className="carte etat-chargement">
      <Loader2 size={18} className="icone-tournante" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

/* ----------------------------------------------------------------------------
   État vide
   ---------------------------------------------------------------------------- */
export function EtatVide({
  message,
  action,
}: {
  message: string;
  action?: ReactNode;
}) {
  return (
    <div className="etat-vide">
      <p className="etat-vide-message">{message}</p>
      {action && <div className="etat-vide-action">{action}</div>}
    </div>
  );
}

/* ----------------------------------------------------------------------------
   Badge de statut avec variantes de couleur
   ---------------------------------------------------------------------------- */
const STATUTS_SUCCES = new Set([
  "ACTIF",
  "CONFIRMEE",
  "CONFIRME",
  "PAYEE",
  "OUVERTE",
  "VALIDEE",
  "TERMINEE",
  "TERMINE",
  "LIBRE",
  "PROPRE",
  "PUBLIE",
  "SUCCES",
  "PRESENT",
]);

const STATUTS_DANGER = new Set([
  "INACTIF",
  "SUSPENDU",
  "ANNULEE",
  "ANNULE",
  "ECHOUE",
  "ECHEC",
  "HORS_SERVICE",
  "NO_SHOW",
  "REFUSE",
  "BLOQUE",
]);

export function BadgeStatut({ statut }: { statut: string }) {
  const s = statut.toUpperCase();
  const classe = STATUTS_SUCCES.has(s)
    ? "badge-succes"
    : STATUTS_DANGER.has(s)
      ? "badge-danger"
      : "badge-attention";
  return <span className={`badge ${classe}`}>{libelleStatut(statut)}</span>;
}