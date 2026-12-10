"""Point d'entrée principal FastAPI — Système de gestion hôtelière (SEL-GH-001 / DAC-GH-001)."""

import asyncio
import uuid
from contextlib import asynccontextmanager

from alembic import command
from alembic.config import Config
from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.api.v1.routeur import routeur_v1
from app.commun.exceptions import enregistrer_gestionnaires_erreurs
from app.commun.reponses import ReponseSante
from app.configuration.base_donnees import SessionLocale
from app.configuration.journalisation import configurer_journalisation, correlation_id_ctx
from app.configuration.parametres import obtenir_parametres
from app.taches.planificateur import boucle_expiration_reservations
from app.base_donnees.amorce import amorcer


@asynccontextmanager
async def cycle_de_vie(_: FastAPI):
    configurer_journalisation()
    params = obtenir_parametres()
    alembic_config = Config("alembic.ini")
    alembic_config.set_main_option("sqlalchemy.url", params.DATABASE_URL)
    command.upgrade(alembic_config, "head")
    if params.SUPER_ADMIN_MOT_DE_PASSE:
        amorcer(
            raison_sociale="Groupe Hôtelier d'Haïti S.A.",
            email_admin=params.SUPER_ADMIN_EMAIL,
            mot_de_passe_admin=params.SUPER_ADMIN_MOT_DE_PASSE,
            nom_admin=params.SUPER_ADMIN_NOM,
            prenom_admin=params.SUPER_ADMIN_PRENOM,
        )
    tache_expiration = asyncio.create_task(boucle_expiration_reservations(60))
    try:
        yield
    finally:
        tache_expiration.cancel()


def creer_application() -> FastAPI:
    params = obtenir_parametres()
    app = FastAPI(
        title=params.APP_NOM,
        version=params.APP_VERSION,
        description="API REST multi-établissements — Devise HTG — Langue française",
        docs_url="/docs" if params.ENVIRONNEMENT != "production" else None,
        redoc_url="/redoc" if params.ENVIRONNEMENT != "production" else None,
        lifespan=cycle_de_vie,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=params.liste_origins_cors,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.middleware("http")
    async def middleware_correlation_et_securite(request: Request, call_next) -> Response:
        id_corr = request.headers.get("X-Correlation-Id") or str(uuid.uuid4())
        jeton_ctx = correlation_id_ctx.set(id_corr)
        try:
            reponse: Response = await call_next(request)
            reponse.headers["X-Correlation-Id"] = id_corr
            reponse.headers["X-Content-Type-Options"] = "nosniff"
            reponse.headers["X-Frame-Options"] = "DENY"
            reponse.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
            return reponse
        finally:
            correlation_id_ctx.reset(jeton_ctx)

    enregistrer_gestionnaires_erreurs(app)
    app.include_router(routeur_v1)

    @app.get("/sante", response_model=ReponseSante, tags=["Système"])
    def verifier_sante() -> ReponseSante:
        etat_bd = "ok"
        try:
            with SessionLocale() as db:
                db.execute(text("SELECT 1"))
        except Exception:
            etat_bd = "erreur"
        return ReponseSante(
            statut="ok" if etat_bd == "ok" else "degrade",
            service=params.APP_NOM,
            version=params.APP_VERSION,
            base_donnees=etat_bd,
        )

    return app


app = creer_application()
