import { useState } from "react";
import { Link } from "react-router-dom";
import { Building2, Check, Copy, Pencil } from "lucide-react";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import { BadgeStatut, EtatVide } from "../../components/Etats";

export function DetailPage() {
  const { etablissementActif, aPermission } = utiliserAuth();
  const peutGerer = aPermission(
    "etablissement.gerer",
    "etablissement.parametres"
  );

  const [codeCopie, setCodeCopie] = useState(false);

  async function copierCode() {
    if (!etablissementActif) return;
    try {
      await navigator.clipboard.writeText(etablissementActif.code);
      setCodeCopie(true);
      setTimeout(() => setCodeCopie(false), 2000);
    } catch {
      /* ignorer — fallback sélection manuelle */
    }
  }

  if (!etablissementActif) {
    return (
      <div>
        <PageHeader
          titre="Détails de l'hôtel"
          icone={<Building2 />}
          retourVers="/hotel"
        />
        <EtatVide message="Aucun établissement actif." />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        titre={etablissementActif.nom}
        description={`Code : ${etablissementActif.code}`}
        icone={<Building2 />}
        retourVers="/hotel"
        retourLibelle="Retour à l'hôtel"
        filAriane={[
          { label: "Hôtel", to: "/hotel" },
          { label: "Détails" },
        ]}
        action={
          peutGerer && (
            <Link to="/hotel/modifier" className="bouton bouton-primaire">
              <Pencil size={16} aria-hidden="true" />
              Modifier
            </Link>
          )
        }
      />

      <section className="carte">
        <div className="section-entete">
          <h2 className="section-titre">Informations générales</h2>
          <BadgeStatut statut={etablissementActif.statut} />
        </div>

        <div className="detail-grille">
          <div className="detail-champ">
            <span className="detail-champ-label">Nom</span>
            <span className="detail-champ-valeur">
              {etablissementActif.nom}
            </span>
          </div>
          <div className="detail-champ">
            <span className="detail-champ-label">Code</span>
            <span className="detail-champ-valeur detail-champ-code">
              <code>{etablissementActif.code}</code>
              <button
                type="button"
                className="bouton bouton-contour bouton-icone"
                onClick={copierCode}
                aria-label={codeCopie ? "Code copié" : "Copier le code"}
                data-tooltip={codeCopie ? "Copié !" : "Copier"}
                data-icone-appliquee="true"
              >
                {codeCopie ? (
                  <Check size={14} aria-hidden="true" />
                ) : (
                  <Copy size={14} aria-hidden="true" />
                )}
                <span className="sr-only">
                  {codeCopie ? "Copié" : "Copier"}
                </span>
              </button>
            </span>
          </div>
          <div className="detail-champ">
            <span className="detail-champ-label">Adresse</span>
            <span className="detail-champ-valeur">
              {etablissementActif.adresse}
            </span>
          </div>
          <div className="detail-champ">
            <span className="detail-champ-label">Ville</span>
            <span className="detail-champ-valeur">
              {etablissementActif.ville || "—"}
            </span>
          </div>
          <div className="detail-champ">
            <span className="detail-champ-label">Pays</span>
            <span className="detail-champ-valeur">
              {etablissementActif.pays}
            </span>
          </div>
          <div className="detail-champ">
            <span className="detail-champ-label">Téléphone</span>
            <span className="detail-champ-valeur">
              {etablissementActif.telephone || "—"}
            </span>
          </div>
          <div className="detail-champ">
            <span className="detail-champ-label">Courriel</span>
            <span className="detail-champ-valeur">
              {etablissementActif.email || "—"}
            </span>
          </div>
          <div className="detail-champ">
            <span className="detail-champ-label">Fuseau horaire</span>
            <span className="detail-champ-valeur">
              {etablissementActif.fuseau_horaire}
            </span>
          </div>
          <div className="detail-champ">
            <span className="detail-champ-label">Portail public</span>
            <span className="detail-champ-valeur">
              <BadgeStatut
                statut={etablissementActif.publie ? "PUBLIE" : "INACTIF"}
              />
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}