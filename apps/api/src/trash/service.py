"""Business logic for Recycle Bin listing and selective restore."""

from __future__ import annotations

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from src.db.models import ListModel, utc_now
from src.trash.schemas import (
    EmptyTrashResponse,
    RestoredTrashItem,
    RestoreTrashRequest,
    RestoreTrashResponse,
    TrashEntityType,
    TrashItem,
    TrashListResponse,
)


def _to_entity_type(item_type: str) -> TrashEntityType:
    return "stash" if item_type == "folder" else "collection"


def _count_deleted_descendants(
    root_id: str, children_by_parent: dict[str, list[ListModel]]
) -> int:
    total = 0
    stack = list(children_by_parent.get(root_id, []))
    seen: set[str] = set()
    while stack:
        child = stack.pop()
        if child.id in seen:
            continue
        seen.add(child.id)
        total += 1
        stack.extend(children_by_parent.get(child.id, []))
    return total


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
    children_by_parent: dict[str, list[ListModel]] = {}
    for row in rows:
        if row.parent_id:
            children_by_parent.setdefault(row.parent_id, []).append(row)

    items = [
        TrashItem(
            id=row.id,
            name=row.name,
            entity_type=_to_entity_type(row.item_type),
            parent_id=row.parent_id,
            icon_token=row.icon_token,
            deleted_children_count=(
                _count_deleted_descendants(row.id, children_by_parent)
                if row.item_type == "folder"
                else 0
            ),
            deleted_at=row.updated_at,
        )
        for row in rows
    ]
    return TrashListResponse(items=items)


def restore_trash_items(
    db: Session, payload: RestoreTrashRequest
) -> RestoreTrashResponse:
    """Selectively restore soft-deleted Stashes and Collections."""
    all_deleted = (
        db.execute(select(ListModel).where(ListModel.is_deleted.is_(True)))
        .scalars()
        .all()
    )
    deleted_by_id = {row.id: row for row in all_deleted}

    active_ids = set(
        db.execute(select(ListModel.id).where(ListModel.is_deleted.is_(False)))
        .scalars()
        .all()
    )

    # Expand targets with deleted descendants if include_children is True.
    targets = list(payload.items)
    if payload.include_children:
        children_by_parent: dict[str, list[ListModel]] = {}
        for row in all_deleted:
            if row.parent_id:
                children_by_parent.setdefault(row.parent_id, []).append(row)

        seen_ids = {t.id for t in targets}
        stack = [t.id for t in targets if t.entity_type == "stash"]
        while stack:
            parent_id = stack.pop()
            for child in children_by_parent.get(parent_id, []):
                if child.id not in seen_ids:
                    seen_ids.add(child.id)
                    targets.append(
                        type(payload.items[0])(
                            entity_type=_to_entity_type(child.item_type),
                            id=child.id,
                        )
                    )
                    if child.item_type == "folder":
                        stack.append(child.id)

    restoring_ids = {t.id for t in targets if t.id in deleted_by_id}
    valid_parent_ids = active_ids | restoring_ids

    # Restore stashes before collections for deterministic ordering.
    ordered_targets = sorted(
        targets,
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

        row = deleted_by_id.get(target.id)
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


def empty_trash(db: Session) -> EmptyTrashResponse:
    """Permanently delete all soft-deleted Stashes and Collections."""
    result = db.execute(delete(ListModel).where(ListModel.is_deleted.is_(True)))
    db.commit()
    return EmptyTrashResponse(deleted_count=int(result.rowcount or 0))


def delete_trash_items(
    db: Session, payload: RestoreTrashRequest
) -> EmptyTrashResponse:
    """Permanently delete selected soft-deleted Stashes and Collections."""
    target_ids = [t.id for t in payload.items]
    result = db.execute(
        delete(ListModel).where(
            ListModel.id.in_(target_ids),
            ListModel.is_deleted.is_(True),
        )
    )
    db.commit()
    return EmptyTrashResponse(deleted_count=int(result.rowcount or 0))
