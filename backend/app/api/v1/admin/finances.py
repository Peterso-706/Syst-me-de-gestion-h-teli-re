"""Routes d'administration des caisses, clôtures et dépenses (/api/v1/admin/etablissements/{id_etablissement}/finances)."""

from pathlib import Path
from uuid import UUID

from fastapi import APIRouter, Depends, File, Response, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.base_donnees.modeles.finances import Caisse, ClotureCaisse, Depense, MouvementCaisse
from app.base_donnees.modeles.gouvernance import PieceJustificative
from app.base_donnees.modeles.organisation import Etablissement
from app.commun.contexte import ContexteUtilisateur
from app.commun.exceptions import ErreurRessourceIntrouvable
from app.commun.permissions import exiger_permission_etablissement
from app.configuration.base_donnees import obtenir_session_bd
from app.domaines.finances import service
from app.domaines.finances.schemas import (
    CaisseCreation,
    CaisseLecture,
    ClotureCaisseLecture,
    ClotureCaisseRequete,
    DepenseCreation,
    DepenseLecture,
    MouvementCaisseCreation,
    MouvementCaisseLecture,
    OuvertureCaisseRequete,
)
from app.services_externes.stockage import sauvegarder_piece_justificative

routeur = APIRouter(
    prefix="/admin/etablissements/{id_etablissement}/finances",
    tags=["Administration — Finances & Caisses"],
)


@routeur.get("/caisses", response_model=list[CaisseLecture])
def lister_caisses(
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("caisse.lire")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    _, etab = acces
    return list(
        db.scalars(select(Caisse).where(Caisse.id_etablissement == etab.id).order_by(Caisse.code)).all()
    )


@routeur.post("/caisses", response_model=CaisseLecture, status_code=status.HTTP_201_CREATED)
def creer_caisse(
    donnees: CaisseCreation,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("caisse.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service.creer_caisse(db, etab=etab, donnees=donnees, ctx=ctx)


@routeur.post("/caisses/{id_caisse}/ouvrir", response_model=CaisseLecture)
def ouvrir_caisse(
    id_caisse: UUID,
    donnees: OuvertureCaisseRequete,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("caisse.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service.ouvrir_caisse(db, etab=etab, id_caisse=id_caisse, donnees=donnees, ctx=ctx)


@routeur.post(
    "/caisses/{id_caisse}/mouvements",
    response_model=MouvementCaisseLecture,
    status_code=status.HTTP_201_CREATED,
)
def ajouter_mouvement(
    id_caisse: UUID,
    donnees: MouvementCaisseCreation,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("caisse.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service.enregistrer_mouvement_caisse(
        db, etab=etab, id_caisse=id_caisse, donnees=donnees, ctx=ctx
    )


@routeur.get("/caisses/{id_caisse}/mouvements", response_model=list[MouvementCaisseLecture])
def lister_mouvements(
    id_caisse: UUID,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("caisse.lire")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    _, etab = acces
    return list(
        db.scalars(
            select(MouvementCaisse)
            .where(
                MouvementCaisse.id_etablissement == etab.id,
                MouvementCaisse.id_caisse == id_caisse,
            )
            .order_by(MouvementCaisse.cree_le.desc())
        ).all()
    )


@routeur.post("/caisses/{id_caisse}/cloturer", response_model=ClotureCaisseLecture)
def cloturer_caisse(
    id_caisse: UUID,
    donnees: ClotureCaisseRequete,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("caisse.cloturer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service.cloturer_caisse(db, etab=etab, id_caisse=id_caisse, donnees=donnees, ctx=ctx)


@routeur.post("/clotures/{id_cloture}/valider", response_model=ClotureCaisseLecture)
def valider_cloture(
    id_cloture: UUID,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("caisse.valider_cloture")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service.valider_cloture_caisse(db, etab=etab, id_cloture=id_cloture, ctx=ctx)


@routeur.get("/clotures", response_model=list[ClotureCaisseLecture])
def lister_clotures(
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("caisse.lire")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    _, etab = acces
    return list(
        db.scalars(
            select(ClotureCaisse)
            .where(ClotureCaisse.id_etablissement == etab.id)
            .order_by(ClotureCaisse.soumise_le.desc())
        ).all()
    )


@routeur.get("/depenses", response_model=list[DepenseLecture])
def lister_depenses(
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("depense.lire")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    _, etab = acces
    return list(
        db.scalars(
            select(Depense)
            .where(Depense.id_etablissement == etab.id)
            .order_by(Depense.date_depense.desc())
        ).all()
    )


@routeur.post("/depenses", response_model=DepenseLecture, status_code=status.HTTP_201_CREATED)
def creer_depense(
    donnees: DepenseCreation,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("depense.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
):
    ctx, etab = acces
    return service.enregistrer_depense(db, etab=etab, donnees=donnees, ctx=ctx)


@routeur.post("/pieces-justificatives", status_code=status.HTTP_201_CREATED)
async def televerser_piece_justificative(
    fichier: UploadFile = File(...),
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("depense.gerer")
    ),
    db: Session = Depends(obtenir_session_bd),
) -> dict:
    ctx, etab = acces
    piece = await sauvegarder_piece_justificative(
        db,
        id_etablissement=etab.id,
        fichier=fichier,
        id_utilisateur=ctx.utilisateur.id,
    )
    db.commit()
    return {
        "id": str(piece.id),
        "nom_original": piece.nom_original,
        "type_mime": piece.type_mime,
        "taille_octets": piece.taille_octets,
    }


@routeur.get("/pieces-justificatives/{id_piece}")
def telecharger_piece_justificative(
    id_piece: UUID,
    acces: tuple[ContexteUtilisateur, Etablissement] = Depends(
        exiger_permission_etablissement("depense.lire")
    ),
    db: Session = Depends(obtenir_session_bd),
) -> Response:
    _, etab = acces
    piece = db.get(PieceJustificative, id_piece)
    if not piece or piece.id_etablissement != etab.id:
        raise ErreurRessourceIntrouvable("Pièce justificative introuvable.")
    chemin = Path(piece.chemin_stockage_prive)
    if not chemin.is_file():
        raise ErreurRessourceIntrouvable("Fichier introuvable sur le stockage.")
    return Response(
        content=chemin.read_bytes(),
        media_type=piece.type_mime,
        headers={"Content-Disposition": f'attachment; filename="{piece.nom_original}"'},
    )
