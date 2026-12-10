"""Routeur principal de l'API v1 (/api/v1)."""

from fastapi import APIRouter

from app.api.v1.admin import (
    audit,
    chambres,
    clients,
    entreprises,
    etablissements,
    facturation,
    finances,
    operations,
    paiements,
    rapports,
    reception,
    reservations,
    utilisateurs,
)
from app.api.v1.auth import routes as auth_routes
from app.api.v1.public import routes as public_routes

routeur_v1 = APIRouter(prefix="/api/v1")

routeur_v1.include_router(public_routes.routeur)
routeur_v1.include_router(auth_routes.routeur)
routeur_v1.include_router(entreprises.routeur)
routeur_v1.include_router(etablissements.routeur)
routeur_v1.include_router(utilisateurs.routeur)
routeur_v1.include_router(utilisateurs.routeur_etablissement)
routeur_v1.include_router(chambres.routeur)
routeur_v1.include_router(clients.routeur)
routeur_v1.include_router(reservations.routeur)
routeur_v1.include_router(reception.routeur)
routeur_v1.include_router(facturation.routeur)
routeur_v1.include_router(paiements.routeur)
routeur_v1.include_router(finances.routeur)
routeur_v1.include_router(operations.routeur)
routeur_v1.include_router(rapports.routeur)
routeur_v1.include_router(audit.routeur)
routeur_v1.include_router(audit.routeur_etablissement)
