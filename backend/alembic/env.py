"""Configuration Alembic pour les migrations PostgreSQL 18 (CT-04, DAC §15.1)."""

import os
import sys
from logging.config import fileConfig

if sys.platform == "win32":
    _pg_bin = r"C:\Program Files\PostgreSQL\18\bin"
    if os.path.isdir(_pg_bin):
        os.environ.setdefault("PSYCOPG_IMPL", "python")
        os.environ["PATH"] = f"{_pg_bin};{os.environ.get('PATH', '')}"
        if hasattr(os, "add_dll_directory"):
            os.add_dll_directory(_pg_bin)

from alembic import context
from sqlalchemy import engine_from_config, pool

from app.base_donnees.modeles import Base
from app.configuration.parametres import obtenir_parametres

config = context.config
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

parametres = obtenir_parametres()
config.set_main_option("sqlalchemy.url", parametres.DATABASE_URL)

target_metadata = Base.metadata


def run_migrations_offline() -> None:
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )
    with connectable.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata)
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
