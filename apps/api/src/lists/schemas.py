"""Pydantic v2 schemas for Lists (Collections)."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class CreateListRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(..., min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=500)
    color_token: str | None = Field(default=None, max_length=64)
    icon_token: str | None = Field(default=None, max_length=64)

    @field_validator("name")
    @classmethod
    def _strip_name(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("List name cannot be blank.")
        return stripped


class UpdateListRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=500)
    color_token: str | None = Field(default=None, max_length=64)
    icon_token: str | None = Field(default=None, max_length=64)

    @field_validator("name")
    @classmethod
    def _strip_optional_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        if not stripped:
            raise ValueError("List name cannot be blank.")
        return stripped


class ListRecord(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    description: str | None = None
    color_token: str | None = None
    icon_token: str | None = None
    item_count: int = 0
    is_deleted: bool
    created_at: datetime
    updated_at: datetime


class ListCollectionsResponse(BaseModel):
    lists: list[ListRecord]


class DeleteListResponse(BaseModel):
    id: str
    is_deleted: Literal[True] = True
    updated_at: datetime
