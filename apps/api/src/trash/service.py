"""Business logic for Recycle Bin listing and selective restore."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from src.db.models import ListModel, utc_now
from src.trash.schemas import (
    RestoredTrashItem,
    RestoreTrashRequest,
    RestoreTrashResponse,
    TrashEntityType,
    TrashItem,
    TrashListResponse,
)


def _to_entity_type(item_type: str) -> TrashEntityType:
    return "stash" if item_type == "folder" else "collection"


def list_trash(db: Session) -> TrashListResponse:
    """Return all soft-deleted Stashes and Collections newest-deleted first."""
    rows = (
        db.execute(
            select(ListModel)
            .where(ListModel.is_deleted.is_(True))
            .order_by(ListModel.updated_at.desc())
        )
        .scalars()
        .all()
    )
    items = [
        TrashItem(
            id=row.id,
            name=row.name,
            entity_type=_to_entity_type(row.item_type),
            parent_id=row.parent_id,
            icon_token=row.icon_token,
            deleted_at=row.updated_at,
        )
        for row in rows
    ]
    return TrashListResponse(items=items)


def restore_trash_items(
    db: Session, payload: RestoreTrashRequest
) -> RestoreTrashResponse:
    """Selectively restore soft-deleted Stashes and Collections."""
    requested_ids = [target.id for target in payload.items]
    rows = (
        db.execute(select(ListModel).where(ListModel.id.in_(requested_ids)))
        .scalars()
        .all()
    )
    by_id = {row.id: row for row in rows}

    active_ids = set(
        db.execute(select(ListModel.id).where(ListModel.is_deleted.is_(False)))
        .scalars()
        .all()
    )

    # Consider all IDs being restored in this batch as becoming active too,
    # so restoring a Stash and its child Collection together preserves hierarchy.
    restoring_ids = {
        row.id
        for row in rows
        if row.is_deleted
    }
    valid_parent_ids = active_ids | restoring_ids

    # Restore stashes before collections for deterministic ordering.
    ordered_targets = sorted(
        payload.items,
        key=lambda t: (0 if t.entity_type == "stash" else 1),
    )

    restored: list[RestoredTrashItem] = []
    not_found: list[str] = []
    seen: set[str] = set()
    now = utc_now()

    for target in ordered_targets:
        if target.id in seen:
            continue
        seen.add(target.id)

        row = by_id.get(target.id)
        if row is None or not row.is_deleted:
            not_found.append(target.id)
            continue

        expected_item_type = "folder" if target.entity_type == "stash" else "list"
        if row.item_type != expected_item_type:
            not_found.append(target.id)
            continue

        restored_to_root = False
        if row.parent_id is not None and row.parent_id not in valid_parent_ids:
            row.parent_id = None
            restored_to_root = True

        row.is_deleted = False
        row.updated_at = now
        restored.append(
            RestoredTrashItem(
                id=row.id,
                name=row.name,
                entity_type=target.entity_type,
                parent_id=row.parent_id,
                restored_to_root=restored_to_root,
            )
        )

    if restored:
        db.commit()

    return RestoreTrashResponse(restored=restored, not_found=not_found)
