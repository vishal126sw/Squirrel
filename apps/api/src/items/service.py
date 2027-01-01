"""Business logic for Saved Items (Instagram Reels & website URLs)."""

from __future__ import annotations

from collections import defaultdict
from typing import Any

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from src.db.models import (
    ItemListLink,
    ItemModel,
    ItemPropertyValueModel,
    ListModel,
    PropertyDefinitionModel,
    utc_now,
)
from src.items.schemas import (
    DeleteItemResponse,
    ListItemsResponse,
    SavedItemRecord,
    SaveItemRequest,
    UpdateItemRequest,
)
from src.properties.service import get_effective_properties


def _normalize_tags(tags: list[str] | None) -> list[str]:
    if not tags:
        return []
    seen: set[str] = set()
    normalized: list[str] = []
    for raw in tags:
        tag = raw.strip()
        if tag and tag not in seen:
            seen.add(tag)
            normalized.append(tag)
    return normalized


def _ensure_list_exists(db: Session, list_id: str) -> bool:
    return (
        db.execute(
            select(ListModel.id).where(
                ListModel.id == list_id,
                ListModel.is_deleted.is_(False),
                ListModel.item_type == "list",
            )
        ).scalar_one_or_none()
        is not None
    )


def _descendant_list_ids(db: Session, folder_id: str) -> list[str] | None:
    """Collect all active `list` IDs within a folder subtree, or None if folder missing."""
    folder = db.execute(
        select(ListModel).where(
            ListModel.id == folder_id,
            ListModel.is_deleted.is_(False),
            ListModel.item_type == "folder",
        )
    ).scalar_one_or_none()
    if folder is None:
        return None

    active_nodes = (
        db.execute(select(ListModel).where(ListModel.is_deleted.is_(False)))
        .scalars()
        .all()
    )
    children_map: dict[str | None, list[ListModel]] = defaultdict(list)
    for node in active_nodes:
        children_map[node.parent_id].append(node)

    list_ids: list[str] = []
    queue: list[ListModel] = [folder]
    while queue:
        current = queue.pop(0)
        if current.item_type == "list":
            list_ids.append(current.id)
        else:
            queue.extend(children_map.get(current.id, []))
    return list_ids


def _active_list_ids(db: Session, item_id: str) -> list[str]:
    rows = (
        db.execute(
            select(ItemListLink.list_id)
            .join(ListModel, ListModel.id == ItemListLink.list_id)
            .where(
                ItemListLink.item_id == item_id,
                ItemListLink.is_deleted.is_(False),
                ListModel.is_deleted.is_(False),
            )
            .order_by(ItemListLink.list_id.asc())
        )
        .scalars()
        .all()
    )
    return list(rows)


def _item_property_values(
    db: Session,
    item_id: str,
    effective_property_ids: list[str] | None = None,
) -> dict[str, Any]:
    rows = (
        db.execute(
            select(ItemPropertyValueModel).where(
                ItemPropertyValueModel.item_id == item_id
            )
        )
        .scalars()
        .all()
    )
    values: dict[str, Any] = {}
    if effective_property_ids:
        for prop_id in effective_property_ids:
            values[prop_id] = None
    for row in rows:
        values[row.property_id] = row.value_json
    return values


def _upsert_property_values(
    db: Session, item_id: str, properties: dict[str, Any] | None
) -> None:
    if not properties:
        return
    valid_ids = set(
        db.execute(
            select(PropertyDefinitionModel.id).where(
                PropertyDefinitionModel.id.in_(list(properties.keys())),
                PropertyDefinitionModel.is_deleted.is_(False),
            )
        )
        .scalars()
        .all()
    )
    now = utc_now()
    for prop_id, value in properties.items():
        if prop_id not in valid_ids:
            continue
        existing = db.execute(
            select(ItemPropertyValueModel).where(
                ItemPropertyValueModel.item_id == item_id,
                ItemPropertyValueModel.property_id == prop_id,
            )
        ).scalar_one_or_none()
        if existing is None:
            db.add(
                ItemPropertyValueModel(
                    item_id=item_id,
                    property_id=prop_id,
                    value_json=value,
                    updated_at=now,
                )
            )
        else:
            existing.value_json = value
            existing.updated_at = now


def _to_record(
    db: Session,
    item: ItemModel,
    effective_property_ids: list[str] | None = None,
) -> SavedItemRecord:
    return SavedItemRecord(
        id=item.id,
        url=item.url,
        source_type=item.source_type,  # type: ignore[arg-type]
        title=item.title,
        notes=item.notes,
        tags=list(item.tags or []),
        is_read=item.is_read,
        list_ids=_active_list_ids(db, item.id),
        properties=_item_property_values(db, item.id, effective_property_ids),
        is_deleted=item.is_deleted,
        created_at=item.created_at,
        updated_at=item.updated_at,
    )


def list_items(
    db: Session,
    *,
    q: str | None = None,
    source_type: str | None = None,
    list_id: str | None = None,
    folder_id: str | None = None,
    tags: list[str] | None = None,
    is_read: bool | None = None,
    limit: int = 25,
) -> ListItemsResponse | None:
    """List non-deleted saved items with optional filters.

    Returns `None` when `list_id` or `folder_id` does not reference an active node.
    """
    if list_id is not None and not _ensure_list_exists(db, list_id):
        return None

    branch_list_ids: list[str] | None = None
    if folder_id is not None:
        branch_list_ids = _descendant_list_ids(db, folder_id)
        if branch_list_ids is None:
            return None
        if not branch_list_ids:
            return ListItemsResponse(items=[], next_cursor=None)

    stmt = select(ItemModel).where(ItemModel.is_deleted.is_(False))

    if list_id is not None:
        stmt = stmt.join(ItemListLink, ItemListLink.item_id == ItemModel.id).where(
            ItemListLink.list_id == list_id,
            ItemListLink.is_deleted.is_(False),
        )
    elif branch_list_ids is not None:
        stmt = (
            stmt.join(ItemListLink, ItemListLink.item_id == ItemModel.id)
            .where(
                ItemListLink.list_id.in_(branch_list_ids),
                ItemListLink.is_deleted.is_(False),
            )
            .distinct()
        )

    if source_type is not None:
        stmt = stmt.where(ItemModel.source_type == source_type)

    if is_read is not None:
        stmt = stmt.where(ItemModel.is_read.is_(is_read))

    if q:
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                ItemModel.url.ilike(pattern),
                ItemModel.title.ilike(pattern),
                ItemModel.notes.ilike(pattern),
            )
        )

    stmt = stmt.order_by(ItemModel.updated_at.desc())
    rows = db.execute(stmt).scalars().all()

    if tags:
        required_tags = {t.strip().lower() for t in tags if t.strip()}
        rows = [
            item
            for item in rows
            if required_tags.issubset({t.lower() for t in (item.tags or [])})
        ]

    effective_prop_ids: list[str] | None = None
    if list_id is not None:
        eff = get_effective_properties(db, "list", list_id)
        if eff is not None:
            effective_prop_ids = [p.id for p in eff.properties]

    limited = rows[:limit]
    return ListItemsResponse(
        items=[_to_record(db, item, effective_prop_ids) for item in limited],
        next_cursor=None,
    )


def save_item(db: Session, payload: SaveItemRequest) -> SavedItemRecord | None:
    """Create a new saved item and optionally link it to a list.

    Returns `None` when `payload.list_id` does not match an active list.
    """
    if payload.list_id is not None and not _ensure_list_exists(db, payload.list_id):
        return None

    now = utc_now()
    item = ItemModel(
        url=str(payload.url),
        source_type=payload.source_type,
        title=payload.title,
        notes=payload.notes,
        tags=_normalize_tags(payload.tags),
        is_read=payload.is_read,
        is_deleted=False,
        created_at=now,
        updated_at=now,
    )
    db.add(item)
    db.flush()  # Populate item.id before inserting the join row

    if payload.list_id is not None:
        db.add(
            ItemListLink(
                item_id=item.id,
                list_id=payload.list_id,
                is_deleted=False,
                updated_at=now,
            )
        )

    _upsert_property_values(db, item.id, payload.properties)

    db.commit()
    db.refresh(item)
    return _to_record(db, item)


def update_item(
    db: Session, item_id: str, payload: UpdateItemRequest
) -> tuple[SavedItemRecord | None, str | None]:
    """Partially update an item and optionally attach it to a list.

    Returns `(record, error_kind)` where `error_kind` is `'item_not_found'` or
    `'list_not_found'` on missing references.
    """
    item = db.execute(
        select(ItemModel).where(ItemModel.id == item_id, ItemModel.is_deleted.is_(False))
    ).scalar_one_or_none()
    if item is None:
        return None, "item_not_found"

    updates = payload.model_dump(exclude_unset=True)
    prop_updates = updates.pop("properties", None)
    new_list_id = updates.pop("list_id", None)
    if "list_id" in payload.model_fields_set and new_list_id is not None:
        if not _ensure_list_exists(db, new_list_id):
            return None, "list_not_found"

    if "tags" in updates:
        updates["tags"] = _normalize_tags(updates["tags"])

    for field_name, value in updates.items():
        setattr(item, field_name, value)

    now = utc_now()
    item.updated_at = now

    if "list_id" in payload.model_fields_set and new_list_id is not None:
        existing_link = db.execute(
            select(ItemListLink).where(
                ItemListLink.item_id == item.id,
                ItemListLink.list_id == new_list_id,
            )
        ).scalar_one_or_none()
        if existing_link is None:
            db.add(
                ItemListLink(
                    item_id=item.id,
                    list_id=new_list_id,
                    is_deleted=False,
                    updated_at=now,
                )
            )
        else:
            existing_link.is_deleted = False
            existing_link.updated_at = now

    _upsert_property_values(db, item.id, prop_updates)

    db.commit()
    db.refresh(item)
    return _to_record(db, item), None


def delete_item(db: Session, item_id: str) -> DeleteItemResponse | None:
    """Soft-delete an item and its join rows for sync convergence."""
    item = db.execute(
        select(ItemModel).where(ItemModel.id == item_id, ItemModel.is_deleted.is_(False))
    ).scalar_one_or_none()
    if item is None:
        return None

    now = utc_now()
    item.is_deleted = True
    item.updated_at = now

    active_links = (
        db.execute(
            select(ItemListLink).where(
                ItemListLink.item_id == item_id,
                ItemListLink.is_deleted.is_(False),
            )
        )
        .scalars()
        .all()
    )
    for link in active_links:
        link.is_deleted = True
        link.updated_at = now

    db.commit()
    return DeleteItemResponse(id=item.id, is_deleted=True, updated_at=now)
