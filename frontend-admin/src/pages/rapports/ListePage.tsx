import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, Download, FileBarChart2, Info } from "lucide-react";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import { EtatVide } from "../../components/Etats";

function formaterDate(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function ListePage() {
  const { etablissementActif, aPermission } = utiliserAuth();
  const peutExporter = aPermission("rapport.exporter");

  const [dateDebut, setDateDebut] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d.toISOString().slice(0, 10);
  });
  const [dateFin, setDateFin] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );

  const datesValides =
    Boolean(dateDebut) && Boolean(dateFin) && dateDebut <= dateFin;

  const urlExport = datesValides
    ? `/rapports/exporter?date_debut=${encodeURIComponent(
        dateDebut
      )}&date_fin=${encodeURIComponent(dateFin)}`
    : "#";

  return (
    <div>
      <PageHeader
        titre="Rapports de l'hôtel"
        icone={<FileBarChart2 />}
        description={
          etablissementActif
            ? `${etablissementActif.nom} (${etablissementActif.code})`
            : undefined
        }
        action={
          etablissementActif &&
          peutExporter &&
          datesValides && (
            <Link to={urlExport} className="bouton bouton-primaire">
              <Download size={16} aria-hidden="true" />
              Exporter en CSV
            </Link>
          )
        }
      />

      {!etablissementActif ? (
        <EtatVide message="Aucun établissement sélectionné." />
      ) : (
        <div className="espace-vertical">
          {/* Période */}
          <section className="carte">
            <div className="section-entete">
              <h2 className="section-titre">
                <CalendarDays
                  size={18}
                  aria-hidden="true"
                  className="section-titre-icone"
                />
                Période du rapport
              </h2>
            </div>

            <div className="grille-2">
              <div className="champ-groupe">
                <label htmlFor="rap-deb">
                  Date de début <span className="obligatoire">*</span>
                </label>
                <input
                  id="rap-deb"
                  type="date"
                  className="champ-controle"
                  value={dateDebut}
                  onChange={(e) => setDateDebut(e.target.value)}
                  max={dateFin || undefined}
                  required
                />
              </div>
              <div className="champ-groupe">
                <label htmlFor="rap-fin">
                  Date de fin <span className="obligatoire">*</span>
                </label>
                <input
                  id="rap-fin"
                  type="date"
                  className="champ-controle"
                  value={dateFin}
                  onChange={(e) => setDateFin(e.target.value)}
                  min={dateDebut || undefined}
                  required
                />
              </div>
            </div>

            {!datesValides ? (
              <div className="alerte alerte-erreur alerte-avec-icone" role="alert">
                <Info size={16} aria-hidden="true" />
                <span>
                  La date de fin doit être supérieure ou égale à la date de début.
                </span>
              </div>
            ) : (
              <div className="alerte alerte-info alerte-avec-icone" role="status">
                <Info size={16} aria-hidden="true" />
                <span>
                  Période sélectionnée :{" "}
                  <strong>{formaterDate(dateDebut)}</strong> au{" "}
                  <strong>{formaterDate(dateFin)}</strong>
                </span>
              </div>
            )}

            {peutExporter && datesValides && (
              <div className="page-form-actions">
                <Link to={urlExport} className="bouton bouton-primaire">
                  <Download size={16} aria-hidden="true" />
                  Exporter cette période en CSV
                </Link>
              </div>
            )}

            {!peutExporter && (
              <p className="texte-muet">
                Vous ne disposez pas de la permission d'export CSV. Contactez
                votre administrateur.
              </p>
            )}
          </section>

          {/* Infos format */}
          <section className="carte carte-accent">
            <div className="section-entete">
              <h2 className="section-titre">Rapports disponibles</h2>
            </div>
            <div className="detail-grille">
              <div className="detail-champ">
                <span className="detail-champ-label">Format</span>
                <span className="detail-champ-valeur">
                  Fichier CSV (compatible Excel / LibreOffice)
                </span>
              </div>
              <div className="detail-champ">
                <span className="detail-champ-label">Contenu</span>
                <span className="detail-champ-valeur">
                  Activité de l'hôtel sur la période (occupation, réservations,
                  finances)
                </span>
              </div>
              <div className="detail-champ">
                <span className="detail-champ-label">Encodage</span>
                <span className="detail-champ-valeur">UTF-8</span>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}