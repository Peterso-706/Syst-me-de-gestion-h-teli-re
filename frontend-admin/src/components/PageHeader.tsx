import { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ChevronRight } from "lucide-react";

export interface ElementFilAriane {
  label: string;
  to?: string;
}

interface PageHeaderProps {
  titre: string;
  description?: string;
  icone?: ReactNode;
  action?: ReactNode;
  retourVers?: string;
  retourLibelle?: string;
  filAriane?: ElementFilAriane[];
}

export function PageHeader({
  titre,
  description,
  icone,
  action,
  retourVers,
  retourLibelle = "Retour",
  filAriane,
}: PageHeaderProps) {
  return (
    <div className="page-header-wrapper">
      {/* Fil d'Ariane */}
      {filAriane && filAriane.length > 0 && (
        <nav className="fil-ariane" aria-label="Fil d'Ariane">
          {filAriane.map((el, idx) => (
            <span key={`${el.label}-${idx}`} className="fil-ariane-item">
              {idx > 0 && <ChevronRight size={14} aria-hidden="true" />}
              {el.to ? <Link to={el.to}>{el.label}</Link> : <span>{el.label}</span>}
            </span>
          ))}
        </nav>
      )}

      <header className="page-entete">
        <div className="page-entete-titre">
          <h1>
            {icone && (
              <span className="page-entete-icone" aria-hidden="true">
                {icone}
              </span>
            )}
            {titre}
          </h1>
          {description && <p className="page-description">{description}</p>}
        </div>

        <div className="page-action">
          {retourVers && (
            <>
              {/* Bouton retour : icône seule sur mobile, icône + texte sur desktop */}
              <Link
                to={retourVers}
                className="bouton bouton-contour bouton-retour"
                aria-label={retourLibelle}
                data-tooltip={retourLibelle}
              >
                <ArrowLeft size={16} aria-hidden="true" />
                <span className="bouton-retour-texte">{retourLibelle}</span>
                <span className="bouton-retour-texte-mobile sr-only">
                  {retourLibelle}
                </span>
              </Link>
            </>
          )}
          {action}
        </div>
      </header>
    </div>
  );
}