"""Business logic for dynamic one-way inheritable custom properties."""

from __future__ import annotations

import re
from collections import defaultdict

from sqlalchemy import select
from sqlalchemy.orm import Session

from src.db.models import ListModel, PropertyDefinitionModel, utc_now
from src.properties.schemas import (
    CreatePropertyRequest,
    DeletePropertyResponse,
    EffectivePropertiesResponse,
    EffectivePropertyRecord,
    PropertyDefinitionRecord,
    PropertyOwnerType,
    UpdatePropertyRequest,
)


def _normalize_key(raw: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "_", raw.strip().lower()).strip("_")
    return (slug or "property")[:64]


def _normalize_options(options: list[str] | None) -> list[str]:
    if not options:
        return []
    seen: set[str] = set()
    cleaned: list[str] = []
    for raw in options:
        val = raw.strip()
        if val and val not in seen:
            seen.add(val)
            cleaned.append(val)
    return cleaned


def _to_record(prop: PropertyDefinitionModel) -> PropertyDefinitionRecord:
    return PropertyDefinitionRecord(
        id=prop.id,
        owner_type=prop.owner_type,  # type: ignore[arg-type]
        owner_id=prop.owner_id,
        key=prop.key,
        label=prop.label,
        type=prop.type,  # type: ignore[arg-type]
        options=list(prop.options_json or []),
        position=prop.position,
        is_deleted=prop.is_deleted,
        updated_at=prop.updated_at,
    )


def get_effective_properties(
    db: Session,
    owner_type: PropertyOwnerType,
    owner_id: str,
) -> EffectivePropertiesResponse | None:
    """Resolve effective properties dynamically by walking up the parent chain.

    Stops immediately at the first node where `inherit_parent_properties` is False.
    Child properties with the same `key` override ancestors strictly for that child
    and never mutate the parent or siblings.
    """
    start_node = db.execute(
        select(ListModel).where(
            ListModel.id == owner_id,
            ListModel.is_deleted.is_(False),
            ListModel.item_type == owner_type,
        )
    ).scalar_one_or_none()
    if start_node is None:
        return None

    chain: list[ListModel] = [start_node]
    visited: set[str] = {start_node.id}
    current = start_node

    while current.inherit_parent_properties and current.parent_id is not None:
        if current.parent_id in visited:
            break
        parent = db.execute(
            select(ListModel).where(
                ListModel.id == current.parent_id,
                ListModel.is_deleted.is_(False),
            )
        ).scalar_one_or_none()
        if parent is None:
            break
        visited.add(parent.id)
        chain.append(parent)
        current = parent

    # Walk ancestor -> child so child definitions override same-key ancestors
    chain.reverse()
    chain_ids = [node.id for node in chain]
    node_map = {node.id: node for node in chain}

    prop_rows = (
        db.execute(
            select(PropertyDefinitionModel)
            .where(
                PropertyDefinitionModel.owner_id.in_(chain_ids),
                PropertyDefinitionModel.is_deleted.is_(False),
            )
            .order_by(
                PropertyDefinitionModel.position.asc(),
                PropertyDefinitionModel.label.asc(),
            )
        )
        .scalars()
        .all()
    )

    by_owner: dict[str, list[PropertyDefinitionModel]] = defaultdict(list)
    for prop in prop_rows:
        by_owner[prop.owner_id].append(prop)

    resolved_by_key: dict[str, EffectivePropertyRecord] = {}
    for node in chain:
        for prop in by_owner.get(node.id, []):
            source_node = node_map[prop.owner_id]
            resolved_by_key[prop.key] = EffectivePropertyRecord(
                id=prop.id,
                owner_type=prop.owner_type,  # type: ignore[arg-type]
                owner_id=prop.owner_id,
                key=prop.key,
                label=prop.label,
                type=prop.type,  # type: ignore[arg-type]
                options=list(prop.options_json or []),
                position=prop.position,
                is_deleted=prop.is_deleted,
                updated_at=prop.updated_at,
                inherited=(prop.owner_id != start_node.id),
                source_id=source_node.id,
                source_name=source_node.name,
            )

    ordered = sorted(
        resolved_by_key.values(),
        key=lambda p: (0 if p.inherited else 1, p.position, p.label.lower()),
    )

    return EffectivePropertiesResponse(
        owner_type=owner_type,
        owner_id=owner_id,
        inherit_parent_properties=start_node.inherit_parent_properties,
        properties=ordered,
    )


def create_property(
    db: Session, payload: CreatePropertyRequest
) -> tuple[PropertyDefinitionRecord | None, str | None]:
    """Create a custom property owned strictly by the specified folder or list."""
    owner = db.execute(
        select(ListModel).where(
            ListModel.id == payload.owner_id,
            ListModel.is_deleted.is_(False),
            ListModel.item_type == payload.owner_type,
        )
    ).scalar_one_or_none()
    if owner is None:
        return None, "owner_not_found"

    key = _normalize_key(payload.key or payload.label)
    existing = db.execute(
        select(PropertyDefinitionModel).where(
            PropertyDefinitionModel.owner_id == payload.owner_id,
            PropertyDefinitionModel.key == key,
            PropertyDefinitionModel.is_deleted.is_(False),
        )
    ).scalar_one_or_none()
    if existing is not None:
        return None, "duplicate_key"

    now = utc_now()
    prop = PropertyDefinitionModel(
        owner_type=payload.owner_type,
        owner_id=payload.owner_id,
        key=key,
        label=payload.label,
        type=payload.type,
        options_json=_normalize_options(payload.options),
        position=payload.position,
        is_deleted=False,
        updated_at=now,
    )
    db.add(prop)
    db.commit()
    db.refresh(prop)
    return _to_record(prop), None


def update_property(
    db: Session, property_id: str, payload: UpdatePropertyRequest
) -> PropertyDefinitionRecord | None:
    """Update a property definition's label, type, options, or position."""
    prop = db.execute(
        select(PropertyDefinitionModel).where(
            PropertyDefinitionModel.id == property_id,
            PropertyDefinitionModel.is_deleted.is_(False),
        )
    ).scalar_one_or_none()
    if prop is None:
        return None

    updates = payload.model_dump(exclude_unset=True)
    if "label" in updates:
        prop.label = updates["label"]
    if "type" in updates:
        prop.type = updates["type"]
    if "options" in updates:
        prop.options_json = _normalize_options(updates["options"])
    if "position" in updates:
        prop.position = updates["position"]
    prop.updated_at = utc_now()

    db.commit()
    db.refresh(prop)
    return _to_record(prop)


def delete_property(db: Session, property_id: str) -> DeletePropertyResponse | None:
    """Soft-delete a property definition for delta sync compatibility."""
    prop = db.execute(
        select(PropertyDefinitionModel).where(
            PropertyDefinitionModel.id == property_id,
            PropertyDefinitionModel.is_deleted.is_(False),
        )
    ).scalar_one_or_none()
    if prop is None:
        return None

    now = utc_now()
    prop.is_deleted = True
    prop.updated_at = now
    db.commit()
    return DeletePropertyResponse(id=prop.id, is_deleted=True, updated_at=now)
