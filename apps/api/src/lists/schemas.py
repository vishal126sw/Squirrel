"""Pydantic v2 schemas for Folders and Lists (Collections)."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

CollectionNodeType = Literal["folder", "list"]


class CreateListRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(..., min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=500)
    color_token: str | None = Field(default=None, max_length=64)
    icon_token: str | None = Field(default=None, max_length=64)
    parent_id: str | None = Field(default=None, min_length=1, max_length=128)
    item_type: CollectionNodeType = "list"
    inherit_parent_properties: bool = False

    @field_validator("name")
    @classmethod
    def _strip_name(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Name cannot be blank.")
        return stripped


class UpdateListRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=500)
    color_token: str | None = Field(default=None, max_length=64)
    icon_token: str | None = Field(default=None, max_length=64)
    parent_id: str | None = Field(default=None, min_length=1, max_length=128)
    inherit_parent_properties: bool | None = None

    @field_validator("name")
    @classmethod
    def _strip_optional_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        if not stripped:
            raise ValueError("Name cannot be blank.")
        return stripped


class ListRecord(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    description: str | None = None
    color_token: str | None = None
    icon_token: str | None = None
    parent_id: str | None = None
    item_type: CollectionNodeType = "list"
    inherit_parent_properties: bool = False
    item_count: int = 0
    is_deleted: bool
    created_at: datetime
    updated_at: datetime


class ListCollectionsResponse(BaseModel):
    lists: list[ListRecord]


class FolderTreeNode(BaseModel):
    id: str
    name: str
    description: str | None = None
    color_token: str | None = None
    icon_token: str | None = None
    parent_id: str | None = None
    item_type: CollectionNodeType
    inherit_parent_properties: bool = False
    direct_item_count: int = 0
    item_count: int = 0
    children: list[FolderTreeNode] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class FolderTreeResponse(BaseModel):
    nodes: list[FolderTreeNode]


class DeleteListResponse(BaseModel):
    id: str
    is_deleted: Literal[True] = True
    updated_at: datetime
