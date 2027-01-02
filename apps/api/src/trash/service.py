"""Business logic for Recycle Bin listing and selective restore."""

from __future__ import annotations

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from src.db.models import ItemListLink, ItemModel, ListModel, utc_now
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

    acorn_rows = (
        db.execute(
            select(ItemModel)
            .where(ItemModel.is_deleted.is_(True))
            .order_by(ItemModel.updated_at.desc())
        )
        .scalars()
        .all()
    )
    acorn_links = db.execute(
        select(ItemListLink.item_id, ItemListLink.list_id).where(
            ItemListLink.is_deleted.is_(False)
        )
    ).all()
    primary_list_by_item: dict[str, str] = {}
    for item_id, list_id in acorn_links:
        if item_id not in primary_list_by_item:
            primary_list_by_item[item_id] = list_id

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
    items.extend(
        TrashItem(
            id=item.id,
            name=item.title or item.url,
            entity_type="acorn",
            parent_id=primary_list_by_item.get(item.id),
            icon_token=None,
            deleted_children_count=0,
            deleted_at=item.updated_at,
        )
        for item in acorn_rows
    )
    items.sort(key=lambda i: i.deleted_at, reverse=True)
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

    # Restore stashes before collections, and collections before acorns.
    order_rank = {"stash": 0, "collection": 1, "acorn": 2}
    ordered_targets = sorted(
        targets,
        key=lambda t: order_rank.get(t.entity_type, 2),
    )

    deleted_acorns = (
        db.execute(select(ItemModel).where(ItemModel.is_deleted.is_(True)))
        .scalars()
        .all()
    )
    deleted_acorns_by_id = {a.id: a for a in deleted_acorns}

    restored: list[RestoredTrashItem] = []
    not_found: list[str] = []
    seen: set[str] = set()
    now = utc_now()

    for target in ordered_targets:
        if target.id in seen:
            continue
        seen.add(target.id)

        if target.entity_type == "acorn":
            acorn = deleted_acorns_by_id.get(target.id)
            if acorn is None or not acorn.is_deleted:
                not_found.append(target.id)
                continue
            acorn.is_deleted = False
            acorn.updated_at = now
            links = (
                db.execute(
                    select(ItemListLink).where(
                        ItemListLink.item_id == acorn.id,
                        ItemListLink.is_deleted.is_(False),
                    )
                )
                .scalars()
                .all()
            )
            restored_to_root = False
            parent_list_id: str | None = None
            for lnk in links:
                if lnk.list_id in valid_parent_ids:
                    if parent_list_id is None:
                        parent_list_id = lnk.list_id
                else:
                    lnk.is_deleted = True
                    lnk.updated_at = now
                    restored_to_root = True

            restored.append(
                RestoredTrashItem(
                    id=acorn.id,
                    name=acorn.title or acorn.url,
                    entity_type="acorn",
                    parent_id=parent_list_id,
                    restored_to_root=restored_to_root and parent_list_id is None,
                )
            )
            continue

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
    """Permanently delete all soft-deleted Stashes, Collections, and Acorns."""
    res_items = db.execute(delete(ItemModel).where(ItemModel.is_deleted.is_(True)))
    res_lists = db.execute(delete(ListModel).where(ListModel.is_deleted.is_(True)))
    db.commit()
    return EmptyTrashResponse(
        deleted_count=int((res_items.rowcount or 0) + (res_lists.rowcount or 0))
    )


def delete_trash_items(
    db: Session, payload: RestoreTrashRequest
) -> EmptyTrashResponse:
    """Permanently delete selected soft-deleted Stashes, Collections, and Acorns."""
    list_ids = [t.id for t in payload.items if t.entity_type in ("stash", "collection")]
    acorn_ids = [t.id for t in payload.items if t.entity_type == "acorn"]
    count = 0
    if list_ids:
        res_lists = db.execute(
            delete(ListModel).where(
                ListModel.id.in_(list_ids),
                ListModel.is_deleted.is_(True),
            )
        )
        count += int(res_lists.rowcount or 0)
    if acorn_ids:
        res_items = db.execute(
            delete(ItemModel).where(
                ItemModel.id.in_(acorn_ids),
                ItemModel.is_deleted.is_(True),
            )
        )
        count += int(res_items.rowcount or 0)
    db.commit()
    return EmptyTrashResponse(deleted_count=count)
