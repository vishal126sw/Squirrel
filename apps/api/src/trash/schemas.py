"""Pydantic v2 schemas for `/v1/trash`."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

TrashEntityType = Literal["stash", "collection"]


class TrashItem(BaseModel):
    id: str
    name: str
    entity_type: TrashEntityType
    parent_id: str | None = None
    icon_token: str | None = None
    deleted_at: datetime


class TrashListResponse(BaseModel):
    items: list[TrashItem]


class RestoreTrashTarget(BaseModel):
    entity_type: TrashEntityType
    id: str = Field(..., min_length=1, max_length=128)


class RestoreTrashRequest(BaseModel):
    items: list[RestoreTrashTarget] = Field(..., min_length=1, max_length=200)


class RestoredTrashItem(BaseModel):
    id: str
    name: str
    entity_type: TrashEntityType
    parent_id: str | None = None
    restored_to_root: bool


class RestoreTrashResponse(BaseModel):
    restored: list[RestoredTrashItem]
    not_found: list[str]
