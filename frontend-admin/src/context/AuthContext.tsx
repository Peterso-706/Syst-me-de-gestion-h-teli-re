import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  apiRequete,
  effacerJetons,
  Etablissement,
  obtenirJetonAcces,
  ProfilUtilisateur,
  sauvegarderJetons,
} from "../api/client";

interface ContexteAuth {
  profil: ProfilUtilisateur | null;
  etablissements: Etablissement[];
  etablissementActif: Etablissement | null;
  chargement: boolean;
  estCentral: boolean;
  aRole: (...codes: string[]) => boolean;
  aPermission: (...codes: string[]) => boolean;
  aPermissionCentrale: (code: string) => boolean;
  connecter: (
    email: string,
    motDePasse: string,
    codeMfa?: string
  ) => Promise<void>;
  deconnecter: () => Promise<void>;
  rafraichirContexte: () => Promise<void>;
}

const AuthContext = createContext<ContexteAuth | undefined>(undefined);

const ROLES_CENTRAUX = new Set([
  "SUPER_ADMIN",
  "PROPRIETAIRE",
  "DIRECTION_GENERALE",
]);

export function FournisseurAuth({ children }: { children: ReactNode }) {
  const [profil, setProfil] = useState<ProfilUtilisateur | null>(null);
  const [etablissements, setEtablissements] = useState<Etablissement[]>([]);
  const [idEtabActif, setIdEtabActif] = useState<string>("");
  const [chargement, setChargement] = useState(true);

  /* ✅ Évite les fuites mémoire : annule les requêtes obsolètes */
  const requeteRef = useRef<AbortController | null>(null);

  const rafraichirContexte = useCallback(async () => {
    /* Annule la requête précédente si toujours en cours */
    requeteRef.current?.abort();
    const control = new AbortController();
    requeteRef.current = control;

    if (!obtenirJetonAcces()) {
      setProfil(null);
      setEtablissements([]);
      setIdEtabActif("");
      setChargement(false);
      return;
    }

    try {
      const moi = await apiRequete<ProfilUtilisateur>("/auth/moi");
      if (control.signal.aborted) return;
      setProfil(moi);

      const etabs = await apiRequete<Etablissement[]>("/admin/etablissements");
      if (control.signal.aborted) return;
      setEtablissements(etabs);

      setIdEtabActif((precedent) => {
        if (precedent && etabs.some((e) => e.id === precedent))
          return precedent;
        return etabs[0]?.id || "";
      });
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      if (control.signal.aborted) return;
      effacerJetons();
      setProfil(null);
      setEtablissements([]);
      setIdEtabActif("");
    } finally {
      if (!control.signal.aborted) setChargement(false);
    }
  }, []);

  useEffect(() => {
    rafraichirContexte();
    return () => {
      /* Nettoyage au démontage */
      requeteRef.current?.abort();
    };
  }, [rafraichirContexte]);

  async function connecter(
    email: string,
    motDePasse: string,
    codeMfa?: string
  ) {
    const res = await apiRequete<{
      jeton_acces: string;
      jeton_renouvellement: string;
    }>("/auth/connexion", {
      method: "POST",
      body: JSON.stringify({
        email,
        mot_de_passe: motDePasse,
        code_mfa: codeMfa || undefined,
      }),
    });
    sauvegarderJetons(res.jeton_acces, res.jeton_renouvellement);
    setChargement(true);
    await rafraichirContexte();
  }

  async function deconnecter() {
    try {
      await apiRequete("/auth/deconnexion", { method: "POST" });
    } catch {
      /* ignorer */
    } finally {
      effacerJetons();
      setProfil(null);
      setEtablissements([]);
      setIdEtabActif("");
    }
  }

  const estCentral = Boolean(
    profil &&
      (profil.est_super_admin ||
        profil.roles.some((r) => ROLES_CENTRAUX.has(r)))
  );

  function aRole(...codes: string[]): boolean {
    if (!profil) return false;
    if (profil.est_super_admin || profil.roles.includes("PROPRIETAIRE"))
      return true;
    return codes.some((c) => profil.roles.includes(c));
  }

  const etablissementActif =
    etablissements.find((e) => e.id === idEtabActif) ||
    etablissements[0] ||
    null;

  function aPermissionCentrale(code: string): boolean {
    if (!profil) return false;
    if (profil.est_super_admin) return true;
    return (profil.permissions_centrales || []).includes(code);
  }

  function aPermission(...codes: string[]): boolean {
    if (!profil) return false;
    if (profil.est_super_admin) return true;
    const permsCentrales = profil.permissions_centrales || [];
    const permsLocales = etablissementActif
      ? profil.permissions_par_etablissement?.[etablissementActif.id] || []
      : [];
    return codes.some(
      (c) => permsCentrales.includes(c) || permsLocales.includes(c)
    );
  }

  return (
    <AuthContext.Provider
      value={{
        profil,
        etablissements,
        etablissementActif,
        chargement,
        estCentral,
        aRole,
        aPermission,
        aPermissionCentrale,
        connecter,
        deconnecter,
        rafraichirContexte,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function utiliserAuth(): ContexteAuth {
  const ctx = useContext(AuthContext);
  if (!ctx)
    throw new Error("utiliserAuth doit être utilisé dans FournisseurAuth.");
  return ctx;
}