import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { Lock, LockOpen, Plus, Wallet } from "lucide-react";
import { apiRequete, formaterHTG } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { libelleTypeMouvement } from "../../utils/libelles";
import { PageHeader } from "../../components/PageHeader";
import {
  BadgeStatut,
  BanniereErreur,
  BanniereSucces,
  EtatChargement,
  EtatVide,
} from "../../components/Etats";
import { Caisse, formaterDateHeure, MouvementCaisse } from "./_types";

export function DetailCaissePage() {
  const { id } = useParams<{ id: string }>();
  const { etablissementActif, aPermission } = utiliserAuth();
  const location = useLocation();

  const peutGerer = aPermission("caisse.gerer");
  const peutCloturer = aPermission("caisse.cloturer");

  const [caisse, setCaisse] = useState<Caisse | null>(null);
  const [mouvements, setMouvements] = useState<MouvementCaisse[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);

  const messageNavigation =
    typeof (location.state as { message?: unknown } | null)?.message === "string"
      ? (location.state as { message: string }).message
      : null;

  const charger = useCallback(async () => {
    if (!etablissementActif || !id) return;
    setChargement(true);
    setErreur(null);
    try {
      const [cs, mvts] = await Promise.all([
        apiRequete<Caisse[]>(
          `/admin/etablissements/${etablissementActif.id}/finances/caisses`
        ),
        apiRequete<MouvementCaisse[]>(
          `/admin/etablissements/${etablissementActif.id}/finances/caisses/${id}/mouvements`
        ),
      ]);
      setCaisse(cs.find((c) => c.id === id) || null);
      setMouvements(mvts);
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setChargement(false);
    }
  }, [etablissementActif, id]);

  useEffect(() => {
    charger();
  }, [charger]);

  return (
    <div>
      <PageHeader
        titre={caisse ? caisse.nom : "Détails de la caisse"}
        description={
          caisse
            ? `Code : ${caisse.code} · ${etablissementActif?.nom || ""}`
            : undefined
        }
        icone={<Wallet />}
        retourVers="/finances?onglet=caisses"
        retourLibelle="Liste des caisses"
        filAriane={[
          { label: "Finances", to: "/finances?onglet=caisses" },
          { label: caisse ? caisse.nom : "Caisse" },
        ]}
        action={
          caisse && (
            <>
              {peutGerer && caisse.statut !== "OUVERTE" && (
                <Link
                  to={`/finances/caisses/${caisse.id}/ouvrir`}
                  className="bouton bouton-primaire"
                >
                  <LockOpen size={16} aria-hidden="true" />
                  Ouvrir
                </Link>
              )}
              {peutGerer && caisse.statut === "OUVERTE" && (
                <Link
                  to={`/finances/caisses/${caisse.id}/mouvement`}
                  className="bouton bouton-contour"
                >
                  <Plus size={16} aria-hidden="true" />
                  Nouveau mouvement
                </Link>
              )}
              {peutCloturer && caisse.statut === "OUVERTE" && (
                <Link
                  to={`/finances/caisses/${caisse.id}/cloturer`}
                  className="bouton bouton-danger"
                >
                  <Lock size={16} aria-hidden="true" />
                  Clôturer
                </Link>
              )}
            </>
          )
        }
      />

      <BanniereErreur message={erreur} />
      <BanniereSucces message={messageNavigation} />

      {chargement ? (
        <EtatChargement message="Chargement de la caisse…" />
      ) : !caisse ? (
        <EtatVide message="Caisse introuvable." />
      ) : (
        <div className="espace-vertical">
          <section className="carte">
            <div className="section-entete">
              <h2 className="section-titre">Informations de la caisse</h2>
              <BadgeStatut statut={caisse.statut} />
            </div>

            <div className="detail-grille">
              <div className="detail-champ">
                <span className="detail-champ-label">Code</span>
                <span className="detail-champ-valeur">
                  <code>{caisse.code}</code>
                </span>
              </div>
              <div className="detail-champ">
                <span className="detail-champ-label">Nom</span>
                <span className="detail-champ-valeur">
                  <strong>{caisse.nom}</strong>
                </span>
              </div>
              <div className="detail-champ">
                <span className="detail-champ-label">Solde théorique</span>
                <span className="detail-champ-valeur">
                  <strong>{formaterHTG(caisse.solde_theorique_htg)}</strong>
                </span>
              </div>
              <div className="detail-champ">
                <span className="detail-champ-label">Statut</span>
                <span className="detail-champ-valeur">
                  <BadgeStatut statut={caisse.statut} />
                </span>
              </div>
            </div>
          </section>

          <section className="carte">
            <div className="section-entete">
              <h2 className="section-titre">
                Mouvements de caisse
                {mouvements.length > 0 && ` · ${mouvements.length}`}
              </h2>
            </div>

            {mouvements.length === 0 ? (
              <EtatVide message="Aucun mouvement enregistré." />
            ) : (
              <div className="tableau-conteneur">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Type</th>
                      <th>Sens</th>
                      <th>Montant</th>
                      <th>Motif</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mouvements.map((m) => (
                      <tr key={m.id}>
                        <td>{formaterDateHeure(m.cree_le)}</td>
                        <td>{libelleTypeMouvement(m.type_mouvement)}</td>
                        <td>
                          <BadgeStatut
                            statut={m.sens === "ENTREE" ? "ACTIF" : "SUSPENDU"}
                          />
                        </td>
                        <td>{formaterHTG(m.montant_htg)}</td>
                        <td>{m.motif}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}