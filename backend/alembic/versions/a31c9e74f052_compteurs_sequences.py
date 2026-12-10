"""Ajoute les compteurs séquentiels des codes métier."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a31c9e74f052"
down_revision: Union[str, None] = "56ced5e53f75"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "compteurs_sequences",
        sa.Column("cle", sa.String(length=200), nullable=False),
        sa.Column("dernier_numero", sa.Integer(), nullable=False),
        sa.PrimaryKeyConstraint("cle"),
    )


def downgrade() -> None:
    op.drop_table("compteurs_sequences")
