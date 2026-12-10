import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Building2, Check, X } from "lucide-react";
import { apiRequete, Etablissement } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import { BanniereErreur, EtatVide } from "../../components/Etats";

const FUSEAUX_HORAIRES = [
  "America/Port-au-Prince",
  "America/New_York",
  "America/Santo_Domingo",
  "America/Montreal",
  "Europe/Paris",
  "UTC",
];

export function ModifierPage() {
  const { etablissementActif, rafraichirContexte, aPermission } = utiliserAuth();
  const navigate = useNavigate();

  const peutGerer = aPermission(
    "etablissement.gerer",
    "etablissement.parametres"
  );

  const [hotel, setHotel] = useState<Etablissement | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (etablissementActif) setHotel({ ...etablissementActif });
  }, [etablissementActif]);

  async function enregistrer(e: FormEvent) {
    e.preventDefault();
    if (!hotel || !peutGerer) return;
    setEnCours(true);
    setErreur(null);
    try {
      await apiRequete(`/admin/etablissements/${hotel.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          nom: hotel.nom,
          adresse: hotel.adresse,
          ville: hotel.ville,
          pays: hotel.pays,
          telephone: hotel.telephone,
          email: hotel.email,
          fuseau_horaire: hotel.fuseau_horaire,
          publie: hotel.publie,
        }),
      });
      await rafraichirContexte();
      navigate("/hotel", {
        replace: true,
        state: { message: "Paramètres de l'hôtel mis à jour." },
      });
    } catch (err) {
      setErreur((err as Error).message);
    } finally {
      setEnCours(false);
    }
  }

  if (!etablissementActif) {
    return (
      <div>
        <PageHeader
          titre="Modifier les paramètres de l'hôtel"
          icone={<Building2 />}
          retourVers="/hotel"
        />
        <EtatVide message="Aucun établissement sélectionné." />
      </div>
    );
  }

  if (!peutGerer) {
    return (
      <div>
        <PageHeader
          titre="Modifier les paramètres de l'hôtel"
          icone={<Building2 />}
          retourVers="/hotel"
        />
        <div className="alerte alerte-erreur">
          Vous ne disposez pas des droits nécessaires pour modifier
          l'établissement.
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        titre="Modifier les paramètres de l'hôtel"
        description={etablissementActif.nom}
        icone={<Building2 />}
        retourVers="/hotel"
        retourLibelle="Retour à l'hôtel"
        filAriane={[
          { label: "Hôtel", to: "/hotel" },
          { label: "Modifier" },
        ]}
      />

      <BanniereErreur message={erreur} />

      {!hotel ? (
        <EtatVide message="Chargement des paramètres…" />
      ) : (
        <form onSubmit={enregistrer} className="carte form-carte">
          <div className="grille-2">
            <div className="champ-groupe">
              <label htmlFor="hotel-nom">
                Nom <span className="obligatoire">*</span>
              </label>
              <input
                id="hotel-nom"
                className="champ-controle"
                value={hotel.nom}
                onChange={(e) => setHotel({ ...hotel, nom: e.target.value })}
                required
                autoComplete="organization"
                placeholder="Ex. : Hôtel Caribe"
              />
            </div>

            <div className="champ-groupe">
              <label htmlFor="hotel-code">Code</label>
              <input
                id="hotel-code"
                className="champ-controle"
                value={hotel.code}
                disabled
                title="Le code n'est pas modifiable"
              />
              <small className="champ-aide">
                Le code est défini à la création et ne peut pas être modifié.
              </small>
            </div>

            <div className="champ-groupe">
              <label htmlFor="hotel-adresse">
                Adresse <span className="obligatoire">*</span>
              </label>
              <input
                id="hotel-adresse"
                className="champ-controle"
                value={hotel.adresse}
                onChange={(e) =>
                  setHotel({ ...hotel, adresse: e.target.value })
                }
                required
                autoComplete="street-address"
                placeholder="Ex. : 12, Rue Capois"
              />
            </div>

            <div className="champ-groupe">
              <label htmlFor="hotel-ville">Ville</label>
              <input
                id="hotel-ville"
                className="champ-controle"
                value={hotel.ville || ""}
                onChange={(e) =>
                  setHotel({ ...hotel, ville: e.target.value || null })
                }
                autoComplete="address-level2"
                placeholder="Ex. : Port-au-Prince"
              />
            </div>

            <div className="champ-groupe">
              <label htmlFor="hotel-pays">
                Pays <span className="obligatoire">*</span>
              </label>
              <input
                id="hotel-pays"
                className="champ-controle"
                value={hotel.pays}
                onChange={(e) => setHotel({ ...hotel, pays: e.target.value })}
                required
                autoComplete="country-name"
                placeholder="Ex. : Haïti"
              />
            </div>

            <div className="champ-groupe">
              <label htmlFor="hotel-tel">Téléphone</label>
              <input
                id="hotel-tel"
                type="tel"
                className="champ-controle"
                value={hotel.telephone || ""}
                onChange={(e) =>
                  setHotel({
                    ...hotel,
                    telephone: e.target.value || null,
                  })
                }
                autoComplete="tel"
                placeholder="Ex. : +509 22 00 00 00"
              />
            </div>

            <div className="champ-groupe">
              <label htmlFor="hotel-email">Courriel</label>
              <input
                id="hotel-email"
                type="email"
                className="champ-controle"
                value={hotel.email || ""}
                onChange={(e) =>
                  setHotel({
                    ...hotel,
                    email: e.target.value || null,
                  })
                }
                autoComplete="email"
                placeholder="Ex. : contact@hotel-ht.com"
              />
            </div>

            <div className="champ-groupe">
              <label htmlFor="hotel-fuseau">Fuseau horaire</label>
              <select
                id="hotel-fuseau"
                className="champ-controle"
                value={hotel.fuseau_horaire}
                onChange={(e) =>
                  setHotel({ ...hotel, fuseau_horaire: e.target.value })
                }
              >
                {FUSEAUX_HORAIRES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
                {!FUSEAUX_HORAIRES.includes(hotel.fuseau_horaire) && (
                  <option value={hotel.fuseau_horaire}>
                    {hotel.fuseau_horaire}
                  </option>
                )}
              </select>
            </div>
          </div>

          {/* ----------------------------------------------------------
              Publication (toggle)
              ---------------------------------------------------------- */}
          <div className="section-entete" style={{ marginTop: "var(--espace-lg)" }}>
            <h2 className="section-titre">Publication</h2>
          </div>

          <label className="case-a-cocher" htmlFor="hotel-publie">
            <input
              id="hotel-publie"
              type="checkbox"
              checked={hotel.publie}
              onChange={(e) =>
                setHotel({ ...hotel, publie: e.target.checked })
              }
            />
            <span className="case-a-cocher-visuel" aria-hidden="true" />
            <span className="case-a-cocher-label">
              Publier l'hôtel sur le portail public
            </span>
          </label>

          <p className="texte-muet" style={{ marginTop: 0 }}>
            Si cette case est décochée, le portail public masquera
            l'établissement aux clients.
          </p>

          {/* ----------------------------------------------------------
              Actions
              ---------------------------------------------------------- */}
          <footer className="page-form-actions">
            <Link to="/hotel" className="bouton bouton-contour">
              <X size={16} aria-hidden="true" />
              Annuler
            </Link>
            <button
              type="submit"
              className="bouton bouton-primaire"
              disabled={enCours}
            >
              <Check size={16} aria-hidden="true" />
              {enCours ? "Enregistrement…" : "Enregistrer"}
            </button>
          </footer>
        </form>
      )}
    </div>
  );
}