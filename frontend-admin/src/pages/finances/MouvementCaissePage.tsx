import { FormEvent, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeftRight, Check, X } from "lucide-react";
import { apiRequete } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import { BanniereErreur } from "../../components/Etats";

export function MouvementCaissePage() {
  const { id } = useParams<{ id: string }>();
  const { etablissementActif } = utiliserAuth();
  const navigate = useNavigate();

  const [typeMouvement, setTypeMouvement] = useState("DECAISSEMENT");
  const [sens, setSens] = useState("SORTIE");
  const [montant, setMontant] = useState("100.00");
  const [motif, setMotif] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif || !id) return;
    setEnCours(true);
    setErreur(null);
    try {
      await apiRequete(
        `/admin/etablissements/${etablissementActif.id}/finances/caisses/${id}/mouvements`,
        {
          method: "POST",
          body: JSON.stringify({
            type_mouvement: typeMouvement,
            sens,
            montant_htg: montant,
            motif,
          }),
        }
      );
      navigate(`/finances/caisses/${id}`, {
        state: { message: "Mouvement enregistré avec succès." },
      });
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setEnCours(false);
    }
  }

  const urlRetour = id ? `/finances/caisses/${id}` : "/finances?onglet=caisses";

  return (
    <div>
      <PageHeader
        titre="Enregistrer un mouvement de caisse"
        description={`Caisse · ${etablissementActif?.nom || ""}`}
        icone={<ArrowLeftRight />}
        retourVers={urlRetour}
        retourLibelle="Retour à la caisse"
        filAriane={[
          { label: "Finances", to: "/finances?onglet=caisses" },
          { label: "Caisse", to: urlRetour },
          { label: "Nouveau mouvement" },
        ]}
      />

      <BanniereErreur message={erreur} />

      <form onSubmit={soumettre} className="carte form-carte">
        <div className="grille-2">
          <div className="champ-groupe">
            <label htmlFor="mvt-type">
              Type de mouvement <span className="obligatoire">*</span>
            </label>
            <select
              id="mvt-type"
              className="champ-controle"
              value={typeMouvement}
              onChange={(e) => setTypeMouvement(e.target.value)}
            >
              <option value="ENCAISSEMENT">Encaissement</option>
              <option value="DECAISSEMENT">Décaissement</option>
              <option value="APPROVISIONNEMENT">Approvisionnement</option>
              <option value="VERSEMENT">Versement</option>
            </select>
          </div>

          <div className="champ-groupe">
            <label htmlFor="mvt-sens">
              Sens <span className="obligatoire">*</span>
            </label>
            <select
              id="mvt-sens"
              className="champ-controle"
              value={sens}
              onChange={(e) => setSens(e.target.value)}
            >
              <option value="ENTREE">Entrée</option>
              <option value="SORTIE">Sortie</option>
            </select>
          </div>

          <div className="champ-groupe">
            <label htmlFor="mvt-montant">
              Montant (HTG) <span className="obligatoire">*</span>
            </label>
            <input
              id="mvt-montant"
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
            <label htmlFor="mvt-motif">
              Motif <span className="obligatoire">*</span>
            </label>
            <input
              id="mvt-motif"
              className="champ-controle"
              value={motif}
              onChange={(e) => setMotif(e.target.value)}
              required
              placeholder="Ex. : Achat fournitures, Encaissement client…"
            />
          </div>
        </div>

        <footer className="page-form-actions">
          <Link to={urlRetour} className="bouton bouton-contour">
            <X size={16} aria-hidden="true" />
            Annuler
          </Link>
          <button
            type="submit"
            className="bouton bouton-primaire"
            disabled={enCours}
          >
            <Check size={16} aria-hidden="true" />
            {enCours ? "Enregistrement…" : "Enregistrer le mouvement"}
          </button>
        </footer>
      </form>
    </div>
  );
}