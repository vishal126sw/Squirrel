"""Service logic for Safe Move preview and atomic commit."""

from __future__ import annotations

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from src.db.models import ListModel, PropertyDefinitionModel, utc_now
from src.moves.schemas import (
    MoveCommitRequest,
    MoveCommitResponse,
    MovePreviewItem,
    MovePreviewRequest,
    MovePreviewResponse,
    MoveTraitCollision,
)
from src.properties.service import get_effective_properties


def _check_circular_move(
    item_ids: list[str],
    target_parent_id: str | None,
    nodes_by_id: dict[str, ListModel],
) -> str | None:
    """Return an error message if moving `item_ids` into `target_parent_id` would create a cycle."""
    if target_parent_id is None:
        return None
    moving_set = set(item_ids)
    if target_parent_id in moving_set:
        return "Cannot move a Stash into itself."

    # Walk upward from target_parent_id to root; if any ancestor is in moving_set, it's a cycle.
    seen: set[str] = set()
    cur: str | None = target_parent_id
    while cur and cur not in seen:
        seen.add(cur)
        if cur in moving_set:
            return "Cannot move a Stash into one of its own Sub-stashes."
        node = nodes_by_id.get(cur)
        if node is None:
            break
        cur = node.parent_id
    return None


def _count_inheriting_descendants(
    root_id: str, children_by_parent: dict[str, list[ListModel]]
) -> int:
    """Count all descendants that have `inherit_parent_properties = True`."""
    total = 0
    stack = list(children_by_parent.get(root_id, []))
    while stack:
        child = stack.pop()
        if child.inherit_parent_properties:
            total += 1
            stack.extend(children_by_parent.get(child.id, []))
    return total


def preview_move(db: Session, payload: MovePreviewRequest) -> MovePreviewResponse:
    """Preview target Traits, collisions, and descendant impact before committing a move."""
    active_nodes = (
        db.execute(select(ListModel).where(ListModel.is_deleted.is_(False)))
        .scalars()
        .all()
    )
    nodes_by_id = {n.id: n for n in active_nodes}

    if payload.target_parent_id is not None:
        target_node = nodes_by_id.get(payload.target_parent_id)
        if target_node is None or target_node.item_type != "folder":
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={
                    "code": "TARGET_STASH_NOT_FOUND",
                    "message": "Target Stash does not exist.",
                },
            )
    else:
        target_node = None

    circular_error = _check_circular_move(
        payload.item_ids, payload.target_parent_id, nodes_by_id
    )

    children_by_parent: dict[str, list[ListModel]] = {}
    for node in active_nodes:
        if node.parent_id:
            children_by_parent.setdefault(node.parent_id, []).append(node)

    incoming_traits = []
    if target_node is not None and circular_error is None:
        eff = get_effective_properties(db, "folder", target_node.id)
        if eff is not None:
            incoming_traits = eff.properties

    incoming_by_key = {t.key: t for t in incoming_traits}

    own_props = (
        db.execute(
            select(PropertyDefinitionModel).where(
                PropertyDefinitionModel.owner_id.in_(payload.item_ids),
                PropertyDefinitionModel.is_deleted.is_(False),
            )
        )
        .scalars()
        .all()
    )
    props_by_owner: dict[str, list[PropertyDefinitionModel]] = {}
    for prop in own_props:
        props_by_owner.setdefault(prop.owner_id, []).append(prop)

    affected_items: list[MovePreviewItem] = []
    collisions: list[MoveTraitCollision] = []
    seen_collision_keys: set[str] = set()
    total_descendants = 0

    for item_id in payload.item_ids:
        node = nodes_by_id.get(item_id)
        if node is None:
            continue
        desc_count = (
            _count_inheriting_descendants(node.id, children_by_parent)
            if node.item_type == "folder"
            else 0
        )
        total_descendants += desc_count
        node_props = props_by_owner.get(node.id, [])
        affected_items.append(
            MovePreviewItem(
                id=node.id,
                name=node.name,
                item_type="folder" if node.item_type == "folder" else "list",
                own_trait_count=len(node_props),
                descendant_count=desc_count,
            )
        )

        for prop in node_props:
            target_prop = incoming_by_key.get(prop.key)
            if target_prop is not None and prop.key not in seen_collision_keys:
                seen_collision_keys.add(prop.key)
                collisions.append(
                    MoveTraitCollision(
                        key=prop.key,
                        existing_label=prop.label,
                        existing_type=prop.type,
                        target_label=target_prop.label,
                        target_type=target_prop.type,
                        type_mismatch=(prop.type != target_prop.type),
                    )
                )

    requires_confirmation = (
        circular_error is None
        and target_node is not None
        and len(incoming_traits) > 0
        and len(affected_items) > 0
    )

    return MovePreviewResponse(
        requires_confirmation=requires_confirmation,
        circular_error=circular_error,
        target_name=target_node.name if target_node else None,
        incoming_traits=incoming_traits,
        affected_items=affected_items,
        collisions=collisions,
        total_affected_descendants=total_descendants,
    )


def commit_move(db: Session, payload: MoveCommitRequest) -> MoveCommitResponse:
    """Atomically move Stashes/Collections and apply the chosen Trait inheritance strategy."""
    active_nodes = (
        db.execute(select(ListModel).where(ListModel.is_deleted.is_(False)))
        .scalars()
        .all()
    )
    nodes_by_id = {n.id: n for n in active_nodes}

    if payload.target_parent_id is not None:
        target_node = nodes_by_id.get(payload.target_parent_id)
        if target_node is None or target_node.item_type != "folder":
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={
                    "code": "TARGET_STASH_NOT_FOUND",
                    "message": "Target Stash does not exist.",
                },
            )
    else:
        target_node = None

    circular_error = _check_circular_move(
        payload.item_ids, payload.target_parent_id, nodes_by_id
    )
    if circular_error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "code": "CIRCULAR_MOVE",
                "message": circular_error,
            },
        )

    target_keys: set[str] = set()
    if target_node is not None:
        eff = get_effective_properties(db, "folder", target_node.id)
        if eff is not None:
            target_keys = {t.key for t in eff.properties}

    now = utc_now()
    moved_ids: list[str] = []

    for item_id in payload.item_ids:
        node = nodes_by_id.get(item_id)
        if node is None:
            continue
        node.parent_id = payload.target_parent_id
        node.updated_at = now
        if payload.strategy == "detach_inheritance":
            node.inherit_parent_properties = False
        elif payload.target_parent_id is not None:
            node.inherit_parent_properties = True
        moved_ids.append(node.id)

    dropped_trait_count = 0
    if moved_ids and payload.strategy in ("drop_old", "merge"):
        own_props = (
            db.execute(
                select(PropertyDefinitionModel).where(
                    PropertyDefinitionModel.owner_id.in_(moved_ids),
                    PropertyDefinitionModel.is_deleted.is_(False),
                )
            )
            .scalars()
            .all()
        )
        for prop in own_props:
            should_drop = payload.strategy == "drop_old" or (
                payload.strategy == "merge"
                and payload.resolve_collisions == "adopt_target"
                and prop.key in target_keys
            )
            if should_drop:
                prop.is_deleted = True
                prop.updated_at = now
                dropped_trait_count += 1

    if moved_ids:
        db.commit()

    return MoveCommitResponse(
        moved_ids=moved_ids,
        target_parent_id=payload.target_parent_id,
        strategy=payload.strategy,
        dropped_trait_count=dropped_trait_count,
    )
