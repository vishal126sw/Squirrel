"""Business logic for Saved Items (Instagram Reels & website URLs)."""

from __future__ import annotations

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from src.db.models import ItemListLink, ItemModel, ListModel, utc_now
from src.items.schemas import (
    DeleteItemResponse,
    ListItemsResponse,
    SavedItemRecord,
    SaveItemRequest,
    UpdateItemRequest,
)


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
            )
        ).scalar_one_or_none()
        is not None
    )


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


def _to_record(db: Session, item: ItemModel) -> SavedItemRecord:
    return SavedItemRecord(
        id=item.id,
        url=item.url,
        source_type=item.source_type,  # type: ignore[arg-type]
        title=item.title,
        notes=item.notes,
        tags=list(item.tags or []),
        is_read=item.is_read,
        list_ids=_active_list_ids(db, item.id),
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
    tags: list[str] | None = None,
    is_read: bool | None = None,
    limit: int = 25,
) -> ListItemsResponse | None:
    """List non-deleted saved items with optional filters.

    Returns `None` when `list_id` is supplied and does not reference an active list.
    """
    if list_id is not None and not _ensure_list_exists(db, list_id):
        return None

    stmt = select(ItemModel).where(ItemModel.is_deleted.is_(False))

    if list_id is not None:
        stmt = stmt.join(ItemListLink, ItemListLink.item_id == ItemModel.id).where(
            ItemListLink.list_id == list_id,
            ItemListLink.is_deleted.is_(False),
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

    limited = rows[:limit]
    return ListItemsResponse(
        items=[_to_record(db, item) for item in limited],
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
