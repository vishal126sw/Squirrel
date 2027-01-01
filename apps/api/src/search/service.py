"""Global search service across Stashes, Collections, Acorns, and Traits."""

from __future__ import annotations

import json
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from src.db.models import (
    ItemListLink,
    ItemModel,
    ItemPropertyValueModel,
    ListModel,
    PropertyDefinitionModel,
)
from src.search.schemas import (
    GlobalSearchResponse,
    SearchAcornHit,
    SearchBreadcrumb,
    SearchCollectionHit,
    SearchEntityType,
    SearchStashHit,
    SearchTraitHit,
)

ALL_TYPES: set[SearchEntityType] = {"stashes", "collections", "acorns", "traits"}
MAX_HITS_PER_GROUP = 20


def _build_breadcrumbs(
    node_id: str | None, nodes_by_id: dict[str, ListModel]
) -> list[SearchBreadcrumb]:
    """Walk up `parent_id` pointers to build root-to-node breadcrumbs."""
    trail: list[SearchBreadcrumb] = []
    seen: set[str] = set()
    cur_id = node_id
    while cur_id and cur_id not in seen:
        seen.add(cur_id)
        node = nodes_by_id.get(cur_id)
        if node is None:
            break
        trail.append(
            SearchBreadcrumb(
                id=node.id,
                name=node.name,
                item_type="folder" if node.item_type == "folder" else "list",
            )
        )
        cur_id = node.parent_id
    trail.reverse()
    return trail


def _make_snippet(text: str | None, q_lower: str) -> str | None:
    if not text:
        return None
    idx = text.lower().find(q_lower)
    if idx < 0:
        return None
    start = max(0, idx - 28)
    end = min(len(text), idx + len(q_lower) + 42)
    prefix = "…" if start > 0 else ""
    suffix = "…" if end < len(text) else ""
    return f"{prefix}{text[start:end]}{suffix}"


def _stringify_value(val: Any) -> str:
    if val is None:
        return ""
    if isinstance(val, bool):
        return "yes true" if val else "no false"
    if isinstance(val, list):
        return ", ".join(str(x) for x in val)
    if isinstance(val, dict):
        return json.dumps(val)
    return str(val)


def global_search(
    db: Session,
    query: str,
    types: set[SearchEntityType] | None = None,
) -> GlobalSearchResponse:
    """Case-insensitive search across Stashes, Collections, Acorns, and Traits."""
    cleaned = query.strip()
    if not cleaned:
        return GlobalSearchResponse(
            query=query,
            stashes=[],
            collections=[],
            acorns=[],
            traits=[],
        )

    q_lower = cleaned.lower()
    active_types = types if types else ALL_TYPES

    active_nodes = (
        db.execute(select(ListModel).where(ListModel.is_deleted.is_(False)))
        .scalars()
        .all()
    )
    nodes_by_id = {n.id: n for n in active_nodes}

    # Precompute item counts per active collection.
    count_rows = db.execute(
        select(ItemListLink.list_id, func.count(ItemListLink.item_id))
        .join(ItemModel, ItemModel.id == ItemListLink.item_id)
        .where(ItemListLink.is_deleted.is_(False), ItemModel.is_deleted.is_(False))
        .group_by(ItemListLink.list_id)
    ).all()
    counts_by_list = {list_id: int(cnt) for list_id, cnt in count_rows}

    stashes: list[SearchStashHit] = []
    collections: list[SearchCollectionHit] = []
    acorns: list[SearchAcornHit] = []
    traits: list[SearchTraitHit] = []

    if "stashes" in active_types or "collections" in active_types:
        for node in active_nodes:
            name_match = q_lower in node.name.lower()
            desc_match = bool(node.description and q_lower in node.description.lower())
            if not (name_match or desc_match):
                continue

            snippet = _make_snippet(node.name, q_lower) or _make_snippet(
                node.description, q_lower
            )
            breadcrumbs = _build_breadcrumbs(node.id, nodes_by_id)

            if node.item_type == "folder" and "stashes" in active_types:
                if len(stashes) < MAX_HITS_PER_GROUP:
                    stashes.append(
                        SearchStashHit(
                            id=node.id,
                            name=node.name,
                            description=node.description,
                            icon_token=node.icon_token,
                            parent_id=node.parent_id,
                            breadcrumbs=breadcrumbs,
                            snippet=snippet,
                        )
                    )
            elif node.item_type == "list" and "collections" in active_types:
                if len(collections) < MAX_HITS_PER_GROUP:
                    collections.append(
                        SearchCollectionHit(
                            id=node.id,
                            name=node.name,
                            description=node.description,
                            icon_token=node.icon_token,
                            parent_id=node.parent_id,
                            item_count=counts_by_list.get(node.id, 0),
                            breadcrumbs=breadcrumbs,
                            snippet=snippet,
                        )
                    )

    # Active item -> primary collection lookup (used by both acorns and traits).
    active_links = db.execute(
        select(ItemListLink.item_id, ItemListLink.list_id).where(
            ItemListLink.is_deleted.is_(False)
        )
    ).all()
    primary_list_by_item: dict[str, str] = {}
    for item_id, list_id in active_links:
        if item_id not in primary_list_by_item and list_id in nodes_by_id:
            primary_list_by_item[item_id] = list_id

    if "acorns" in active_types:
        active_items = (
            db.execute(
                select(ItemModel)
                .where(ItemModel.is_deleted.is_(False))
                .order_by(ItemModel.updated_at.desc())
            )
            .scalars()
            .all()
        )
        for item in active_items:
            tags = item.tags or []
            matched_tag = next((t for t in tags if q_lower in t.lower()), None)
            title_match = bool(item.title and q_lower in item.title.lower())
            url_match = q_lower in item.url.lower()
            source_match = q_lower in item.source_type.lower()

            if not (title_match or url_match or source_match or matched_tag):
                continue

            list_id = primary_list_by_item.get(item.id)
            list_node = nodes_by_id.get(list_id) if list_id else None
            snippet = (
                _make_snippet(item.title, q_lower)
                or _make_snippet(item.url, q_lower)
                or (f"Tag: #{matched_tag}" if matched_tag else f"Source: {item.source_type}")
            )
            acorns.append(
                SearchAcornHit(
                    id=item.id,
                    title=item.title,
                    url=item.url,
                    source_type=item.source_type,
                    tags=tags,
                    list_id=list_id,
                    list_name=list_node.name if list_node else None,
                    breadcrumbs=_build_breadcrumbs(list_id, nodes_by_id) if list_id else [],
                    snippet=snippet,
                )
            )
            if len(acorns) >= MAX_HITS_PER_GROUP:
                break

    if "traits" in active_types:
        active_props = (
            db.execute(
                select(PropertyDefinitionModel).where(
                    PropertyDefinitionModel.is_deleted.is_(False)
                )
            )
            .scalars()
            .all()
        )
        props_by_id = {p.id: p for p in active_props if p.owner_id in nodes_by_id}

        # 1. Trait definitions matching label or key.
        for prop in props_by_id.values():
            if q_lower in prop.label.lower() or q_lower in prop.key.lower():
                owner = nodes_by_id[prop.owner_id]
                traits.append(
                    SearchTraitHit(
                        property_id=prop.id,
                        key=prop.key,
                        label=prop.label,
                        type=prop.type,
                        owner_type="folder" if prop.owner_type == "folder" else "list",
                        owner_id=prop.owner_id,
                        owner_name=owner.name,
                        breadcrumbs=_build_breadcrumbs(prop.owner_id, nodes_by_id),
                        snippet=f"Trait · {prop.type}",
                    )
                )
                if len(traits) >= MAX_HITS_PER_GROUP:
                    break

        # 2. Trait values on active Acorns matching query.
        if len(traits) < MAX_HITS_PER_GROUP:
            val_rows = db.execute(
                select(ItemPropertyValueModel, ItemModel)
                .join(ItemModel, ItemModel.id == ItemPropertyValueModel.item_id)
                .where(ItemModel.is_deleted.is_(False))
            ).all()
            for val_row, item in val_rows:
                prop = props_by_id.get(val_row.property_id)
                if prop is None:
                    continue
                val_str = _stringify_value(val_row.value_json)
                if not val_str or q_lower not in val_str.lower():
                    continue
                list_id = primary_list_by_item.get(item.id)
                owner = nodes_by_id.get(list_id) if list_id else nodes_by_id.get(prop.owner_id)
                if owner is None:
                    continue
                traits.append(
                    SearchTraitHit(
                        property_id=prop.id,
                        key=prop.key,
                        label=prop.label,
                        type=prop.type,
                        owner_type="folder" if owner.item_type == "folder" else "list",
                        owner_id=owner.id,
                        owner_name=owner.name,
                        matched_item_id=item.id,
                        matched_item_title=item.title or item.url,
                        matched_value=val_row.value_json,
                        breadcrumbs=_build_breadcrumbs(owner.id, nodes_by_id),
                        snippet=f"{prop.label}: {_make_snippet(val_str, q_lower) or val_str}",
                    )
                )
                if len(traits) >= MAX_HITS_PER_GROUP:
                    break

    return GlobalSearchResponse(
        query=query,
        stashes=stashes,
        collections=collections,
        acorns=acorns,
        traits=traits,
    )
