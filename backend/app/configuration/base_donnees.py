"""Configuration SQLAlchemy 2.0 et gestion des sessions PostgreSQL 18 (CT-03, CT-04)."""

import os
import sys
from collections.abc import Generator

if sys.platform == "win32":
    _pg_bin = r"C:\Program Files\PostgreSQL\18\bin"
    if os.path.isdir(_pg_bin):
        os.environ.setdefault("PSYCOPG_IMPL", "python")
        os.environ["PATH"] = f"{_pg_bin};{os.environ.get('PATH', '')}"
        if hasattr(os, "add_dll_directory"):
            os.add_dll_directory(_pg_bin)

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.configuration.parametres import obtenir_parametres

_parametres = obtenir_parametres()

moteur = create_engine(
    _parametres.DATABASE_URL,
    pool_pre_ping=True,
    pool_size=10,
    max_overflow=20,
    future=True,
)

SessionLocale = sessionmaker(
    bind=moteur,
    autocommit=False,
    autoflush=False,
    expire_on_commit=False,
    class_=Session,
)


def obtenir_session_bd() -> Generator[Session, None, None]:
    """Dépendance FastAPI fournissant une session SQLAlchemy transactionnelle."""
    db = SessionLocale()
    try:
        yield db
    finally:
        db.close()
