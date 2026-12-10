"""Base commune des schémas de requête API."""

from typing import Annotated, TypeAlias

from pydantic import BaseModel, ConfigDict, Field


class SchemaEntree(BaseModel):
    model_config = ConfigDict(extra="forbid", str_max_length=10_000)


Telephone: TypeAlias = Annotated[
    str,
    Field(
        min_length=7,
        max_length=50,
        pattern=r"^\+?[0-9][0-9\s().-]*$",
    ),
]
