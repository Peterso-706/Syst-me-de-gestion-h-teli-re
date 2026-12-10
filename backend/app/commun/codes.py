"""Génération séquentielle des codes métier."""

from collections.abc import Callable
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.base_donnees.modeles.hebergement import Chambre
from app.base_donnees.modeles.organisation import CompteurSequence, Entreprise, Etablissement


def prochain_numero_sequence(
    db: Session,
    *,
    nom: str,
    id_etablissement: UUID | None = None,
    id_entreprise: UUID | None = None,
    periode: str | None = None,
    premier: int = 1,
) -> int:
    if (id_etablissement is None) == (id_entreprise is None):
        raise ValueError("Une portée d'établissement ou d'entreprise doit être fournie.")

    if id_etablissement is not None:
        existe = db.scalar(
            select(Etablissement.id)
            .where(Etablissement.id == id_etablissement)
            .with_for_update()
        )
        portee = f"etablissement:{id_etablissement}"
    else:
        existe = db.scalar(
            select(Entreprise.id)
            .where(Entreprise.id == id_entreprise)
            .with_for_update()
        )
        portee = f"entreprise:{id_entreprise}"

    if existe is None:
        raise ValueError("La portée de génération du code est introuvable.")

    cle = f"{portee}:{nom}:{periode or ''}"
    compteur = db.scalar(
        select(CompteurSequence)
        .where(CompteurSequence.cle == cle)
        .with_for_update()
    )
    if compteur is None:
        compteur = CompteurSequence(cle=cle, dernier_numero=premier - 1)
        db.add(compteur)
        db.flush()

    compteur.dernier_numero += 1
    return compteur.dernier_numero


def generer_code_sequentiel(
    db: Session,
    *,
    nom: str,
    prefixe: str,
    existe: Callable[[str], bool],
    id_etablissement: UUID | None = None,
    id_entreprise: UUID | None = None,
    periode: str | None = None,
    largeur: int = 4,
) -> str:
    while True:
        numero = prochain_numero_sequence(
            db,
            nom=nom,
            id_etablissement=id_etablissement,
            id_entreprise=id_entreprise,
            periode=periode,
        )
        code = f"{prefixe}-{numero:0{largeur}d}"
        if not existe(code):
            return code


def prochain_numero_chambre(db: Session, *, id_etablissement: UUID) -> str:
    existe = db.scalar(
        select(Etablissement.id)
        .where(Etablissement.id == id_etablissement)
        .with_for_update()
    )
    if existe is None:
        raise ValueError("L'établissement est introuvable.")

    cle = f"etablissement:{id_etablissement}:numero_chambre:"
    compteur = db.scalar(
        select(CompteurSequence)
        .where(CompteurSequence.cle == cle)
        .with_for_update()
    )
    if compteur is None:
        numeros_existants = db.scalars(
            select(Chambre.numero).where(Chambre.id_etablissement == id_etablissement)
        ).all()
        plus_grand_numero = max(
            (int(numero) for numero in numeros_existants if numero.isdecimal()),
            default=0,
        )
        compteur = CompteurSequence(cle=cle, dernier_numero=plus_grand_numero)
        db.add(compteur)
        db.flush()

    while True:
        compteur.dernier_numero += 1
        numero = str(compteur.dernier_numero)
        deja_utilise = db.scalar(
            select(Chambre.id).where(
                Chambre.id_etablissement == id_etablissement,
                Chambre.numero == numero,
            )
        )
        if deja_utilise is None:
            return numero
