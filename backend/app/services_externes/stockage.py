"""Gestion sécurisée du stockage privé des pièces justificatives (SEL §8, §8.1)."""

import hashlib
import os
import uuid
from pathlib import Path

from fastapi import UploadFile
from sqlalchemy.orm import Session

from app.base_donnees.modeles.gouvernance import PieceJustificative
from app.commun.exceptions import ErreurValidation
from app.configuration.parametres import obtenir_parametres

TYPES_MIME_AUTORISES = {
    "application/pdf",
    "image/jpeg",
    "image/png",
    "image/webp",
}


async def sauvegarder_piece_justificative(
    db: Session,
    *,
    id_etablissement: uuid.UUID,
    fichier: UploadFile,
    id_utilisateur: uuid.UUID,
) -> PieceJustificative:
    """Valide le type MIME, la taille et enregistre le fichier dans l'espace privé."""
    params = obtenir_parametres()
    type_mime = fichier.content_type or "application/octet-stream"
    if type_mime not in TYPES_MIME_AUTORISES:
        raise ErreurValidation(
            "Type de fichier non autorisé. Formats acceptés : PDF, JPEG, PNG, WEBP.",
            details={"type_mime": type_mime},
        )

    contenu = await fichier.read()
    taille = len(contenu)
    if taille == 0:
        raise ErreurValidation("Le fichier téléversé est vide.")
    if taille > params.TAILLE_MAX_FICHIER_OCTETS:
        raise ErreurValidation(
            f"Le fichier dépasse la taille maximale autorisée ({params.TAILLE_MAX_FICHIER_OCTETS} octets)."
        )

    empreinte = hashlib.sha256(contenu).hexdigest()
    nom_original = os.path.basename(fichier.filename or "piece_justificative")
    extension = Path(nom_original).suffix.lower()[:10]
    nom_stockage = f"{uuid.uuid4()}{extension}"

    dossier = Path(params.DOSSIER_PIECES_JUSTIFICATIVES) / str(id_etablissement)
    dossier.mkdir(parents=True, exist_ok=True)
    chemin_complet = dossier / nom_stockage
    chemin_complet.write_bytes(contenu)

    piece = PieceJustificative(
        id_etablissement=id_etablissement,
        nom_original=nom_original[:255],
        type_mime=type_mime,
        taille_octets=taille,
        chemin_stockage_prive=str(chemin_complet),
        empreinte_sha256=empreinte,
        cree_par=id_utilisateur,
    )
    db.add(piece)
    db.flush()
    return piece
