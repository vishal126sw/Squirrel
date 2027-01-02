"""Pydantic v2 schemas for `/v1/cleanup` endpoints."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class CleanupBreadcrumb(BaseModel):
    id: str
    name: str
    item_type: Literal["folder", "list"]


class DuplicateCopy(BaseModel):
    id: str
    title: str | None = None
    url: str
    source_type: str
    list_id: str | None = None
    list_name: str | None = None
    breadcrumbs: list[CleanupBreadcrumb]
    created_at: str


class DuplicateGroup(BaseModel):
    normalized_url: str
    scope: Literal["same_collection", "cross_collection"]
    copies: list[DuplicateCopy]


class DuplicatesResponse(BaseModel):
    groups: list[DuplicateGroup]
    total_duplicate_groups: int
    total_extra_copies: int


class DeadLinksScanRequest(BaseModel):
    max_items: int | None = Field(default=None, ge=1)


class DeadLinkHit(BaseModel):
    id: str
    title: str | None = None
    url: str
    source_type: str
    status_code: int | None = None
    reason: str
    list_id: str | None = None
    list_name: str | None = None
    breadcrumbs: list[CleanupBreadcrumb]


class DeadLinksResponse(BaseModel):
    checked_count: int
    dead_links: list[DeadLinkHit]
    truncated: bool
