import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BedDouble,
  Calendar,
  ChefHat,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coffee,
  Compass,
  MapPin,
  Phone,
  Search,
  ShoppingBag,
  Sparkles,
  Star,
  Users,
  Utensils,
  Waves,
  Wifi,
  Wine,
} from "lucide-react";
import {
  apiPublic,
  DetailEtablissementPublic,
  DisponibiliteChambre,
  EtablissementPublic,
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

type OngletBarre = "sejour" | "restauration" | "suivi";
type CategorieMenu = "entrees" | "plats" | "desserts" | "boissons";
type TriDispo = "prix_asc" | "prix_desc" | "capacite_desc";

const MENU_GASTRONOMIQUE: Record<
  CategorieMenu,
  Array<{ nom: string; description: string; prix: number }>
> = {
  entrees: [
    { nom: "Tartare de Thon aux Agrumes", description: "Avocat frais, coriandre & huile de sésame", prix: 1850 },
    { nom: "Velouté de Giraumon Rôti", description: "Crème légère, noix de muscade & croûtons", prix: 1400 },
    { nom: "Accras de Morue Croustillants", description: "Sauce pikliz maison & citron vert", prix: 1550 },
  ],
  plats: [
    { nom: "Filet Mignon aux Herbes", description: "Pommes grenailles rôties & réduction au vin rouge", prix: 4200 },
    { nom: "Langouste Grillée des Côtes", description: "Beurre citronné à l'ail & légumes de saison", prix: 5400 },
    { nom: "Griot Traditionnel Revisité", description: "Bananes pesées croustillantes & sauce créole", prix: 3200 },
  ],
  desserts: [
    { nom: "Fondant au Chocolat d'Haïti", description: "Cœur coulant & glace vanille bourbon", prix: 1450 },
    { nom: "Tartelette Mangue & Passion", description: "Pâte sablée dorée & meringue légère", prix: 1300 },
  ],
  boissons: [
    { nom: "Cocktail Signature Savora", description: "Rhum vieilli, grenadine artisanale & citron vert", prix: 1200 },
    { nom: "Café Bleu des Montagnes", description: "Torréfaction locale, servi chaud ou glacé", prix: 650 },
  ],
};

const TEMOIGNAGES = [
  {
    nom: "Marie-Claude Jean",
    sejour: "Suite Panoramique",
    note: 5,
    texte: "Un accueil exceptionnel du début à la fin. La vue au coucher du soleil et la table gastronomique sont inoubliables.",
  },
  {
    nom: "David Pierre-Louis",
    sejour: "Séjour Affaires",
    note: 5,
    texte: "Réservation en ligne fluide, chambre impeccable et Wi-Fi rapide. Tout est pensé pour le confort des voyageurs.",
  },
  {
    nom: "Sophia Laurent",
    sejour: "Week-end Détente",
    note: 5,
    texte: "La piscine, le calme des suites et le petit-déjeuner local font de cet établissement une adresse incontournable.",
  },
];

export function ListePage() {
  const navigate = useNavigate();

  const [etablissement, setEtablissement] = useState<EtablissementPublic | null>(null);
  const [detail, setDetail] = useState<DetailEtablissementPublic | null>(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);

  const [onglet, setOnglet] = useState<OngletBarre>("sejour");
  const [dateArrivee, setDateArrivee] = useState(aujourdHuiISO(1));
  const [dateDepart, setDateDepart] = useState(aujourdHuiISO(3));
  const [modeSejour, setModeSejour] = useState<"JOUR" | "HEURE">("JOUR");
  const [heureArrivee, setHeureArrivee] = useState("15:00");
  const [heureDepart, setHeureDepart] = useState("18:00");
  const [nbAdultes, setNbAdultes] = useState(2);
  const [nbEnfants, setNbEnfants] = useState(0);
  const [idCategorie, setIdCategorie] = useState("");
  const [triDispo, setTriDispo] = useState<TriDispo>("prix_asc");
  const [disponibilites, setDisponibilites] = useState<DisponibiliteChambre[] | null>(null);
  const [rechercheEnCours, setRechercheEnCours] = useState(false);
  const [erreurRecherche, setErreurRecherche] = useState<string | null>(null);

  const [refSuivi, setRefSuivi] = useState("");
  const [emailSuivi, setEmailSuivi] = useState("");

  const [categorieActiveIndex, setCategorieActiveIndex] = useState(0);
  const [menuCategorie, setMenuCategorie] = useState<CategorieMenu>("plats");
  const [menuVisible, setMenuVisible] = useState(true);
  const [faqOuverte, setFaqOuverte] = useState<number | null>(0);
  const [emailOffre, setEmailOffre] = useState("");
  const [offreEnvoyee, setOffreEnvoyee] = useState(false);

  useEffect(() => {
    apiPublic
      .listerEtablissements()
      .then(async (liste) => {
        if (liste.length === 0) return;
        const premier = liste[0];
        setEtablissement(premier);
        try {
          const d = await apiPublic.obtenirEtablissement(premier.id);
          setDetail(d);
        } catch {
          // Fallback to basic hotel info
        }
      })
      .catch((e: Error) => setErreur(e.message))
      .finally(() => setChargement(false));
  }, []);

  async function lancerRecherche(catOverride?: string) {
    if (!etablissement) return;
    setErreurRecherche(null);
    setRechercheEnCours(true);
    try {
      const cat = catOverride !== undefined ? catOverride : idCategorie;
      const res = await apiPublic.rechercherDisponibilites({
        id_etablissement: etablissement.id,
        date_arrivee: dateArrivee,
        date_depart: dateDepart,
        nb_occupants: nbAdultes + nbEnfants,
        id_categorie: cat || undefined,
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

  function rechercherDisponibilites(e: FormEvent) {
    e.preventDefault();
    lancerRecherche();
  }

  function reserverChambre(ch: DisponibiliteChambre) {
    if (!etablissement) return;
    navigate("/reserver", {
      state: {
        etablissement,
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

  function selectionnerCategorieEtRechercher(catId: string) {
    setIdCategorie(catId);
    setOnglet("sejour");
    lancerRecherche(catId);
    document.getElementById("disponibilites")?.scrollIntoView({ behavior: "smooth" });
  }

  function consulterSuiviRapide(e: FormEvent) {
    e.preventDefault();
    if (!refSuivi.trim() || !emailSuivi.trim()) return;
    navigate(
      `/suivi?reference=${encodeURIComponent(refSuivi.trim())}&email=${encodeURIComponent(emailSuivi.trim())}`,
    );
  }

  function soumettreOffre(e: FormEvent) {
    e.preventDefault();
    if (!emailOffre.trim()) return;
    setOffreEnvoyee(true);
    setEmailOffre("");
  }

  const categories = detail?.categories ?? [];
  const equipements = detail?.equipements ?? [];
  const categorieActive = categories[categorieActiveIndex] ?? categories[0];

  const disponibilitesTriees = useMemo(() => {
    if (!disponibilites) return null;
    const copie = [...disponibilites];
    copie.sort((a, b) => {
      if (triDispo === "prix_asc") {
        return parseFloat(a.montant_total_htg) - parseFloat(b.montant_total_htg);
      }
      if (triDispo === "prix_desc") {
        return parseFloat(b.montant_total_htg) - parseFloat(a.montant_total_htg);
      }
      return b.capacite_max - a.capacite_max;
    });
    return copie;
  }, [disponibilites, triDispo]);

  const faqs = [
    {
      q: "Quelles sont les heures d'arrivée et de départ ?",
      a: etablissement
        ? `L'arrivée (check-in) s'effectue à partir de ${etablissement.heure_arrivee_defaut} et le départ (check-out) jusqu'à ${etablissement.heure_depart_defaut}.`
        : "L'arrivée s'effectue à partir de 14h00 et le départ jusqu'à 11h00.",
    },
    {
      q: "Quelle est la politique d'annulation ?",
      a:
        etablissement?.politique_annulation ||
        "Les demandes peuvent être consultées en ligne à tout moment via votre référence. Contactez la réception pour toute modification.",
    },
    {
      q: "Dans quelle devise les tarifs sont-ils affichés ?",
      a: "Tous les tarifs d'hébergement et de restauration sont affichés en Gourdes haïtiennes (HTG).",
    },
    {
      q: "Comment suivre l'état de ma réservation ?",
      a: "Rendez-vous dans l'onglet « Suivi » en haut de page ou directement dans la barre de recherche avec votre référence (RES-...) et votre courriel.",
    },
  ];

  return (
    <>
      {/* ==================== SECTION 1: HERO ==================== */}
      <section className="hero-savora" aria-label="Accueil">
        <div className="conteneur hero-grille">
          <div className="hero-contenu">
            <div className="hero-eyebrow">Séjour • Gastronomie • Expérience</div>
            <h1 className="hero-titre">
              Une Expérience
              <br />
              Hôtelière Complète
            </h1>
            <p className="hero-sous-titre">
              Chambres de Luxe • Gastronomie Raffinée • Services Signatures
              {etablissement ? ` — ${etablissement.nom}` : ""}
            </p>
            <div className="hero-actions">
              <a href="#disponibilites" className="bouton bouton-or">
                Réserver votre séjour <ArrowRight size={17} />
              </a>
              <a href="#gastronomie" className="bouton bouton-contour-clair">
                Découvrir le restaurant
              </a>
            </div>
            <div className="hero-preuve">
              <div className="avatars-pile" aria-hidden="true">
                <span className="avatar-rond">MJ</span>
                <span className="avatar-rond">CL</span>
                <span className="avatar-rond">DP</span>
                <span className="avatar-rond">SR</span>
              </div>
              <div style={{ fontSize: "0.85rem", lineHeight: 1.3 }}>
                <div style={{ fontWeight: 700, color: "#fff" }}>10 000+ Clients Satisfaits</div>
                <div style={{ color: "var(--gold)", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                  <Star size={13} fill="currentColor" /> Noté 4.9 / 5
                </div>
              </div>
            </div>
          </div>

          <div className="hero-visuel-wrap">
            <div className="hero-visuel-cadre">
              <img
                src="/images/hero-hotel.jpg"
                alt={etablissement ? `${etablissement.nom} — Vue extérieure` : "Hôtel & Restaurant"}
              />
              {etablissement && (
                <div className="hero-visuel-badge">
                  {etablissement.ville || etablissement.pays} · Arrivée {etablissement.heure_arrivee_defaut}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ==================== SECTION 2: BARRE DE RESERVATION & DISPONIBILITES ==================== */}
      <section id="disponibilites" className="conteneur barre-reservation-wrap" aria-label="Recherche de disponibilités">
        <div className="barre-onglets" role="tablist" aria-label="Services">
          <button
            type="button"
            role="tab"
            aria-selected={onglet === "sejour"}
            className={`barre-onglet ${onglet === "sejour" ? "actif" : ""}`}
            onClick={() => setOnglet("sejour")}
          >
            <BedDouble size={16} /> Séjourner
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={onglet === "restauration"}
            className={`barre-onglet ${onglet === "restauration" ? "actif" : ""}`}
            onClick={() => setOnglet("restauration")}
          >
            <Utensils size={16} /> Table &amp; Restauration
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={onglet === "suivi"}
            className={`barre-onglet ${onglet === "suivi" ? "actif" : ""}`}
            onClick={() => setOnglet("suivi")}
          >
            <Search size={16} /> Suivi Réservation
          </button>
        </div>

        <div className="barre-reservation">
          {onglet === "sejour" && (
            <form onSubmit={rechercherDisponibilites} className="barre-grille">
              <div className="barre-champ">
                <MapPin size={18} className="barre-champ-icone" />
                <div className="barre-champ-texte">
                  <span className="barre-champ-label">Établissement</span>
                  <div className="barre-input" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {etablissement ? etablissement.nom : "Chargement..."}
                  </div>
                </div>
              </div>

              <div className="barre-champ">
                <Calendar size={18} className="barre-champ-icone" />
                <div className="barre-champ-texte">
                  <label htmlFor="hero-mode-sejour" className="barre-champ-label">Mode</label>
                  <select
                    id="hero-mode-sejour"
                    className="barre-input"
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
              </div>

              <div className="barre-champ">
                <Calendar size={18} className="barre-champ-icone" />
                <div className="barre-champ-texte">
                  <label htmlFor="hero-arrivee" className="barre-champ-label">Arrivée</label>
                  <input
                    id="hero-arrivee"
                    type="date"
                    className="barre-input"
                    value={dateArrivee}
                    onChange={(e) => {
                      setDateArrivee(e.target.value);
                      if (modeSejour === "HEURE" && dateDepart < e.target.value) {
                        setDateDepart(e.target.value);
                      }
                    }}
                    required
                  />
                </div>
              </div>

              {modeSejour === "HEURE" && (
                <>
                  <div className="barre-champ">
                    <Clock size={18} className="barre-champ-icone" />
                    <div className="barre-champ-texte">
                      <label htmlFor="hero-heure-arrivee" className="barre-champ-label">Heure d'arrivée</label>
                      <input
                        id="hero-heure-arrivee"
                        type="time"
                        className="barre-input"
                        value={heureArrivee}
                        onChange={(e) => setHeureArrivee(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  <div className="barre-champ">
                    <Clock size={18} className="barre-champ-icone" />
                    <div className="barre-champ-texte">
                      <label htmlFor="hero-heure-depart" className="barre-champ-label">Heure de départ</label>
                      <input
                        id="hero-heure-depart"
                        type="time"
                        className="barre-input"
                        value={heureDepart}
                        onChange={(e) => setHeureDepart(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="barre-champ">
                <Calendar size={18} className="barre-champ-icone" />
                <div className="barre-champ-texte">
                  <label htmlFor="hero-depart" className="barre-champ-label">Départ</label>
                  <input
                    id="hero-depart"
                    type="date"
                    className="barre-input"
                    value={dateDepart}
                    onChange={(e) => setDateDepart(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="barre-champ">
                <Users size={18} className="barre-champ-icone" />
                <div className="barre-champ-texte">
                  <label htmlFor="hero-adultes" className="barre-champ-label">Adultes</label>
                  <select
                    id="hero-adultes"
                    className="barre-input"
                    value={nbAdultes}
                    onChange={(e) => setNbAdultes(Number(e.target.value))}
                  >
                    {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        {n} {n > 1 ? "Personnes" : "Personne"}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="barre-champ">
                <Users size={18} className="barre-champ-icone" />
                <div className="barre-champ-texte">
                  <label htmlFor="hero-enfants" className="barre-champ-label">Enfants</label>
                  <select
                    id="hero-enfants"
                    className="barre-input"
                    value={nbEnfants}
                    onChange={(e) => setNbEnfants(Number(e.target.value))}
                  >
                    {Array.from({ length: 11 }, (_, i) => i).map((n) => (
                      <option key={n} value={n}>
                        {n} {n > 1 ? "Enfants" : "Enfant"}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className="bouton bouton-or barre-btn-submit"
                disabled={rechercheEnCours || !etablissement}
              >
                {rechercheEnCours ? "Recherche..." : "Vérifier"} <ArrowRight size={16} />
              </button>
            </form>
          )}

          {onglet === "restauration" && (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem" }}>
              <div>
                <div style={{ fontWeight: 700, color: "var(--gold)" }}>Table Gastronomique &amp; Lounge</div>
                <div style={{ fontSize: "0.9rem", color: "rgba(255,255,255,0.8)" }}>
                  Service continu de 07h00 à 23h00 · Cuisine haïtienne revisitée et carte internationale.
                </div>
              </div>
              <a href="#gastronomie" className="bouton bouton-or">
                Explorer la carte <ArrowRight size={16} />
              </a>
            </div>
          )}

          {onglet === "suivi" && (
            <form onSubmit={consulterSuiviRapide} className="barre-grille-suivi">
              <div className="barre-champ">
                <Search size={18} className="barre-champ-icone" />
                <div className="barre-champ-texte">
                  <label htmlFor="suivi-rapide-ref" className="barre-champ-label">Référence</label>
                  <input
                    id="suivi-rapide-ref"
                    className="barre-input"
                    placeholder="RES-..."
                    value={refSuivi}
                    onChange={(e) => setRefSuivi(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="barre-champ">
                <Users size={18} className="barre-champ-icone" />
                <div className="barre-champ-texte">
                  <label htmlFor="suivi-rapide-email" className="barre-champ-label">Courriel</label>
                  <input
                    id="suivi-rapide-email"
                    type="email"
                    className="barre-input"
                    placeholder="client@exemple.com"
                    value={emailSuivi}
                    onChange={(e) => setEmailSuivi(e.target.value)}
                    required
                  />
                </div>
              </div>
              <button type="submit" className="bouton bouton-or barre-btn-submit">
                Consulter <ArrowRight size={16} />
              </button>
            </form>
          )}
        </div>

        {erreur && (
          <div className="alerte alerte-erreur" style={{ marginTop: "1rem" }} role="alert">
            {erreur}
          </div>
        )}
        {erreurRecherche && (
          <div className="alerte alerte-erreur" style={{ marginTop: "1rem" }} role="alert">
            {erreurRecherche}
          </div>
        )}

        {disponibilitesTriees && (
          <div className="carte" style={{ marginTop: "1.25rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem", marginBottom: "1rem" }}>
              <h2 style={{ margin: 0, fontSize: "1.6rem" }}>
                Chambres disponibles ({disponibilitesTriees.length})
              </h2>
              <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
                {categories.length > 0 && (
                  <select
                    aria-label="Filtrer par catégorie"
                    className="champ-controle"
                    style={{ width: "auto", maxWidth: "100%" }}
                    value={idCategorie}
                    onChange={(e) => {
                      const val = e.target.value;
                      setIdCategorie(val);
                      lancerRecherche(val);
                    }}
                  >
                    <option value="">Toutes les catégories</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.nom}</option>
                    ))}
                  </select>
                )}
                <select
                  aria-label="Trier les résultats"
                  className="champ-controle"
                  style={{ width: "auto", maxWidth: "100%" }}
                  value={triDispo}
                  onChange={(e) => setTriDispo(e.target.value as TriDispo)}
                >
                  <option value="prix_asc">Prix croissant</option>
                  <option value="prix_desc">Prix décroissant</option>
                  <option value="capacite_desc">Plus grande capacité</option>
                </select>
              </div>
            </div>

            {disponibilitesTriees.length === 0 ? (
              <p style={{ color: "var(--text-muted)", margin: 0 }}>
                Aucune chambre disponible pour ces dates. Essayez d'autres dates ou un autre nombre de voyageurs.
              </p>
            ) : (
              <div className="grille">
                {disponibilitesTriees.map((ch) => (
                  <div
                    key={ch.id_chambre}
                    className="disponibilite-carte"
                    style={{
                      padding: "1rem 1.15rem",
                      borderRadius: "12px",
                      background: "var(--bg)",
                      border: "1px solid var(--border)",
                    }}
                  >
                    <div>
                      <strong style={{ fontSize: "1.05rem" }}>
                        {ch.nom_categorie} — Chambre {ch.numero}
                      </strong>
                      <div style={{ color: "var(--text-muted)", fontSize: "0.88rem", marginTop: "0.2rem" }}>
                        Capacité max : {ch.capacite_max} pers. · {modeSejour === "JOUR"
                          ? `${ch.nb_nuits} nuit(s) · ${formaterHTG(ch.tarif_moyen_nuit_htg ?? 0)} / nuit`
                          : `${ch.nb_heures} heure(s) · ${formaterHTG(ch.tarif_heure_htg ?? 0)} / heure`}
                      </div>
                    </div>
                    <div className="disponibilite-action">
                      <div style={{ textAlign: "right" }}>
                        <div style={{ fontSize: "1.2rem", fontWeight: 700, color: "var(--burgundy)" }}>
                          {formaterHTG(ch.montant_total_htg)}
                        </div>
                        <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>Total séjour</div>
                      </div>
                      <button
                        type="button"
                        className="bouton bouton-primaire"
                        onClick={() => reserverChambre(ch)}
                      >
                        Réserver <ArrowRight size={15} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* ==================== SECTION 3: UN CONFORT RAFFINE ==================== */}
      <section id="chambres" className="section-edito section-surface-claire">
        <div className="conteneur section-grille-2">
          <div>
            <h2 className="section-titre">
              Un Confort
              <br />
              Raffiné
            </h2>
            <div className="section-titre-accent" />
            <p className="section-texte">
              {etablissement?.description_publique ||
                "Des chambres et suites élégamment conçues qui allient le luxe moderne à une hospitalité chaleureuse et authentique."}
            </p>

            <div className="commodites-grille">
              <div className="commodite-item">
                <span className="commodite-icone"><BedDouble size={17} /></span>
                <span>Chambres de Luxe</span>
              </div>
              <div className="commodite-item">
                <span className="commodite-icone"><Wifi size={17} /></span>
                <span>Wi-Fi Haut Débit</span>
              </div>
              <div className="commodite-item">
                <span className="commodite-icone"><Sparkles size={17} /></span>
                <span>Spa &amp; Bien-être</span>
              </div>
              <div className="commodite-item">
                <span className="commodite-icone"><Waves size={17} /></span>
                <span>Piscine &amp; Lounge</span>
              </div>
            </div>

            {equipements.length > 0 && (
              <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap", marginBottom: "1.5rem" }}>
                {equipements.slice(0, 6).map((eq) => (
                  <span key={eq.id} className="badge">{eq.nom}</span>
                ))}
              </div>
            )}

            {etablissement && (
              <Link to={`/etablissements/${etablissement.id}`} className="bouton bouton-or">
                Explorer les chambres <ArrowRight size={16} />
              </Link>
            )}
          </div>

          <div className="cadre-photo-luxe">
            <img
              src="/images/suite-room.jpg"
              alt={categorieActive ? categorieActive.nom : "Suite de luxe"}
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = "/images/hero-hotel.jpg";
              }}
            />
            {categories.length > 1 && (
              <>
                <button
                  type="button"
                  className="carrousel-fleche gauche"
                  aria-label="Catégorie précédente"
                  onClick={() =>
                    setCategorieActiveIndex((prev) => (prev - 1 + categories.length) % categories.length)
                  }
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  type="button"
                  className="carrousel-fleche droite"
                  aria-label="Catégorie suivante"
                  onClick={() => setCategorieActiveIndex((prev) => (prev + 1) % categories.length)}
                >
                  <ChevronRight size={18} />
                </button>
              </>
            )}
            {categorieActive && (
              <div
                style={{
                  position: "absolute",
                  top: "1rem",
                  left: "1rem",
                  right: "1rem",
                  maxWidth: "320px",
                  background: "rgba(26, 13, 16, 0.84)",
                  color: "#fff",
                  padding: "0.6rem 0.95rem",
                  borderRadius: "12px",
                  border: "1px solid rgba(230, 198, 135, 0.35)",
                }}
              >
                <div style={{ fontWeight: 700, fontSize: "0.95rem" }}>{categorieActive.nom}</div>
                <div style={{ fontSize: "0.8rem", color: "var(--gold)" }}>
                  À partir de {formaterHTG(categorieActive.tarif_base_htg)} / nuit · {categorieActive.capacite_max} pers.
                </div>
              </div>
            )}
            {categories.length > 0 && (
              <div className="carrousel-miniatures">
                {categories.map((cat, idx) => (
                  <button
                    key={cat.id}
                    type="button"
                    className={`miniature-pill ${idx === categorieActiveIndex ? "actif" : ""}`}
                    onClick={() => setCategorieActiveIndex(idx)}
                  >
                    {cat.nom}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ==================== SECTION 4: UN VOYAGE CULINAIRE ==================== */}
      <section id="gastronomie" className="section-edito">
        <div className="conteneur section-grille-2 inverse">
          <div className="cadre-photo-luxe">
            <img src="/images/culinary-dish.jpg" alt="Gastronomie raffinée" />
          </div>

          <div>
            <h2 className="section-titre">
              Un Voyage
              <br />
              Culinaire
            </h2>
            <div className="section-titre-accent" />
            <p className="section-texte">
              Découvrez un univers de saveurs avec notre carte imaginée par nos chefs, mêlant spécialités locales d'Haïti et haute cuisine internationale.
            </p>

            <div className="culinaire-atouts">
              <div className="culinaire-atout">
                <ChefHat size={20} color="var(--burgundy)" />
                <span>Chefs Experts</span>
              </div>
              <div className="culinaire-atout">
                <Sparkles size={20} color="var(--burgundy)" />
                <span>Produits Frais</span>
              </div>
              <div className="culinaire-atout">
                <Utensils size={20} color="var(--burgundy)" />
                <span>Haute Cuisine</span>
              </div>
              <div className="culinaire-atout">
                <Wine size={20} color="var(--burgundy)" />
                <span>Ambiance Élégante</span>
              </div>
            </div>

            <button
              type="button"
              className="bouton bouton-primaire"
              onClick={() => setMenuVisible((v) => !v)}
            >
              {menuVisible ? "Masquer la carte" : "Voir notre carte"} <ArrowRight size={16} />
            </button>

            {menuVisible && (
              <div className="carte" style={{ marginTop: "1.25rem", background: "var(--surface)" }}>
                <div className="menu-carte-onglets">
                  {(
                    [
                      ["entrees", "Entrées"],
                      ["plats", "Plats Signatures"],
                      ["desserts", "Desserts"],
                      ["boissons", "Boissons"],
                    ] as Array<[CategorieMenu, string]>
                  ).map(([cle, libelle]) => (
                    <button
                      key={cle}
                      type="button"
                      className={`menu-carte-pill ${menuCategorie === cle ? "actif" : ""}`}
                      onClick={() => setMenuCategorie(cle)}
                    >
                      {libelle}
                    </button>
                  ))}
                </div>
                <div>
                  {MENU_GASTRONOMIQUE[menuCategorie].map((item) => (
                    <div key={item.nom} className="menu-ligne">
                      <div style={{ minWidth: 0 }}>
                        <strong style={{ fontSize: "0.94rem" }}>{item.nom}</strong>
                        <div style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>{item.description}</div>
                      </div>
                      <strong style={{ color: "var(--burgundy)", whiteSpace: "nowrap", fontSize: "0.9rem" }}>
                        {formaterHTG(item.prix)}
                      </strong>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ==================== SECTION 5: SUITES & COLLECTION ==================== */}
      <section id="collection" className="collection-section section-surface-alt">
        <div className="conteneur collection-grille">
          <div className="collection-intro" style={{ display: "flex", flexDirection: "column", justifyContent: "center" }}>
            <h2 className="section-titre" style={{ fontSize: "2.2rem" }}>
              Suites &amp;
              <br />
              Collection
            </h2>
            <p className="section-texte" style={{ fontSize: "0.9rem" }}>
              Choisissez votre catégorie de séjour ou vérifiez directement les disponibilités en HTG.
            </p>
            {etablissement && (
              <Link to={`/etablissements/${etablissement.id}`} className="bouton bouton-or" style={{ alignSelf: "flex-start" }}>
                Tout voir <ArrowRight size={15} />
              </Link>
            )}
          </div>

          {(categories.length > 0
            ? categories.slice(0, 4)
            : [
                { id: "", nom: "Chambre Classique", tarif_base_htg: "8500", capacite_max: 2 },
                { id: "", nom: "Suite Junior", tarif_base_htg: "14500", capacite_max: 3 },
                { id: "", nom: "Suite Panoramique", tarif_base_htg: "21000", capacite_max: 4 },
                { id: "", nom: "Villa Signature", tarif_base_htg: "32000", capacite_max: 6 },
              ]
          ).map((cat, idx) => (
            <article key={cat.id || cat.nom} className="collection-carte">
              <div className="collection-carte-img">
                <img
                  src={idx % 2 === 0 ? "/images/suite-room.jpg" : "/images/hero-hotel.jpg"}
                  alt={cat.nom}
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = "/images/hero-hotel.jpg";
                  }}
                />
              </div>
              <div className="collection-carte-corps">
                <strong style={{ fontSize: "0.95rem" }}>{cat.nom}</strong>
                <span style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                  Jusqu'à {cat.capacite_max} pers.
                </span>
                <div className="collection-carte-pied">
                  <strong style={{ color: "var(--burgundy)", fontSize: "0.92rem" }}>
                    {formaterHTG(cat.tarif_base_htg)}
                  </strong>
                  <button
                    type="button"
                    className="bouton-rond-panier"
                    aria-label={`Vérifier ${cat.nom}`}
                    onClick={() => selectionnerCategorieEtRechercher(cat.id)}
                  >
                    <ShoppingBag size={15} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ==================== SECTION 6: TEMOIGNAGES & FAQ ==================== */}
      <section id="apropos" className="section-edito">
        <div className="conteneur">
          <div className="section-entete-centre">
            <h2 className="section-titre">Avis de nos Hôtes &amp; Questions Fréquentes</h2>
            <p className="section-texte" style={{ marginBottom: 0 }}>
              Tout ce qu'il faut savoir pour préparer votre arrivée en toute sérénité.
            </p>
          </div>

          <div className="temoignages-grille" style={{ marginBottom: "2.5rem" }}>
            {TEMOIGNAGES.map((t) => (
              <article key={t.nom} className="carte" style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
                <div style={{ display: "flex", gap: "0.2rem", color: "var(--gold-strong)" }}>
                  {Array.from({ length: t.note }).map((_, i) => (
                    <Star key={i} size={15} fill="currentColor" />
                  ))}
                </div>
                <p style={{ margin: 0, fontSize: "0.92rem", color: "var(--text-muted)" }}>« {t.texte} »</p>
                <div style={{ marginTop: "auto", paddingTop: "0.4rem", borderTop: "1px solid var(--border)" }}>
                  <strong style={{ fontSize: "0.9rem" }}>{t.nom}</strong>
                  <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>{t.sejour}</div>
                </div>
              </article>
            ))}
          </div>

          <div className="faq-liste" style={{ maxWidth: "820px", margin: "0 auto" }}>
            {faqs.map((item, idx) => {
              const ouverte = faqOuverte === idx;
              return (
                <div key={item.q} className="faq-item">
                  <button
                    type="button"
                    className="faq-bouton"
                    aria-expanded={ouverte}
                    onClick={() => setFaqOuverte(ouverte ? null : idx)}
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      size={18}
                      style={{
                        flexShrink: 0,
                        transform: ouverte ? "rotate(180deg)" : "rotate(0deg)",
                        transition: "transform 0.2s",
                      }}
                    />
                  </button>
                  {ouverte && <div className="faq-reponse">{item.a}</div>}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ==================== SECTION 7: EXPERIENCE & OFFRES EXCLUSIVES ==================== */}
      <section id="experiences" className="banniere-experience">
        <img
          src="/images/hero-hotel.jpg"
          alt=""
          className="banniere-experience-bg"
        />
        <div className="conteneur banniere-grille">
          <div>
            <h2 className="section-titre" style={{ color: "#fff" }}>
              Plus qu'un Séjour,
              <br />
              Une <em>Expérience</em>
            </h2>
            <div className="experience-piliers">
              <div className="experience-pilier">
                <Compass size={22} color="var(--gold)" />
                <span>Cadre Panoramique</span>
              </div>
              <div className="experience-pilier">
                <Sparkles size={22} color="var(--gold)" />
                <span>Bien-être &amp; Spa</span>
              </div>
              <div className="experience-pilier">
                <Calendar size={22} color="var(--gold)" />
                <span>Événements Privés</span>
              </div>
              <div className="experience-pilier">
                <Coffee size={22} color="var(--gold)" />
                <span>Offres Exclusives</span>
              </div>
            </div>
            {etablissement && (
              <div style={{ marginTop: "1.5rem", display: "flex", gap: "1rem", flexWrap: "wrap", fontSize: "0.85rem", color: "rgba(255,255,255,0.82)" }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                  <MapPin size={15} color="var(--gold)" /> {etablissement.adresse}
                </span>
                {etablissement.telephone && (
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                    <Phone size={15} color="var(--gold)" /> {etablissement.telephone}
                  </span>
                )}
                <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                  <Clock size={15} color="var(--gold)" /> Arrivée {etablissement.heure_arrivee_defaut} · Départ {etablissement.heure_depart_defaut}
                </span>
              </div>
            )}
          </div>

          <div className="offre-carte">
            <h3 style={{ margin: "0 0 0.4rem", fontSize: "1.6rem", color: "#fff" }}>
              Recevez nos Offres Exclusives
            </h3>
            <p style={{ margin: 0, fontSize: "0.88rem", color: "rgba(255,255,255,0.82)" }}>
              Soyez informé en priorité de nos séjours spéciaux, dîners gastronomiques et tarifs préférentiels.
            </p>
            {offreEnvoyee ? (
              <div className="alerte alerte-succes" style={{ marginTop: "1rem", marginBottom: 0 }}>
                Merci ! Votre inscription aux offres exclusives est enregistrée.
              </div>
            ) : (
              <form onSubmit={soumettreOffre} className="offre-form">
                <input
                  type="email"
                  placeholder="Entrez votre courriel"
                  value={emailOffre}
                  onChange={(e) => setEmailOffre(e.target.value)}
                  required
                />
                <button type="submit" aria-label="S'inscrire aux offres">
                  <ArrowRight size={18} />
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {chargement && (
        <div className="conteneur" style={{ padding: "1rem 1.25rem", textAlign: "center", color: "var(--text-muted)" }}>
          Chargement des informations de l'établissement...
        </div>
      )}
    </>
  );
}
