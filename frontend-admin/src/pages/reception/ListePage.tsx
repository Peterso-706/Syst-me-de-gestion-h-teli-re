import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  BedDouble,
  Check,
  Clock3,
  Eye,
  ReceiptText,
} from "lucide-react";
import { apiRequete, formaterHTG } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import {
  BanniereErreur,
  BanniereSucces,
  EtatChargement,
  EtatVide,
} from "../../components/Etats";
import { Chambre, formaterDate, Reservation, Sejour } from "./_types";

export function ListePage() {
  const { etablissementActif, aPermission } = utiliserAuth();
  const location = useLocation();

  const peutGerer = aPermission("reception.gerer");
  const peutChambreLire = aPermission("chambre.lire");

  const [arrivees, setArrivees] = useState<Reservation[]>([]);
  const [sejours, setSejours] = useState<Sejour[]>([]);
  const [chambres, setChambres] = useState<Chambre[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);

  const messageNavigation =
    typeof (location.state as { message?: unknown } | null)?.message === "string"
      ? (location.state as { message: string }).message
      : null;

  const charger = useCallback(async () => {
    if (!etablissementActif) return;
    setChargement(true);
    setErreur(null);
    const id = etablissementActif.id;
    try {
      const [arr, sej, chs] = await Promise.all([
        apiRequete<Reservation[]>(
          `/admin/etablissements/${id}/reception/arrivees-attendues`
        ),
        apiRequete<Sejour[]>(
          `/admin/etablissements/${id}/reception/sejours?statut=ACTIF`
        ),
        peutChambreLire
          ? apiRequete<Chambre[]>(
              `/admin/etablissements/${id}/hebergement/chambres`
            )
          : Promise.resolve(null),
      ]);
      setArrivees(arr);
      setSejours(sej);
      setChambres(chs || []);
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setChargement(false);
    }
  }, [etablissementActif, peutChambreLire]);

  useEffect(() => {
    charger();
  }, [charger]);

  const numeroChambre = (idChambre: string | null | undefined) =>
    chambres.find((c) => c.id === idChambre)?.numero || "—";

  /* -------------------------------------------------------------------
     Identité — partagée tableau + carte
     ------------------------------------------------------------------- */
  function renduIdentiteArrivee(a: Reservation, compact = false) {
    return (
      <div className="cellule-reservation">
        <div className="badge-reference-reservation" aria-hidden="true">
          {a.reference.slice(0, 2).toUpperCase()}
        </div>
        <div>
          <strong>{a.reference}</strong>
          <span className="sous-texte">
            {compact
              ? `Départ : ${formaterDate(a.date_depart)}`
              : `Départ prévu : ${formaterDate(a.date_depart)}`}
          </span>
        </div>
      </div>
    );
  }

  function renduIdentiteSejour(s: Sejour) {
    const numero = peutChambreLire
      ? numeroChambre(s.id_chambre_actuelle)
      : "—";
    return (
      <div className="cellule-reservation">
        <div className="badge-reference-reservation" aria-hidden="true">
          {peutChambreLire ? numero.slice(0, 3) : "SJ"}
        </div>
        <div>
          <strong>
            {peutChambreLire ? `Chambre ${numero}` : "Séjour actif"}
          </strong>
          <span className="sous-texte">
            Départ : {formaterDate(s.date_depart_prevue)}
          </span>
        </div>
      </div>
    );
  }

  /* -------------------------------------------------------------------
     Actions — partagées tableau + carte
     ------------------------------------------------------------------- */
  function renduActionsArrivee(a: Reservation) {
    if (!peutGerer) return null;
    return (
      <div className="actions-ligne">
        <Link
          to={`/reception/creer?reservationId=${encodeURIComponent(a.id)}`}
          className="bouton bouton-primaire bouton-icone"
          aria-label={`Enregistrer l'arrivée ${a.reference}`}
          data-tooltip="Enregistrer l'arrivée"
          data-icone-appliquee="true"
        >
          <Check size={16} aria-hidden="true" />
          <span className="sr-only">Arrivée</span>
        </Link>
      </div>
    );
  }

  function renduActionsSejour(s: Sejour) {
    return (
      <div className="actions-ligne">
        <Link
          to={`/reception/${s.id}`}
          className="bouton bouton-contour bouton-icone"
          aria-label="Voir le détail du séjour"
          data-tooltip="Détail"
          data-icone-appliquee="true"
        >
          <Eye size={16} aria-hidden="true" />
          <span className="sr-only">Détail</span>
        </Link>

        {peutGerer && (
          <>
            <Link
              to={`/reception/${s.id}/prestation`}
              className="bouton bouton-contour bouton-icone"
              aria-label="Ajouter une prestation"
              data-tooltip="Prestation"
              data-icone-appliquee="true"
            >
              <ReceiptText size={16} aria-hidden="true" />
              <span className="sr-only">Prestation</span>
            </Link>

            {peutChambreLire && (
              <Link
                to={`/reception/${s.id}/modifier`}
                className="bouton bouton-contour bouton-icone"
                aria-label="Changer de chambre"
                data-tooltip="Changer de chambre"
                data-icone-appliquee="true"
              >
                <BedDouble size={16} aria-hidden="true" />
                <span className="sr-only">Chambre</span>
              </Link>
            )}

            <Link
              to={`/reception/${s.id}/cloturer`}
              className="bouton bouton-primaire bouton-icone"
              aria-label="Enregistrer le départ"
              data-tooltip="Départ"
              data-icone-appliquee="true"
            >
              <Clock3 size={16} aria-hidden="true" />
              <span className="sr-only">Départ</span>
            </Link>
          </>
        )}
      </div>
    );
  }

  if (!etablissementActif) {
    return (
      <div>
        <PageHeader titre="Réception & Séjours" icone={<Clock3 />} />
        <EtatVide message="Aucun établissement sélectionné." />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        titre={`Réception & Séjours — ${etablissementActif.nom}`}
        description="Arrivées attendues et séjours actifs"
        icone={<Clock3 />}
        action={
          peutGerer && (
            <Link to="/reception/creer" className="bouton bouton-primaire">
              <Check size={16} aria-hidden="true" />
              Enregistrer une arrivée
            </Link>
          )
        }
      />

      <BanniereErreur message={erreur} />
      <BanniereSucces message={messageNavigation} />

      {chargement ? (
        <EtatChargement message="Chargement de la réception…" />
      ) : (
        <div className="grille-2">
          {/* =========================================================
              ARRIVÉES ATTENDUES
              ========================================================= */}
          <section className="carte">
            <div className="section-entete">
              <h2 className="section-titre">
                Arrivées attendues aujourd'hui
                {arrivees.length > 0 && (
                  <span className="section-compteur"> · {arrivees.length}</span>
                )}
              </h2>
            </div>

            {arrivees.length === 0 ? (
              <EtatVide message="Aucune arrivée attendue pour la date du jour." />
            ) : (
              <>
                {/* Desktop : tableau */}
                <div className="tableau-conteneur vue-tableau">
                  <table className="tableau-pro">
                    <thead>
                      <tr>
                        <th>Référence</th>
                        <th>Total</th>
                        <th className="text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {arrivees.map((a) => (
                        <tr key={a.id}>
                          <td>{renduIdentiteArrivee(a)}</td>
                          <td>{formaterHTG(a.montant_total_htg)}</td>
                          <td className="text-right">
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "flex-end",
                              }}
                            >
                              {renduActionsArrivee(a)}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile : cartes */}
                <div className="vue-cartes-arrivees">
                  {arrivees.map((a) => (
                    <article key={a.id} className="carte-arrivee-pro">
                      <div className="carte-arrivee-haut">
                        {renduIdentiteArrivee(a, true)}
                      </div>

                      <div className="carte-arrivee-infos">
                        <div className="info-reservation">
                          <span className="info-reservation-label">Total</span>
                          <span className="info-reservation-valeur info-reservation-total">
                            {formaterHTG(a.montant_total_htg)}
                          </span>
                        </div>
                      </div>

                      {peutGerer && (
                        <div className="carte-arrivee-bas">
                          {renduActionsArrivee(a)}
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              </>
            )}
          </section>

          {/* =========================================================
              SÉJOURS ACTIFS
              ========================================================= */}
          <section className="carte">
            <div className="section-entete">
              <h2 className="section-titre">
                Séjours actifs
                {sejours.length > 0 && (
                  <span className="section-compteur"> · {sejours.length}</span>
                )}
              </h2>
            </div>

            {sejours.length === 0 ? (
              <EtatVide message="Aucun séjour actif actuellement." />
            ) : (
              <>
                {/* Desktop : tableau */}
                <div className="tableau-conteneur vue-tableau">
                  <table className="tableau-pro">
                    <thead>
                      <tr>
                        <th>{peutChambreLire ? "Chambre" : "Séjour"}</th>
                        <th className="text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sejours.map((s) => (
                        <tr key={s.id}>
                          <td>{renduIdentiteSejour(s)}</td>
                          <td className="text-right">
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "flex-end",
                              }}
                            >
                              {renduActionsSejour(s)}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile : cartes */}
                <div className="vue-cartes-sejours">
                  {sejours.map((s) => (
                    <article key={s.id} className="carte-sejour-pro">
                      <div className="carte-sejour-haut">
                        {renduIdentiteSejour(s)}
                      </div>

                      <div className="carte-sejour-bas">
                        {renduActionsSejour(s)}
                      </div>
                    </article>
                  ))}
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}