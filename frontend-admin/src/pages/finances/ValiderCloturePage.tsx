import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Check } from "lucide-react";
import { apiRequete } from "../../api/client";
import { utiliserAuth } from "../../context/AuthContext";
import { PageHeader } from "../../components/PageHeader";
import { ConfirmationAction } from "../../components/ConfirmationAction";
import { BanniereErreur } from "../../components/Etats";

export function ValiderCloturePage() {
  const { id } = useParams<{ id: string }>();
  const { etablissementActif } = utiliserAuth();
  const navigate = useNavigate();

  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function confirmer() {
    if (!etablissementActif || !id) return;
    setEnCours(true);
    setErreur(null);
    try {
      await apiRequete(
        `/admin/etablissements/${etablissementActif.id}/finances/clotures/${id}/valider`,
        { method: "POST" }
      );
      navigate("/finances?onglet=caisses", {
        state: { message: "Clôture validée avec succès." },
      });
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div>
      <PageHeader
        titre="Valider la clôture de caisse"
        description={`Clôtures · ${etablissementActif?.nom || ""}`}
        icone={<Check />}
        retourVers="/finances?onglet=caisses"
        retourLibelle="Retour aux caisses"
        filAriane={[
          { label: "Finances", to: "/finances?onglet=caisses" },
          { label: "Valider clôture" },
        ]}
      />

      <BanniereErreur message={erreur} />

      <ConfirmationAction
        titre="Confirmer la validation de cette clôture"
        description="Une fois validée, la clôture de caisse est définitivement approuvée dans les journaux comptables. Cette action est irréversible."
        libelleConfirmer="Valider la clôture"
        retourVers="/finances?onglet=caisses"
        libelleAnnuler="Retour sans valider"
        enCours={enCours}
        danger={false}
        onConfirmer={confirmer}
      />
    </div>
  );
}