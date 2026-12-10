import { FormEvent, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  CalendarPlus,
  Check,
  Clock,
  Mail,
  MapPin,
  Phone,
  Search,
  Users,
} from "lucide-react";
import {
  apiPublic,
  DetailEtablissementPublic,
  DisponibiliteChambre,
  formaterHTG,
} from "../../api/client";

function aujourdHuiISO(decalageJours = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + decalageJours);
  return d.toISOString().slice(0, 10);
}

function lendemainISO(date: string): string {
  const lendemain = new Date(`${date}T00:00:00Z`);
  lendemain.setUTCDate(lendemain.getUTCDate() + 1);
  return lendemain.toISOString().slice(0, 10);
}

function dateHeureISO(date: string, heure: string): string {
  const value = new Date(`${date}T${heure}`);
  if (Number.isNaN(value.getTime())) {
    throw new Error("Veuillez saisir une date et une heure valides.");
  }
  return value.toISOString();
}

export function DetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [detail, setDetail] = useState<DetailEtablissementPublic | null>(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);

  const [dateArrivee, setDateArrivee] = useState(aujourdHuiISO(1));
  const [dateDepart, setDateDepart] = useState(aujourdHuiISO(3));
  const [modeSejour, setModeSejour] = useState<"JOUR" | "HEURE">("JOUR");
  const [heureArrivee, setHeureArrivee] = useState("15:00");
  const [heureDepart, setHeureDepart] = useState("18:00");
  const [nbAdultes, setNbAdultes] = useState(2);
  const [nbEnfants, setNbEnfants] = useState(0);
  const [idCategorie, setIdCategorie] = useState("");
  const [disponibilites, setDisponibilites] = useState<DisponibiliteChambre[] | null>(null);
  const [rechercheEnCours, setRechercheEnCours] = useState(false);
  const [erreurRecherche, setErreurRecherche] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setChargement(true);
    apiPublic
      .obtenirEtablissement(id)
      .then(setDetail)
      .catch((e: Error) => setErreur(e.message))
      .finally(() => setChargement(false));
  }, [id]);

  async function rechercher(e: FormEvent) {
    e.preventDefault();
    if (!id) return;
    setErreurRecherche(null);
    setRechercheEnCours(true);
    try {
      const res = await apiPublic.rechercherDisponibilites({
        id_etablissement: id,
        date_arrivee: dateArrivee,
        date_depart: dateDepart,
        nb_occupants: nbAdultes + nbEnfants,
        id_categorie: idCategorie || undefined,
        mode_sejour: modeSejour,
        ...(modeSejour === "HEURE"
          ? {
              date_heure_arrivee: dateHeureISO(dateArrivee, heureArrivee),
              date_heure_depart: dateHeureISO(dateDepart, heureDepart),
            }
          : {}),
      });
      setDisponibilites(res);
    } catch (err) {
      setErreurRecherche((err as Error).message);
      setDisponibilites(null);
    } finally {
      setRechercheEnCours(false);
    }
  }

  function reserverChambre(ch: DisponibiliteChambre) {
    if (!detail) return;
    navigate("/reserver", {
      state: {
        etablissement: detail.etablissement,
        chambre: ch,
        dateArrivee,
        dateDepart,
        nbAdultes,
        nbEnfants,
        modeSejour,
        heureArrivee,
        heureDepart,
      },
    });
  }

  if (chargement) return <div className="conteneur" style={{ padding: "2rem 1.25rem" }}>Chargement...</div>;
  if (erreur || !detail) {
    return (
      <div className="conteneur" style={{ padding: "2rem 1.25rem" }}>
        <div className="alerte alerte-erreur" role="alert">{erreur || "Hôtel introuvable."}</div>
      </div>
    );
  }

  const { etablissement, categories, equipements } = detail;

  return (
    <div className="conteneur" style={{ padding: "2rem 1.25rem" }}>
      <div className="carte" style={{ marginBottom: "1.5rem" }}>
        <span className="badge">{etablissement.ville || etablissement.pays}</span>
        <h1 style={{ margin: "0.5rem 0" }}>{etablissement.nom}</h1>
        <p style={{ color: "var(--text-muted)" }}>
          {etablissement.description_publique || "Découvrez nos chambres et réservez directement en ligne."}
        </p>
        <div style={{ display: "flex", gap: "1.5rem", flexWrap: "wrap", fontSize: "0.92rem", color: "var(--text-muted)" }}>
          <span style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
            <MapPin size={16} /> {etablissement.adresse}
          </span>
          {etablissement.telephone && (
            <span style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
              <Phone size={16} /> {etablissement.telephone}
            </span>
          )}
          {etablissement.email && (
            <span style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
              <Mail size={16} /> {etablissement.email}
            </span>
          )}
          <span style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
            <Clock size={16} /> Arrivée : {etablissement.heure_arrivee_defaut} · Départ : {etablissement.heure_depart_defaut}
          </span>
        </div>
        {etablissement.politique_annulation && (
          <div className="alerte alerte-info" style={{ marginTop: "1rem", marginBottom: 0 }}>
            <strong>Politique d'annulation :</strong> {etablissement.politique_annulation}
          </div>
        )}
      </div>

      <section className="carte" style={{ marginBottom: "1.5rem" }}>
        <h2 style={{ marginTop: 0 }}>Rechercher une disponibilité</h2>
        <form onSubmit={rechercher} className="grille recherche-disponibilites">
          <div className="champ-groupe" style={{ marginBottom: 0 }}>
            <label htmlFor="mode-sejour">Mode de réservation</label>
            <select
              id="mode-sejour"
              className="champ-controle"
              value={modeSejour}
              onChange={(e) => {
                const mode = e.target.value as "JOUR" | "HEURE";
                setModeSejour(mode);
                if (mode === "HEURE") {
                  setDateDepart(dateArrivee);
                } else if (dateDepart <= dateArrivee) {
                  setDateDepart(lendemainISO(dateArrivee));
                }
              }}
            >
              <option value="JOUR">Par jour / nuit</option>
              <option value="HEURE">Par heure</option>
            </select>
          </div>
          <div className="champ-groupe" style={{ marginBottom: 0 }}>
            <label htmlFor="date-arrivee">Date d'arrivée <span className="champ-requis">*</span></label>
            <input id="date-arrivee" type="date" className="champ-controle" value={dateArrivee} onChange={(e) => {
              setDateArrivee(e.target.value);
              if (modeSejour === "HEURE" && dateDepart < e.target.value) {
                setDateDepart(e.target.value);
              }
            }} required />
          </div>
          {modeSejour === "HEURE" && (
            <>
              <div className="champ-groupe" style={{ marginBottom: 0 }}>
                <label htmlFor="heure-arrivee">Heure d'arrivée</label>
                <input
                  id="heure-arrivee"
                  type="time"
                  className="champ-controle"
                  value={heureArrivee}
                  onChange={(e) => setHeureArrivee(e.target.value)}
                  required
                />
              </div>
              <div className="champ-groupe" style={{ marginBottom: 0 }}>
                <label htmlFor="heure-depart">Heure de départ</label>
                <input
                  id="heure-depart"
                  type="time"
                  className="champ-controle"
                  value={heureDepart}
                  onChange={(e) => setHeureDepart(e.target.value)}
                  required
                />
              </div>
            </>
          )}
          <div className="champ-groupe" style={{ marginBottom: 0 }}>
            <label htmlFor="date-depart">Date de départ <span className="champ-requis">*</span></label>
            <input id="date-depart" type="date" className="champ-controle" value={dateDepart} onChange={(e) => setDateDepart(e.target.value)} required />
          </div>
          <div className="champ-groupe" style={{ marginBottom: 0 }}>
            <label htmlFor="adultes">Adultes <span className="champ-requis">*</span></label>
            <input id="adultes" type="number" min={1} max={20} step={1} className="champ-controle" value={nbAdultes} onChange={(e) => setNbAdultes(Number(e.target.value))} required />
          </div>
          <div className="champ-groupe" style={{ marginBottom: 0 }}>
            <label htmlFor="enfants">Enfants</label>
            <input id="enfants" type="number" min={0} max={20} step={1} className="champ-controle" value={nbEnfants} onChange={(e) => setNbEnfants(Number(e.target.value))} />
          </div>
          <div className="champ-groupe" style={{ marginBottom: 0 }}>
            <label htmlFor="categorie">Catégorie</label>
            <select id="categorie" className="champ-controle" value={idCategorie} onChange={(e) => setIdCategorie(e.target.value)}>
              <option value="">Toutes les catégories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.nom}</option>
              ))}
            </select>
          </div>
          <button type="submit" className="bouton bouton-primaire" disabled={rechercheEnCours}>
            <Search size={17} />
            {rechercheEnCours ? "Recherche..." : "Vérifier"}
          </button>
        </form>

        {erreurRecherche && <div className="alerte alerte-erreur" style={{ marginTop: "1rem" }}>{erreurRecherche}</div>}

        {disponibilites !== null && (
          <div style={{ marginTop: "1.5rem" }}>
            <h3>Chambres disponibles ({disponibilites.length})</h3>
            {disponibilites.length === 0 ? (
              <div className="alerte alerte-info">Aucune chambre disponible pour ces critères. Essayez d'autres dates.</div>
            ) : (
              <div className="grille grille-2">
                {disponibilites.map((ch) => (
                  <div key={ch.id_chambre} className="carte" style={{ background: "var(--surface-alt)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", flexWrap: "wrap", gap: "0.75rem" }}>
                      <div>
                        <span className="badge">Chambre {ch.numero}</span>
                        <h4 style={{ margin: "0.4rem 0" }}>{ch.nom_categorie}</h4>
                        <p style={{ margin: 0, fontSize: "0.9rem", color: "var(--text-muted)" }}>
                          <Users size={14} style={{ verticalAlign: "middle" }} /> Jusqu'à {ch.capacite_max} personne(s) · {modeSejour === "JOUR" ? `${ch.nb_nuits} nuit(s)` : `${ch.nb_heures} heure(s)`}
                        </p>
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <div style={{ fontWeight: 700, fontSize: "1.1rem", color: "var(--primary)" }}>
                          {formaterHTG(ch.montant_total_htg)}
                        </div>
                        <div style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
                          {modeSejour === "JOUR"
                            ? `${formaterHTG(ch.tarif_moyen_nuit_htg ?? 0)} / nuit`
                            : `${formaterHTG(ch.tarif_heure_htg ?? 0)} / heure`}
                        </div>
                      </div>
                    </div>
                    <button type="button" className="bouton bouton-accent" style={{ marginTop: "1rem", width: "100%" }} onClick={() => reserverChambre(ch)}>
                      <CalendarPlus size={17} aria-hidden="true" />
                      Réserver cette chambre
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      <div className="grille grille-2">
        <section className="carte">
          <h2 style={{ marginTop: 0 }}>Catégories de chambres</h2>
          {categories.length === 0 ? (
            <p style={{ color: "var(--text-muted)" }}>Aucune catégorie publiée.</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
              {categories.map((cat) => (
                <div key={cat.id} style={{ borderBottom: "1px solid var(--border)", paddingBottom: "0.75rem" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 600, flexWrap: "wrap", gap: "0.4rem" }}>
                    <span>{cat.nom}</span>
                    <span style={{ color: "var(--primary)" }}>
                      {modeSejour === "JOUR"
                        ? `À partir de ${formaterHTG(cat.tarif_base_htg)} / nuit`
                        : cat.tarif_base_heure_htg
                          ? `${formaterHTG(cat.tarif_base_heure_htg)} / heure`
                          : "Tarif horaire non configuré"}
                    </span>
                  </div>
                  {cat.description && <p style={{ margin: "0.3rem 0", fontSize: "0.9rem", color: "var(--text-muted)" }}>{cat.description}</p>}
                  <small style={{ color: "var(--text-muted)" }}>
                    Capacité : {cat.capacite_max} personne(s){cat.superficie_m2 ? ` · ${cat.superficie_m2} m²` : ""}
                  </small>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="carte">
          <h2 style={{ marginTop: 0 }}>Services et équipements</h2>
          {equipements.length === 0 ? (
            <p style={{ color: "var(--text-muted)" }}>Équipements standards inclus.</p>
          ) : (
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: "0.6rem" }}>
              {equipements.map((eq) => (
                <li key={eq.id} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <Check size={16} color="var(--success)" />
                  <span><strong>{eq.nom}</strong>{eq.description ? ` — ${eq.description}` : ""}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
