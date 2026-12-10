import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Clock3 } from "lucide-react";
import { apiRequete, formaterHTG } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import { ConfirmationAction } from "../../components/ConfirmationAction";
import {
  BadgeStatut,
  BanniereErreur,
  EtatChargement,
} from "../../components/Etats";
import {
  Chambre,
  formaterDate,
  Sejour,
  trouverNumeroChambre,
} from "./_types";

interface ResultatDepart {
  solde_restant_htg: string;
}

export function SupprimerPage() {
  const { id } = useParams<{ id: string }>();
  const { etablissementActif, aPermission } = utiliserAuth();

  const peutGerer = aPermission("reception.gerer");
  const peutChambreLire = aPermission("chambre.lire");

  const [sejour, setSejour] = useState<Sejour | null>(null);
  const [chambres, setChambres] = useState<Chambre[]>([]);
  const [chargement, setChargement] = useState(true);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [resultat, setResultat] = useState<ResultatDepart | null>(null);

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
        setChambres(chs);
      })
      .catch((e) => setErreur((e as Error).message))
      .finally(() => setChargement(false));
  }, [etablissementActif, id, peutChambreLire]);

  async function confirmer() {
    if (!etablissementActif || !id || !peutGerer) return;
    setEnCours(true);
    setErreur(null);
    try {
      const res = await apiRequete<ResultatDepart>(
        `/admin/etablissements/${etablissementActif.id}/reception/sejours/${id}/depart`,
        {
          method: "POST",
          body: JSON.stringify({ autoriser_solde_ouvert: false }),
        }
      );
      setResultat(res);
      /* Redirige après un léger délai pour montrer le solde */
      setTimeout(() => {
        window.location.href = "/reception";
      }, 1800);
    } catch (e) {
      setErreur((e as Error).message);
      setEnCours(false);
    }
  }

  if (!etablissementActif) {
    return <div className="carte">Aucun établissement sélectionné.</div>;
  }

  if (!peutGerer) {
    return (
      <div>
        <PageHeader titre="Enregistrer le départ" icone={<Clock3 />} />
        <div className="alerte alerte-erreur">
          Vous ne disposez pas des droits nécessaires pour enregistrer un
          départ.
        </div>
      </div>
    );
  }

  if (chargement) {
    return (
      <div>
        <PageHeader titre="Enregistrer le départ" icone={<Clock3 />} />
        <EtatChargement message="Chargement du séjour…" />
      </div>
    );
  }

  if (!sejour) {
    return (
      <div>
        <PageHeader titre="Enregistrer le départ" icone={<Clock3 />} />
        <BanniereErreur message={erreur || "Séjour introuvable."} />
      </div>
    );
  }

  /* Départ déjà effectué : message succès */
  if (resultat) {
    return (
      <div>
        <PageHeader
          titre="Départ enregistré"
          icone={<Clock3 />}
          retourVers="/reception"
          retourLibelle="Réception"
        />
        <section className="carte carte-accent">
          <div className="alerte alerte-succes" role="status">
            <strong>Départ enregistré avec succès.</strong>
          </div>
          <div className="detail-grille">
            <div className="detail-champ">
              <span className="detail-champ-label">Séjour</span>
              <span className="detail-champ-valeur">
                #{sejour.id.slice(0, 8)}
              </span>
            </div>
            <div className="detail-champ">
              <span className="detail-champ-label">Solde restant</span>
              <span className="detail-champ-valeur">
                <strong>{formaterHTG(resultat.solde_restant_htg)}</strong>
              </span>
            </div>
          </div>
          <p className="texte-muet" style={{ marginTop: "1rem" }}>
            Redirection vers la réception…
          </p>
        </section>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        titre="Enregistrer le départ"
        description={`Séjour #${sejour.id.slice(0, 8)}`}
        icone={<Clock3 />}
        retourVers={`/reception/${sejour.id}`}
        retourLibelle="Retour au séjour"
        filAriane={[
          { label: "Réception", to: "/reception" },
          {
            label: `Séjour #${sejour.id.slice(0, 8)}`,
            to: `/reception/${sejour.id}`,
          },
          { label: "Départ" },
        ]}
      />

      <BanniereErreur message={erreur} />

      <ConfirmationAction
        titre="Confirmer le départ du client"
        description="Le séjour sera clôturé et la chambre libérée. Le solde ouvert n'est pas autorisé."
        libelleConfirmer="Confirmer le départ"
        retourVers={`/reception/${sejour.id}`}
        libelleAnnuler="Retour sans départ"
        enCours={enCours}
        danger={false}
        onConfirmer={confirmer}
        details={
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
              <span className="detail-champ-label">Arrivée réelle</span>
              <span className="detail-champ-valeur">
                {formaterDate(sejour.date_arrivee_reelle)}
              </span>
            </div>
            <div className="detail-champ">
              <span className="detail-champ-label">Départ prévu</span>
              <span className="detail-champ-valeur">
                {formaterDate(sejour.date_depart_prevue)}
              </span>
            </div>
            {peutChambreLire && chambres.length > 0 && (
              <div className="detail-champ">
                <span className="detail-champ-label">Chambre</span>
                <span className="detail-champ-valeur">
                  Chambre{" "}
                  {trouverNumeroChambre(chambres, sejour.id_chambre_actuelle)}
                </span>
              </div>
            )}
          </div>
        }
      />
    </div>
  );
}