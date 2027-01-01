"""Pydantic v2 schemas for `/v1/search`."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel

SearchEntityType = Literal["stashes", "collections", "acorns", "traits"]


class SearchBreadcrumb(BaseModel):
    id: str
    name: str
    item_type: Literal["folder", "list"]


class SearchStashHit(BaseModel):
    id: str
    name: str
    description: str | None = None
    icon_token: str | None = None
    parent_id: str | None = None
    breadcrumbs: list[SearchBreadcrumb]
    snippet: str | None = None


class SearchCollectionHit(BaseModel):
    id: str
    name: str
    description: str | None = None
    icon_token: str | None = None
    parent_id: str | None = None
    item_count: int
    breadcrumbs: list[SearchBreadcrumb]
    snippet: str | None = None


class SearchAcornHit(BaseModel):
    id: str
    title: str | None = None
    url: str
    source_type: str
    tags: list[str]
    list_id: str | None = None
    list_name: str | None = None
    breadcrumbs: list[SearchBreadcrumb]
    snippet: str | None = None


class SearchTraitHit(BaseModel):
    property_id: str
    key: str
    label: str
    type: str
    owner_type: Literal["folder", "list"]
    owner_id: str
    owner_name: str
    matched_item_id: str | None = None
    matched_item_title: str | None = None
    matched_value: Any = None
    breadcrumbs: list[SearchBreadcrumb]
    snippet: str | None = None


class GlobalSearchResponse(BaseModel):
    query: str
    stashes: list[SearchStashHit]
    collections: list[SearchCollectionHit]
    acorns: list[SearchAcornHit]
    traits: list[SearchTraitHit]
