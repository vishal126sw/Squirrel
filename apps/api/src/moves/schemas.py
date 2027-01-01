"""Pydantic v2 schemas for `/v1/moves/preview` and `/v1/moves/commit`."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

from src.properties.schemas import EffectivePropertyRecord

MoveInheritanceStrategy = Literal["merge", "drop_old", "detach_inheritance"]
MoveCollisionResolution = Literal["keep_existing", "adopt_target"]


class MovePreviewRequest(BaseModel):
    item_ids: list[str] = Field(..., min_length=1, max_length=200)
    target_parent_id: str | None = Field(default=None, min_length=1, max_length=128)


class MovePreviewItem(BaseModel):
    id: str
    name: str
    item_type: Literal["folder", "list"]
    own_trait_count: int
    descendant_count: int


class MoveTraitCollision(BaseModel):
    key: str
    existing_label: str
    existing_type: str
    target_label: str
    target_type: str
    type_mismatch: bool


class MovePreviewResponse(BaseModel):
    requires_confirmation: bool
    circular_error: str | None = None
    target_name: str | None = None
    incoming_traits: list[EffectivePropertyRecord]
    affected_items: list[MovePreviewItem]
    collisions: list[MoveTraitCollision]
    total_affected_descendants: int


class MoveCommitRequest(BaseModel):
    item_ids: list[str] = Field(..., min_length=1, max_length=200)
    target_parent_id: str | None = Field(default=None, min_length=1, max_length=128)
    strategy: MoveInheritanceStrategy
    resolve_collisions: MoveCollisionResolution = "keep_existing"


class MoveCommitResponse(BaseModel):
    moved_ids: list[str]
    target_parent_id: str | None = None
    strategy: MoveInheritanceStrategy
    dropped_trait_count: int
