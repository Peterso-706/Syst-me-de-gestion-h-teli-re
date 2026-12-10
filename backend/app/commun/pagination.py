"""Pagination serveur et tri contrôlé par liste blanche (API-006, API-007)."""

from typing import Generic, TypeVar

from pydantic import BaseModel, Field

from app.commun.exceptions import ErreurValidation

T = TypeVar("T")

TAILLE_PAGE_DEFAUT = 20
TAILLE_PAGE_MAX = 100


class ParametresPagination(BaseModel):
    page: int = Field(default=1, ge=1, description="Numéro de page (à partir de 1)")
    taille: int = Field(default=TAILLE_PAGE_DEFAUT, ge=1, le=TAILLE_PAGE_MAX, description="Nombre d'éléments par page")

    @property
    def decalage(self) -> int:
        return (self.page - 1) * self.taille


class ReponsePaginee(BaseModel, Generic[T]):
    elements: list[T]
    total: int
    page: int
    taille: int
    total_pages: int


def construire_reponse_paginee(
    elements: list[T],
    total: int,
    page: int,
    taille: int,
) -> ReponsePaginee[T]:
    total_pages = (total + taille - 1) // taille if taille > 0 else 1
    return ReponsePaginee(
        elements=elements,
        total=total,
        page=page,
        taille=taille,
        total_pages=max(1, total_pages),
    )


def valider_tri(tri_par: str | None, ordre: str, champs_autorises: set[str], defaut: str) -> tuple[str, str]:
    """Valide que le champ de tri appartient à la liste blanche autorisée (API-007)."""
    champ = tri_par or defaut
    if champ not in champs_autorises:
        raise ErreurValidation(
            f"Le champ de tri '{champ}' n'est pas autorisé.",
            details={"champs_autorises": sorted(champs_autorises)},
        )
    direction = ordre.lower() if ordre else "desc"
    if direction not in {"asc", "desc"}:
        raise ErreurValidation("L'ordre de tri doit être 'asc' ou 'desc'.")
    return champ, direction
