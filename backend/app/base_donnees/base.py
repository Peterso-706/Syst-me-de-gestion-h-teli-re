"""Classes de base SQLAlchemy 2.0 et mixins transversaux (DAC §8.1)."""

import uuid
from datetime import datetime, timezone

from sqlalchemy import DateTime, Integer, Uuid, func
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


def utc_maintenant() -> datetime:
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    """Base déclarative commune à tous les modèles."""
    pass


class MixinIdentifiant:
    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )


class MixinHorodatage:
    cree_le: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        default=utc_maintenant,
    )
    modifie_le: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        default=utc_maintenant,
        onupdate=utc_maintenant,
    )


class MixinAttribution:
    cree_par: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True), nullable=True)
    modifie_par: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True), nullable=True)


class MixinVersion:
    version_ligne: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
