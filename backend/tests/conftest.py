"""Fixtures partagées pour la suite de tests automatisés sur PostgreSQL 18."""

import os
import sys
from collections.abc import Generator
from contextlib import asynccontextmanager

if sys.platform == "win32":
    _pg_bin = r"C:\Program Files\PostgreSQL\18\bin"
    if os.path.isdir(_pg_bin):
        os.environ.setdefault("PSYCOPG_IMPL", "python")
        os.environ["PATH"] = f"{_pg_bin};{os.environ.get('PATH', '')}"
        if hasattr(os, "add_dll_directory"):
            os.add_dll_directory(_pg_bin)

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session, sessionmaker

from app.base_donnees.initialisation import initialiser_roles_et_permissions
from app.base_donnees.modeles import Base
from app.base_donnees.modeles.acces import Affectation, Role, Utilisateur
from app.base_donnees.modeles.organisation import Entreprise, Etablissement
from app.commun.taux_limite import limiteur_debit
from app.configuration.base_donnees import obtenir_session_bd
from app.configuration.parametres import obtenir_parametres
from app.configuration.securite import hacher_mot_de_passe
from app.main import app


@asynccontextmanager
async def _cycle_de_vie_test(_app):
    yield


@pytest.fixture(scope="session")
def moteur_test():
    params = obtenir_parametres()
    test_database_url = params.TEST_DATABASE_URL
    if not test_database_url:
        test_database_url = f"{params.DATABASE_URL.rsplit('/', 1)[0]}/sgh_test_db"
    moteur = create_engine(test_database_url, future=True)
    Base.metadata.drop_all(bind=moteur)
    Base.metadata.create_all(bind=moteur)
    yield moteur
    Base.metadata.drop_all(bind=moteur)
    moteur.dispose()


@pytest.fixture()
def db(moteur_test) -> Generator[Session, None, None]:
    SessionTest = sessionmaker(bind=moteur_test, autocommit=False, autoflush=False, expire_on_commit=False)
    session = SessionTest()
    # Nettoyage complet entre chaque test pour garantir l'isolation
    for table in reversed(Base.metadata.sorted_tables):
        session.execute(text(f'TRUNCATE TABLE "{table.name}" RESTART IDENTITY CASCADE'))
    session.commit()
    initialiser_roles_et_permissions(session)
    limiteur_debit.reinitialiser()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture()
def client(db: Session) -> Generator[TestClient, None, None]:
    def _override_db():
        try:
            yield db
        finally:
            pass

    cycle_de_vie_original = app.router.lifespan_context
    app.router.lifespan_context = _cycle_de_vie_test
    app.dependency_overrides[obtenir_session_bd] = _override_db
    try:
        with TestClient(app) as tc:
            yield tc
    finally:
        app.router.lifespan_context = cycle_de_vie_original
        app.dependency_overrides.clear()


@pytest.fixture()
def donnees_base(db: Session) -> dict:
    """Crée 1 entreprise, 2 établissements (A et B), 1 propriétaire et 1 directeur affecté uniquement à A."""
    from sqlalchemy import select

    ent = Entreprise(
        raison_sociale="Groupe Hôtelier Test S.A.",
        nom_commercial="GHT",
        devise_defaut="HTG",
        statut="ACTIF",
    )
    db.add(ent)
    db.flush()

    etab_a = Etablissement(
        id_entreprise=ent.id,
        code="HOTELA",
        nom="Hôtel Port-au-Prince",
        adresse="Rue Capois 12",
        ville="Port-au-Prince",
        statut="ACTIF",
        publie=True,
    )
    etab_b = Etablissement(
        id_entreprise=ent.id,
        code="HOTELB",
        nom="Hôtel Cap-Haïtien",
        adresse="Boulevard du Front de Mer",
        ville="Cap-Haïtien",
        statut="ACTIF",
        publie=True,
    )
    db.add_all([etab_a, etab_b])
    db.flush()

    proprio = Utilisateur(
        id_entreprise=ent.id,
        email="proprio@test.ht",
        nom="Jean",
        prenom="Marc",
        mot_de_passe_hache=hacher_mot_de_passe("MotDePasseRobuste123!"),
        statut="ACTIF",
    )
    dir_a = Utilisateur(
        id_entreprise=ent.id,
        email="dir.a@test.ht",
        nom="Pierre",
        prenom="Paul",
        mot_de_passe_hache=hacher_mot_de_passe("MotDePasseRobuste123!"),
        statut="ACTIF",
    )
    recep_a = Utilisateur(
        id_entreprise=ent.id,
        email="recep.a@test.ht",
        nom="Joseph",
        prenom="Marie",
        mot_de_passe_hache=hacher_mot_de_passe("MotDePasseRobuste123!"),
        statut="ACTIF",
    )
    caissier_a = Utilisateur(
        id_entreprise=ent.id,
        email="caissier.a@test.ht",
        nom="Louis",
        prenom="Claire",
        mot_de_passe_hache=hacher_mot_de_passe("MotDePasseRobuste123!"),
        statut="ACTIF",
    )
    db.add_all([proprio, dir_a, recep_a, caissier_a])
    db.flush()

    role_prop = db.scalar(select(Role).where(Role.code == "PROPRIETAIRE"))
    role_dir = db.scalar(select(Role).where(Role.code == "DIRECTEUR_HOTEL"))
    role_recep = db.scalar(select(Role).where(Role.code == "RECEPTIONNISTE"))
    role_caisse = db.scalar(select(Role).where(Role.code == "COMPTABLE_CAISSIER"))

    db.add_all([
        Affectation(id_utilisateur=proprio.id, id_role=role_prop.id, id_etablissement=None, actif=True),
        Affectation(id_utilisateur=dir_a.id, id_role=role_dir.id, id_etablissement=etab_a.id, actif=True),
        Affectation(id_utilisateur=recep_a.id, id_role=role_recep.id, id_etablissement=etab_a.id, actif=True),
        Affectation(id_utilisateur=caissier_a.id, id_role=role_caisse.id, id_etablissement=etab_a.id, actif=True),
    ])
    db.commit()

    return {
        "entreprise": ent,
        "etab_a": etab_a,
        "etab_b": etab_b,
        "proprio": proprio,
        "dir_a": dir_a,
        "recep_a": recep_a,
        "caissier_a": caissier_a,
    }


def connecter(client: TestClient, email: str, mot_de_passe: str = "MotDePasseRobuste123!") -> dict[str, str]:
    resp = client.post("/api/v1/auth/connexion", json={"email": email, "mot_de_passe": mot_de_passe})
    assert resp.status_code == 200, resp.text
    jeton = resp.json()["jeton_acces"]
    return {"Authorization": f"Bearer {jeton}"}
