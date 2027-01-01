"""Pydantic v2 schemas for dynamic inheritable properties."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

PropertyOwnerType = Literal["folder", "list"]
PropertyType = Literal[
    "text",
    "number",
    "url",
    "select",
    "multi_select",
    "checkbox",
    "date",
]


class CreatePropertyRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    owner_type: PropertyOwnerType
    owner_id: str = Field(..., min_length=1, max_length=128)
    label: str = Field(..., min_length=1, max_length=120)
    key: str | None = Field(default=None, min_length=1, max_length=64)
    type: PropertyType
    options: list[str] = Field(default_factory=list, max_length=100)
    position: int = Field(default=0, ge=0, le=10000)

    @field_validator("label")
    @classmethod
    def _strip_label(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Property label cannot be blank.")
        return stripped


class UpdatePropertyRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    label: str | None = Field(default=None, min_length=1, max_length=120)
    type: PropertyType | None = None
    options: list[str] | None = Field(default=None, max_length=100)
    position: int | None = Field(default=None, ge=0, le=10000)

    @field_validator("label")
    @classmethod
    def _strip_optional_label(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        if not stripped:
            raise ValueError("Property label cannot be blank.")
        return stripped


class PropertyDefinitionRecord(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    owner_type: PropertyOwnerType
    owner_id: str
    key: str
    label: str
    type: PropertyType
    options: list[str] = Field(default_factory=list)
    position: int = 0
    is_deleted: bool
    updated_at: datetime


class EffectivePropertyRecord(PropertyDefinitionRecord):
    inherited: bool
    source_id: str
    source_name: str


class EffectivePropertiesResponse(BaseModel):
    owner_type: PropertyOwnerType
    owner_id: str
    inherit_parent_properties: bool
    properties: list[EffectivePropertyRecord]


class DeletePropertyResponse(BaseModel):
    id: str
    is_deleted: Literal[True] = True
    updated_at: datetime
