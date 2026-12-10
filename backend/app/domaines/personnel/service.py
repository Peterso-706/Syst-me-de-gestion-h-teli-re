"""Schémas et service du domaine Personnel (EF-OPS-001)."""

from datetime import date
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.base_donnees.modeles.operations import Employe
from app.base_donnees.modeles.organisation import Etablissement
from app.commun.contexte import ContexteUtilisateur
from app.commun.codes import generer_code_sequentiel
from app.commun.exceptions import ErreurRessourceIntrouvable
from app.commun.schemas import SchemaEntree, Telephone


class EmployeCreation(SchemaEntree):
    nom: str = Field(..., min_length=1, max_length=120)
    prenom: str = Field(..., min_length=1, max_length=120)
    poste: str = Field(..., min_length=2, max_length=100)
    departement: str = Field(..., min_length=2, max_length=80)
    telephone: Telephone | None = None
    email: EmailStr | None = None
    date_embauche: date | None = None
    id_utilisateur: UUID | None = None


class EmployeMiseAJour(SchemaEntree):
    nom: str | None = Field(default=None, min_length=1, max_length=120)
    prenom: str | None = Field(default=None, min_length=1, max_length=120)
    poste: str | None = Field(default=None, min_length=2, max_length=100)
    departement: str | None = Field(default=None, min_length=2, max_length=80)
    telephone: Telephone | None = None
    email: EmailStr | None = None
    statut: str | None = Field(default=None, pattern="^(ACTIF|CONGE|INACTIF)$")


class EmployeLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    id_etablissement: UUID
    matricule: str
    nom: str
    prenom: str
    poste: str
    departement: str
    telephone: str | None
    email: str | None
    date_embauche: date | None
    statut: str


def creer_employe(
    db: Session, *, etab: Etablissement, donnees: EmployeCreation, ctx: ContexteUtilisateur
) -> Employe:
    matricule = generer_code_sequentiel(
        db,
        nom="matricule_employe",
        prefixe=f"EMP-{etab.code[:8]}",
        id_etablissement=etab.id,
        existe=lambda valeur: db.scalar(
            select(Employe.id).where(
                Employe.id_etablissement == etab.id,
                Employe.matricule == valeur,
            )
        )
        is not None,
    )
    emp = Employe(
        id_etablissement=etab.id,
        **donnees.model_dump(),
        matricule=matricule,
        cree_par=ctx.utilisateur.id,
        modifie_par=ctx.utilisateur.id,
    )
    db.add(emp)
    db.commit()
    db.refresh(emp)
    return emp


def lister_employes(db: Session, *, id_etablissement: UUID) -> list[Employe]:
    return list(
        db.scalars(
            select(Employe)
            .where(Employe.id_etablissement == id_etablissement)
            .order_by(Employe.nom, Employe.prenom)
        ).all()
    )


def modifier_employe(
    db: Session,
    *,
    etab: Etablissement,
    id_employe: UUID,
    donnees: EmployeMiseAJour,
    ctx: ContexteUtilisateur,
) -> Employe:
    emp = db.get(Employe, id_employe)
    if not emp or emp.id_etablissement != etab.id:
        raise ErreurRessourceIntrouvable("Employé introuvable.")
    for champ, val in donnees.model_dump(exclude_unset=True).items():
        setattr(emp, champ, val)
    emp.modifie_par = ctx.utilisateur.id
    db.commit()
    db.refresh(emp)
    return emp
