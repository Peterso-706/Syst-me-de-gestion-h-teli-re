import { FormEvent, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, Check, Download, X } from "lucide-react";
import { apiRequete } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import {
  BanniereErreur,
  BanniereSucces,
  EtatVide,
} from "../../components/Etats";

/* Formate une date ISO en JJ/MM/AAAA */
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

export function ExporterPage() {
  const { etablissementActif } = utiliserAuth();
  const [searchParams] = useSearchParams();

  const [dateDebut, setDateDebut] = useState(
    () =>
      searchParams.get("date_debut") ||
      `${new Date().toISOString().slice(0, 8)}01`
  );
  const [dateFin, setDateFin] = useState(
    () => searchParams.get("date_fin") || new Date().toISOString().slice(0, 10)
  );
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [succes, setSucces] = useState<string | null>(null);

  const datesValides =
    Boolean(dateDebut) && Boolean(dateFin) && dateDebut <= dateFin;

  async function telechargerCsv(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif) return;
    if (!datesValides) {
      setErreur("La date de fin doit être supérieure ou égale à la date de début.");
      return;
    }
    setEnCours(true);
    setErreur(null);
    setSucces(null);
    try {
      const qs = `?date_debut=${encodeURIComponent(
        dateDebut
      )}&date_fin=${encodeURIComponent(dateFin)}`;
      const csv = await apiRequete<string>(
        `/admin/rapports/etablissements/${etablissementActif.id}/export-csv${qs}`
      );
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `rapport-${etablissementActif.code}-${dateDebut}-${dateFin}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      setSucces("Export CSV téléchargé avec succès.");
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div>
      <PageHeader
        titre="Exporter un rapport CSV"
        description={
          etablissementActif
            ? `${etablissementActif.nom} (${etablissementActif.code})`
            : undefined
        }
        icone={<Download />}
        retourVers="/rapports"
        retourLibelle="Retour aux rapports"
        filAriane={[
          { label: "Rapports", to: "/rapports" },
          { label: "Exporter CSV" },
        ]}
      />

      <BanniereErreur message={erreur} />
      <BanniereSucces message={succes} />

      {!etablissementActif ? (
        <EtatVide message="Aucun établissement sélectionné." />
      ) : (
        <form onSubmit={telechargerCsv} className="carte form-carte">
          <div className="grille-2">
            <div className="champ-groupe">
              <label htmlFor="exp-deb">
                Date de début <span className="obligatoire">*</span>
              </label>
              <input
                id="exp-deb"
                type="date"
                className="champ-controle"
                value={dateDebut}
                onChange={(e) => setDateDebut(e.target.value)}
                max={dateFin || undefined}
                required
              />
            </div>
            <div className="champ-groupe">
              <label htmlFor="exp-fin">
                Date de fin <span className="obligatoire">*</span>
              </label>
              <input
                id="exp-fin"
                type="date"
                className="champ-controle"
                value={dateFin}
                onChange={(e) => setDateFin(e.target.value)}
                min={dateDebut || undefined}
                required
              />
            </div>
          </div>

          {/* Aperçu de la période */}
          {datesValides ? (
            <div className="alerte alerte-info" role="status">
              Le fichier couvrira la période du{" "}
              <strong>{formaterDate(dateDebut)}</strong> au{" "}
              <strong>{formaterDate(dateFin)}</strong>.
            </div>
          ) : (
            <div className="alerte alerte-erreur" role="alert">
              La date de fin doit être supérieure ou égale à la date de début.
            </div>
          )}

          <div className="page-form-actions">
            <Link to="/rapports" className="bouton bouton-contour">
              <X size={16} aria-hidden="true" />
              Annuler
            </Link>
            <button
              type="submit"
              className="bouton bouton-primaire"
              disabled={enCours || !datesValides}
            >
              {enCours ? (
                <>
                  <Download
                    size={16}
                    aria-hidden="true"
                    className="icone-tournante"
                  />
                  Export en cours…
                </>
              ) : (
                <>
                  <Check size={16} aria-hidden="true" />
                  Télécharger le fichier CSV
                </>
              )}
            </button>
          </div>

          {/* Lien retour discret */}
          <p className="texte-muet" style={{ marginTop: "1rem" }}>
            <ArrowLeft
              size={14}
              aria-hidden="true"
              style={{ display: "inline", verticalAlign: "middle" }}
            />{" "}
            <Link to="/rapports">Retour à la liste des rapports</Link>
          </p>
        </form>
      )}
    </div>
  );
}