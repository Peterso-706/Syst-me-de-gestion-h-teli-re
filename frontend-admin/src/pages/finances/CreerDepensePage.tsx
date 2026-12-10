import { ChangeEvent, FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, Receipt, Upload, X } from "lucide-react";
import { apiRequete } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import { BanniereErreur, BanniereSucces } from "../../components/Etats";

export function CreerDepensePage() {
  const { etablissementActif } = utiliserAuth();
  const navigate = useNavigate();

  const [categorie, setCategorie] = useState("Fournitures");
  const [montant, setMontant] = useState("500.00");
  const [dateDepense, setDateDepense] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [motif, setMotif] = useState("");
  const [pieceId, setPieceId] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [televersementEnCours, setTeleversementEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [succesPiece, setSuccesPiece] = useState<string | null>(null);

  async function televerserPiece(e: ChangeEvent<HTMLInputElement>) {
    if (!etablissementActif || !e.target.files?.[0]) return;
    setErreur(null);
    setTeleversementEnCours(true);
    const fd = new FormData();
    fd.append("fichier", e.target.files[0]);
    try {
      const res = await apiRequete<{ id: string; nom_original: string }>(
        `/admin/etablissements/${etablissementActif.id}/finances/pieces-justificatives`,
        { method: "POST", body: fd }
      );
      setPieceId(res.id);
      setSuccesPiece(`Pièce « ${res.nom_original} » téléversée.`);
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setTeleversementEnCours(false);
    }
  }

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif) return;
    setEnCours(true);
    setErreur(null);
    try {
      await apiRequete(
        `/admin/etablissements/${etablissementActif.id}/finances/depenses`,
        {
          method: "POST",
          body: JSON.stringify({
            categorie,
            montant_htg: montant,
            date_depense: dateDepense,
            motif,
            id_piece_justificative: pieceId || undefined,
          }),
        }
      );
      navigate("/finances?onglet=depenses", {
        state: { message: "Dépense enregistrée avec succès." },
      });
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div>
      <PageHeader
        titre="Enregistrer une dépense"
        description={`Dépenses · ${etablissementActif?.nom || ""}`}
        icone={<Receipt />}
        retourVers="/finances?onglet=depenses"
        retourLibelle="Liste des dépenses"
        filAriane={[
          { label: "Finances", to: "/finances?onglet=depenses" },
          { label: "Nouvelle dépense" },
        ]}
      />

      <BanniereErreur message={erreur} />
      <BanniereSucces message={succesPiece} />

      <form onSubmit={soumettre} className="carte form-carte">
        <div className="grille-2">
          <div className="champ-groupe">
            <label htmlFor="dep-cat">
              Catégorie <span className="obligatoire">*</span>
            </label>
            <input
              id="dep-cat"
              className="champ-controle"
              value={categorie}
              onChange={(e) => setCategorie(e.target.value)}
              required
              placeholder="Ex. : Fournitures, Entretien…"
            />
          </div>

          <div className="champ-groupe">
            <label htmlFor="dep-montant">
              Montant (HTG) <span className="obligatoire">*</span>
            </label>
            <input
              id="dep-montant"
              type="number"
              step="0.01"
              min="0.01"
              className="champ-controle"
              value={montant}
              onChange={(e) => setMontant(e.target.value)}
              required
            />
          </div>

          <div className="champ-groupe">
            <label htmlFor="dep-date">
              Date <span className="obligatoire">*</span>
            </label>
            <input
              id="dep-date"
              type="date"
              className="champ-controle"
              value={dateDepense}
              onChange={(e) => setDateDepense(e.target.value)}
              required
            />
          </div>

          <div className="champ-groupe">
            <label htmlFor="dep-piece">Pièce justificative</label>
            <input
              id="dep-piece"
              type="file"
              className="champ-controle"
              onChange={televerserPiece}
              disabled={televersementEnCours}
            />
            {televersementEnCours && (
              <small className="champ-aide">Téléversement en cours…</small>
            )}
            {pieceId && (
              <small className="champ-aide" style={{ color: "var(--success)" }}>
                <Upload
                  size={12}
                  aria-hidden="true"
                  style={{ display: "inline", verticalAlign: "middle" }}
                />{" "}
                Pièce jointe prête.
              </small>
            )}
          </div>
        </div>

        <div className="champ-groupe">
          <label htmlFor="dep-motif">
            Motif <span className="obligatoire">*</span>
          </label>
          <textarea
            id="dep-motif"
            className="champ-controle"
            rows={3}
            value={motif}
            onChange={(e) => setMotif(e.target.value)}
            required
            placeholder="Décrivez la dépense…"
          />
        </div>

        <footer className="page-form-actions">
          <Link
            to="/finances?onglet=depenses"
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
            {enCours ? "Enregistrement…" : "Enregistrer la dépense"}
          </button>
        </footer>
      </form>
    </div>
  );
}