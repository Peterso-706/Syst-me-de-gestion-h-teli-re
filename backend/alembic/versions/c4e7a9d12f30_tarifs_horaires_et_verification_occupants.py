"""Ajoute les séjours horaires et la vérification des occupants."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c4e7a9d12f30"
down_revision: Union[str, None] = "a31c9e74f052"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "categories_chambres",
        sa.Column("tarif_base_heure_htg", sa.Numeric(18, 2), nullable=True),
    )
    op.add_column(
        "tarifs",
        sa.Column("prix_heure_htg", sa.Numeric(18, 2), nullable=True),
    )
    op.add_column(
        "reservations",
        sa.Column(
            "mode_sejour",
            sa.String(length=12),
            nullable=False,
            server_default="JOUR",
        ),
    )
    op.add_column(
        "reservations",
        sa.Column("date_heure_arrivee", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column(
        "reservations",
        sa.Column("date_heure_depart", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column(
        "chambres_reservees",
        sa.Column(
            "mode_sejour",
            sa.String(length=12),
            nullable=False,
            server_default="JOUR",
        ),
    )
    op.add_column(
        "chambres_reservees",
        sa.Column("date_heure_arrivee", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column(
        "chambres_reservees",
        sa.Column("date_heure_depart", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column(
        "chambres_reservees",
        sa.Column("tarif_heure_htg", sa.Numeric(18, 2), nullable=True),
    )
    op.add_column(
        "chambres_reservees",
        sa.Column("nb_heures", sa.Integer(), nullable=True),
    )
    op.add_column(
        "occupants",
        sa.Column(
            "est_enfant",
            sa.Boolean(),
            nullable=False,
            server_default=sa.false(),
        ),
    )
    op.add_column(
        "occupants",
        sa.Column(
            "identite_verifiee",
            sa.Boolean(),
            nullable=False,
            server_default=sa.false(),
        ),
    )
    op.alter_column("reservations", "mode_sejour", server_default=None)
    op.alter_column("chambres_reservees", "mode_sejour", server_default=None)
    op.alter_column("occupants", "est_enfant", server_default=None)
    op.alter_column("occupants", "identite_verifiee", server_default=None)


def downgrade() -> None:
    op.drop_column("occupants", "identite_verifiee")
    op.drop_column("occupants", "est_enfant")
    op.drop_column("chambres_reservees", "nb_heures")
    op.drop_column("chambres_reservees", "tarif_heure_htg")
    op.drop_column("chambres_reservees", "date_heure_depart")
    op.drop_column("chambres_reservees", "date_heure_arrivee")
    op.drop_column("chambres_reservees", "mode_sejour")
    op.drop_column("reservations", "date_heure_depart")
    op.drop_column("reservations", "date_heure_arrivee")
    op.drop_column("reservations", "mode_sejour")
    op.drop_column("tarifs", "prix_heure_htg")
    op.drop_column("categories_chambres", "tarif_base_heure_htg")
