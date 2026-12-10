"""Script d'amorçage initial : crée les rôles/permissions et le premier super-administrateur."""

import argparse
from sqlalchemy import select

from app.base_donnees.initialisation import initialiser_roles_et_permissions
from app.base_donnees.modeles.acces import Affectation, Role, Utilisateur
from app.base_donnees.modeles.organisation import Entreprise
from app.configuration.base_donnees import SessionLocale
from app.configuration.securite import hacher_mot_de_passe


def amorcer(
    *,
    raison_sociale: str,
    email_admin: str,
    mot_de_passe_admin: str,
    nom_admin: str,
    prenom_admin: str,
) -> None:
    with SessionLocale() as db:
        initialiser_roles_et_permissions(db)

        entreprise = db.scalar(select(Entreprise).where(Entreprise.raison_sociale == raison_sociale))
        if not entreprise:
            entreprise = Entreprise(
                raison_sociale=raison_sociale,
                nom_commercial=raison_sociale,
                devise_defaut="HTG",
                statut="ACTIF",
            )
            db.add(entreprise)
            db.flush()

        utilisateur = db.scalar(select(Utilisateur).where(Utilisateur.email == email_admin.lower()))
        if not utilisateur:
            utilisateur = Utilisateur(
                id_entreprise=entreprise.id,
                email=email_admin.lower(),
                nom=nom_admin,
                prenom=prenom_admin,
                mot_de_passe_hache=hacher_mot_de_passe(mot_de_passe_admin),
                statut="ACTIF",
                est_super_admin=True,
            )
            db.add(utilisateur)
            db.flush()
        else:
            utilisateur.nom = nom_admin
            utilisateur.prenom = prenom_admin
            utilisateur.statut = "ACTIF"
            utilisateur.est_super_admin = True

        role_super_admin = db.scalar(select(Role).where(Role.code == "SUPER_ADMIN"))
        if role_super_admin:
            existant = db.scalar(
                select(Affectation).where(
                    Affectation.id_utilisateur == utilisateur.id,
                    Affectation.id_role == role_super_admin.id,
                    Affectation.id_etablissement.is_(None),
                )
            )
            if not existant:
                db.add(
                    Affectation(
                        id_utilisateur=utilisateur.id,
                        id_role=role_super_admin.id,
                        id_etablissement=None,
                        actif=True,
                    )
                )

        role_prop = db.scalar(select(Role).where(Role.code == "PROPRIETAIRE"))
        if role_prop:
            existant = db.scalar(
                select(Affectation).where(
                    Affectation.id_utilisateur == utilisateur.id,
                    Affectation.id_role == role_prop.id,
                    Affectation.id_etablissement.is_(None),
                )
            )
            if not existant:
                db.add(
                    Affectation(
                        id_utilisateur=utilisateur.id,
                        id_role=role_prop.id,
                        id_etablissement=None,
                        actif=True,
                    )
                )

        db.commit()
        print(f"Amorçage terminé : entreprise '{entreprise.raison_sociale}', admin '{utilisateur.email}'.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Amorçage initial de la plateforme SGH")
    parser.add_argument("--entreprise", default="Groupe Hôtelier d'Haïti S.A.")
    parser.add_argument("--email", required=True)
    parser.add_argument("--mot-de-passe", required=True)
    parser.add_argument("--nom", default="Administrateur")
    parser.add_argument("--prenom", default="Principal")
    args = parser.parse_args()
    amorcer(
        raison_sociale=args.entreprise,
        email_admin=args.email,
        mot_de_passe_admin=args.mot_de_passe,
        nom_admin=args.nom,
        prenom_admin=args.prenom,
    )
