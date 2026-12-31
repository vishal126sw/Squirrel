"""Business logic for Lists (Collections)."""

from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from src.db.models import ItemListLink, ItemModel, ListModel, utc_now
from src.lists.schemas import (
    CreateListRequest,
    DeleteListResponse,
    ListCollectionsResponse,
    ListRecord,
    UpdateListRequest,
)


def _count_active_items(db: Session, list_id: str) -> int:
    stmt = (
        select(func.count(ItemListLink.item_id))
        .join(ItemModel, ItemModel.id == ItemListLink.item_id)
        .where(
            ItemListLink.list_id == list_id,
            ItemListLink.is_deleted.is_(False),
            ItemModel.is_deleted.is_(False),
        )
    )
    return int(db.execute(stmt).scalar_one() or 0)


def _to_record(collection: ListModel, item_count: int) -> ListRecord:
    return ListRecord(
        id=collection.id,
        name=collection.name,
        description=collection.description,
        color_token=collection.color_token,
        icon_token=collection.icon_token,
        item_count=item_count,
        is_deleted=collection.is_deleted,
        created_at=collection.created_at,
        updated_at=collection.updated_at,
    )


def list_collections(db: Session) -> ListCollectionsResponse:
    """Return all active lists with their active item counts."""
    counts_subquery = (
        select(
            ItemListLink.list_id.label("list_id"),
            func.count(ItemListLink.item_id).label("item_count"),
        )
        .join(ItemModel, ItemModel.id == ItemListLink.item_id)
        .where(
            ItemListLink.is_deleted.is_(False),
            ItemModel.is_deleted.is_(False),
        )
        .group_by(ItemListLink.list_id)
        .subquery()
    )

    stmt = (
        select(ListModel, func.coalesce(counts_subquery.c.item_count, 0))
        .outerjoin(counts_subquery, counts_subquery.c.list_id == ListModel.id)
        .where(ListModel.is_deleted.is_(False))
        .order_by(ListModel.updated_at.desc())
    )
    rows = db.execute(stmt).all()
    return ListCollectionsResponse(
        lists=[_to_record(collection, int(count)) for collection, count in rows]
    )


def get_collection(db: Session, list_id: str) -> ListRecord | None:
    """Fetch a single non-deleted list with its active item count."""
    collection = db.execute(
        select(ListModel).where(ListModel.id == list_id, ListModel.is_deleted.is_(False))
    ).scalar_one_or_none()
    if collection is None:
        return None
    return _to_record(collection, _count_active_items(db, collection.id))


def create_collection(db: Session, payload: CreateListRequest) -> ListRecord:
    """Create a new list collection."""
    now = utc_now()
    collection = ListModel(
        name=payload.name,
        description=payload.description,
        color_token=payload.color_token,
        icon_token=payload.icon_token,
        is_deleted=False,
        created_at=now,
        updated_at=now,
    )
    db.add(collection)
    db.commit()
    db.refresh(collection)
    return _to_record(collection, 0)


def update_collection(
    db: Session, list_id: str, payload: UpdateListRequest
) -> ListRecord | None:
    """Update mutable fields on a non-deleted list."""
    collection = db.execute(
        select(ListModel).where(ListModel.id == list_id, ListModel.is_deleted.is_(False))
    ).scalar_one_or_none()
    if collection is None:
        return None

    updates = payload.model_dump(exclude_unset=True)
    for field_name, value in updates.items():
        setattr(collection, field_name, value)
    collection.updated_at = utc_now()

    db.commit()
    db.refresh(collection)
    return _to_record(collection, _count_active_items(db, collection.id))


def delete_collection(db: Session, list_id: str) -> DeleteListResponse | None:
    """Soft-delete a list and mark its join rows deleted for delta sync."""
    collection = db.execute(
        select(ListModel).where(ListModel.id == list_id, ListModel.is_deleted.is_(False))
    ).scalar_one_or_none()
    if collection is None:
        return None

    now = utc_now()
    collection.is_deleted = True
    collection.updated_at = now

    active_links = (
        db.execute(
            select(ItemListLink).where(
                ItemListLink.list_id == list_id,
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
    return DeleteListResponse(id=collection.id, is_deleted=True, updated_at=now)
