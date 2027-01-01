"""Pydantic v2 schemas for Folders and Lists (Collections)."""

from __future__ import annotations

import re
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

CollectionNodeType = Literal["folder", "list"]
_SAFE_DATA_IMAGE_RE = re.compile(
    r"^data:image/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$"
)


def _validate_icon_token(value: str | None) -> str | None:
    if value is None:
        return None
    stripped = value.strip()
    if not stripped:
        return None
    if stripped.startswith("data:") and not _SAFE_DATA_IMAGE_RE.match(stripped):
        raise ValueError(
            "Custom icon must be a base64 PNG, JPEG, WebP, or GIF data URL."
        )
    return stripped


class CreateListRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(..., min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=500)
    color_token: str | None = Field(default=None, max_length=64)
    icon_token: str | None = Field(default=None, max_length=32768)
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

    @field_validator("icon_token")
    @classmethod
    def _check_icon(cls, value: str | None) -> str | None:
        return _validate_icon_token(value)


class UpdateListRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=500)
    color_token: str | None = Field(default=None, max_length=64)
    icon_token: str | None = Field(default=None, max_length=32768)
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

    @field_validator("icon_token")
    @classmethod
    def _check_optional_icon(cls, value: str | None) -> str | None:
        return _validate_icon_token(value)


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
