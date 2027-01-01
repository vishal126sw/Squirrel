"""Pydantic v2 schemas for Saved Items."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, HttpUrl

ItemSourceType = Literal["instagram_reel", "web"]


class SaveItemRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    url: HttpUrl
    source_type: ItemSourceType
    title: str | None = Field(default=None, max_length=300)
    notes: str | None = Field(default=None, max_length=4000)
    tags: list[str] = Field(default_factory=list, max_length=30)
    is_read: bool = False
    list_id: str | None = Field(default=None, min_length=1, max_length=128)
    properties: dict[str, Any] = Field(default_factory=dict)


class UpdateItemRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, max_length=300)
    notes: str | None = Field(default=None, max_length=4000)
    tags: list[str] | None = Field(default=None, max_length=30)
    is_read: bool | None = None
    list_id: str | None = Field(default=None, min_length=1, max_length=128)
    properties: dict[str, Any] | None = None


class SavedItemRecord(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    url: str
    source_type: ItemSourceType
    title: str | None = None
    notes: str | None = None
    tags: list[str] = Field(default_factory=list)
    is_read: bool
    list_ids: list[str] = Field(default_factory=list)
    properties: dict[str, Any] = Field(default_factory=dict)
    is_deleted: bool
    created_at: datetime
    updated_at: datetime


class ListItemsResponse(BaseModel):
    items: list[SavedItemRecord]
    next_cursor: str | None = None


class DeleteItemResponse(BaseModel):
    id: str
    is_deleted: Literal[True] = True
    updated_at: datetime
