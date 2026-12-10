import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { BedDouble, Check, X } from "lucide-react";
import { apiRequete } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import {
  BadgeStatut,
  BanniereErreur,
  EtatChargement,
} from "../../components/Etats";
import { libelleStatut } from "../../utils/libelles";
import {
  Chambre,
  formaterDate,
  Sejour,
  trouverNumeroChambre,
} from "./_types";

export function ModifierPage() {
  const { id } = useParams<{ id: string }>();
  const { etablissementActif, aPermission } = utiliserAuth();
  const navigate = useNavigate();

  const peutGerer = aPermission("reception.gerer");
  const peutChambreLire = aPermission("chambre.lire");

  const [sejour, setSejour] = useState<Sejour | null>(null);
  const [chambres, setChambres] = useState<Chambre[]>([]);
  const [idChambre, setIdChambre] = useState("");
  const [motif, setMotif] = useState("");
  const [chargement, setChargement] = useState(true);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!etablissementActif || !id) return;
    setChargement(true);
    setErreur(null);
    const base = `/admin/etablissements/${etablissementActif.id}`;
    Promise.all([
      apiRequete<Sejour[]>(`${base}/reception/sejours`),
      peutChambreLire
        ? apiRequete<Chambre[]>(`${base}/hebergement/chambres`)
        : Promise.resolve([]),
    ])
      .then(([sejours, chs]) => {
        const trouve = sejours.find((s) => s.id === id);
        if (!trouve) throw new Error("Séjour introuvable.");
        setSejour(trouve);
        const disponibles = chs.filter(
          (c) => c.id !== trouve.id_chambre_actuelle
        );
        setChambres(disponibles);
        if (disponibles[0]) setIdChambre(disponibles[0].id);
      })
      .catch((e) => setErreur((e as Error).message))
      .finally(() => setChargement(false));
  }, [etablissementActif, id, peutChambreLire]);

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (!etablissementActif || !id || !peutGerer) return;
    setEnCours(true);
    setErreur(null);
    try {
      await apiRequete(
        `/admin/etablissements/${etablissementActif.id}/reception/sejours/${id}/changement-chambre`,
        {
          method: "POST",
          body: JSON.stringify({
            id_nouvelle_chambre: idChambre,
            motif,
          }),
        }
      );
      navigate(`/reception/${id}`, {
        replace: true,
        state: { message: "Chambre changée avec succès." },
      });
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setEnCours(false);
    }
  }

  if (!etablissementActif) {
    return <div className="carte">Aucun établissement sélectionné.</div>;
  }

  if (!peutGerer) {
    return (
      <div>
        <PageHeader titre="Changer la chambre" icone={<BedDouble />} />
        <div className="alerte alerte-erreur">
          Vous ne disposez pas des droits nécessaires pour changer de chambre.
        </div>
      </div>
    );
  }

  if (chargement) {
    return (
      <div>
        <PageHeader titre="Changer la chambre" icone={<BedDouble />} />
        <EtatChargement message="Chargement du séjour…" />
      </div>
    );
  }

  if (!sejour) {
    return (
      <div>
        <PageHeader titre="Changer la chambre" icone={<BedDouble />} />
        <BanniereErreur message={erreur || "Séjour introuvable."} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        titre="Changer la chambre"
        description={`Séjour #${sejour.id.slice(0, 8)}`}
        icone={<BedDouble />}
        retourVers={`/reception/${sejour.id}`}
        retourLibelle="Retour au séjour"
        filAriane={[
          { label: "Réception", to: "/reception" },
          {
            label: `Séjour #${sejour.id.slice(0, 8)}`,
            to: `/reception/${sejour.id}`,
          },
          { label: "Changer de chambre" },
        ]}
      />

      <BanniereErreur message={erreur} />

      <form className="carte form-carte" onSubmit={soumettre}>
        <div className="detail-grille">
          <div className="detail-champ">
            <span className="detail-champ-label">Séjour</span>
            <span className="detail-champ-valeur">
              <strong>#{sejour.id.slice(0, 8)}</strong>
            </span>
          </div>
          <div className="detail-champ">
            <span className="detail-champ-label">Statut</span>
            <span className="detail-champ-valeur">
              <BadgeStatut statut={sejour.statut} />
            </span>
          </div>
          <div className="detail-champ">
            <span className="detail-champ-label">Chambre actuelle</span>
            <span className="detail-champ-valeur">
              Chambre{" "}
              {peutChambreLire
                ? trouverNumeroChambre(chambres, sejour.id_chambre_actuelle) ||
                  sejour.id_chambre_actuelle.slice(0, 8)
                : sejour.id_chambre_actuelle.slice(0, 8)}
            </span>
          </div>
          <div className="detail-champ">
            <span className="detail-champ-label">Départ prévu</span>
            <span className="detail-champ-valeur">
              {formaterDate(sejour.date_depart_prevue)}
            </span>
          </div>
        </div>

        <hr className="separateur" />

        {chambres.length === 0 ? (
          <div className="alerte alerte-erreur">
            Aucune autre chambre n'est disponible pour ce changement.
          </div>
        ) : (
          <>
            <div className="champ-groupe">
              <label htmlFor="nouvelle-chambre">
                Nouvelle chambre <span className="obligatoire">*</span>
              </label>
              <select
                id="nouvelle-chambre"
                className="champ-controle"
                value={idChambre}
                onChange={(e) => setIdChambre(e.target.value)}
                required
              >
                <option value="">Choisir une chambre</option>
                {chambres.map((c) => (
                  <option key={c.id} value={c.id}>
                    Chambre {c.numero} · {libelleStatut(c.etat_operationnel)}
                  </option>
                ))}
              </select>
            </div>

            <div className="champ-groupe">
              <label htmlFor="motif-chambre">
                Motif du changement <span className="obligatoire">*</span>
              </label>
              <textarea
                id="motif-chambre"
                className="champ-controle"
                value={motif}
                onChange={(e) => setMotif(e.target.value)}
                required
                rows={3}
                placeholder="Expliquez la raison du changement de chambre…"
              />
            </div>
          </>
        )}

        <footer className="page-form-actions">
          <Link
            to={`/reception/${sejour.id}`}
            className="bouton bouton-contour"
          >
            <X size={16} aria-hidden="true" />
            Annuler
          </Link>
          <button
            type="submit"
            className="bouton bouton-primaire"
            disabled={enCours || chambres.length === 0}
          >
            <Check size={16} aria-hidden="true" />
            {enCours ? "Enregistrement…" : "Enregistrer le changement"}
          </button>
        </footer>
      </form>
    </div>
  );
}