"""Export service generating lossless JSON or human-readable Markdown."""

from __future__ import annotations

from datetime import datetime, timezone
import json
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from src.db.models import (
    ItemListLink,
    ItemModel,
    ItemPropertyValueModel,
    ListModel,
    PropertyDefinitionModel,
)


def _collect_subtree_ids(
    root_id: str, children_by_parent: dict[str, list[ListModel]]
) -> set[str]:
    result: set[str] = {root_id}
    stack = [root_id]
    while stack:
        cur = stack.pop()
        for child in children_by_parent.get(cur, []):
            if child.id not in result:
                result.add(child.id)
                stack.append(child.id)
    return result


def build_export_payload(db: Session, scope: str = "all") -> dict[str, Any]:
    """Collect active Stashes, Collections, Acorns, Traits, and links for export."""
    all_nodes = (
        db.execute(select(ListModel).where(ListModel.is_deleted.is_(False)))
        .scalars()
        .all()
    )
    children_by_parent: dict[str, list[ListModel]] = {}
    for n in all_nodes:
        if n.parent_id:
            children_by_parent.setdefault(n.parent_id, []).append(n)

    if scope and scope != "all":
        scoped_node_ids = _collect_subtree_ids(scope, children_by_parent)
        nodes = [n for n in all_nodes if n.id in scoped_node_ids]
    else:
        scoped_node_ids = {n.id for n in all_nodes}
        nodes = all_nodes

    links = (
        db.execute(
            select(ItemListLink).where(
                ItemListLink.is_deleted.is_(False),
                ItemListLink.list_id.in_(scoped_node_ids) if scoped_node_ids else False,
            )
        )
        .scalars()
        .all()
    )
    linked_item_ids = {lnk.item_id for lnk in links}

    if scope and scope != "all":
        items = (
            db.execute(
                select(ItemModel).where(
                    ItemModel.is_deleted.is_(False),
                    ItemModel.id.in_(linked_item_ids) if linked_item_ids else False,
                )
            )
            .scalars()
            .all()
        )
    else:
        items = (
            db.execute(select(ItemModel).where(ItemModel.is_deleted.is_(False)))
            .scalars()
            .all()
        )

    item_ids = {i.id for i in items}
    props = (
        db.execute(
            select(PropertyDefinitionModel).where(
                PropertyDefinitionModel.is_deleted.is_(False),
                PropertyDefinitionModel.owner_id.in_(scoped_node_ids)
                if scoped_node_ids
                else False,
            )
        )
        .scalars()
        .all()
    )
    prop_ids = {p.id for p in props}
    prop_values = (
        db.execute(
            select(ItemPropertyValueModel).where(
                ItemPropertyValueModel.item_id.in_(item_ids) if item_ids else False,
                ItemPropertyValueModel.property_id.in_(prop_ids) if prop_ids else False,
            )
        )
        .scalars()
        .all()
    )

    return {
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "scope": scope or "all",
        "stashes": [
            {
                "id": n.id,
                "name": n.name,
                "description": n.description,
                "parent_id": n.parent_id,
                "inherit_parent_properties": n.inherit_parent_properties,
                "created_at": n.created_at.isoformat(),
                "updated_at": n.updated_at.isoformat(),
            }
            for n in nodes
            if n.item_type == "folder"
        ],
        "collections": [
            {
                "id": n.id,
                "name": n.name,
                "description": n.description,
                "parent_id": n.parent_id,
                "inherit_parent_properties": n.inherit_parent_properties,
                "created_at": n.created_at.isoformat(),
                "updated_at": n.updated_at.isoformat(),
            }
            for n in nodes
            if n.item_type == "list"
        ],
        "acorns": [
            {
                "id": i.id,
                "url": i.url,
                "source_type": i.source_type,
                "title": i.title,
                "notes": i.notes,
                "tags": i.tags or [],
                "is_read": i.is_read,
                "created_at": i.created_at.isoformat(),
                "updated_at": i.updated_at.isoformat(),
            }
            for i in items
        ],
        "item_lists": [
            {"item_id": lnk.item_id, "list_id": lnk.list_id} for lnk in links
        ],
        "traits": [
            {
                "id": p.id,
                "owner_type": p.owner_type,
                "owner_id": p.owner_id,
                "key": p.key,
                "label": p.label,
                "type": p.type,
                "options": p.options_json or [],
            }
            for p in props
        ],
        "trait_values": [
            {
                "item_id": pv.item_id,
                "property_id": pv.property_id,
                "value": pv.value_json,
            }
            for pv in prop_values
        ],
    }


def render_markdown_export(payload: dict[str, Any]) -> str:
    """Render an export payload as clean, human-readable Markdown."""
    lines: list[str] = [
        "# Squirrel Export",
        "",
        f"*Exported at: {payload['exported_at']} · Scope: `{payload['scope']}`*",
        "",
    ]

    props_by_id = {p["id"]: p["label"] for p in payload["traits"]}
    vals_by_item: dict[str, list[str]] = {}
    for tv in payload["trait_values"]:
        label = props_by_id.get(tv["property_id"])
        if label and tv["value"] is not None:
            val = tv["value"]
            val_str = ", ".join(str(x) for x in val) if isinstance(val, list) else str(val)
            if val_str:
                vals_by_item.setdefault(tv["item_id"], []).append(f"{label}: {val_str}")

    items_by_id = {i["id"]: i for i in payload["acorns"]}
    items_by_list: dict[str, list[dict[str, Any]]] = {}
    linked_ids: set[str] = set()
    for lnk in payload["item_lists"]:
        item = items_by_id.get(lnk["item_id"])
        if item:
            items_by_list.setdefault(lnk["list_id"], []).append(item)
            linked_ids.add(item["id"])

    stashes_by_id = {s["id"]: s["name"] for s in payload["stashes"]}

    for col in payload["collections"]:
        parent_name = stashes_by_id.get(col["parent_id"]) if col["parent_id"] else None
        heading = f"{parent_name} / {col['name']}" if parent_name else col["name"]
        lines.append(f"## {heading}")
        lines.append("")
        col_items = items_by_list.get(col["id"], [])
        if not col_items:
            lines.append("*No acorns in this collection.*")
            lines.append("")
            continue
        for item in col_items:
            title = item["title"] or item["url"]
            date_str = item["created_at"][:10]
            lines.append(f"- [{title}]({item['url']}) — *saved {date_str}*")
            if item["tags"]:
                lines.append(f"  - Tags: {', '.join(item['tags'])}")
            traits_list = vals_by_item.get(item["id"], [])
            if traits_list:
                lines.append(f"  - Traits: {'; '.join(traits_list)}")
        lines.append("")

    unfiled = [i for i in payload["acorns"] if i["id"] not in linked_ids]
    if unfiled:
        lines.append("## Unfiled")
        lines.append("")
        for item in unfiled:
            title = item["title"] or item["url"]
            date_str = item["created_at"][:10]
            lines.append(f"- [{title}]({item['url']}) — *saved {date_str}*")
        lines.append("")

    return "\n".join(lines)


def serialize_json_export(payload: dict[str, Any]) -> str:
    return json.dumps(payload, indent=2, ensure_ascii=False)
