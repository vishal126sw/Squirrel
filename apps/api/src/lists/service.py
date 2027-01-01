"""Business logic for nested Folders, Subfolders, and Lists (Collections)."""

from __future__ import annotations

from collections import defaultdict

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from src.db.models import ItemListLink, ItemModel, ListModel, utc_now
from src.lists.schemas import (
    CollectionNodeType,
    CreateListRequest,
    DeleteListResponse,
    FolderTreeNode,
    FolderTreeResponse,
    ListCollectionsResponse,
    ListRecord,
    UpdateListRequest,
)


def _direct_counts_map(db: Session) -> dict[str, int]:
    stmt = (
        select(
            ItemListLink.list_id,
            func.count(ItemListLink.item_id),
        )
        .join(ItemModel, ItemModel.id == ItemListLink.item_id)
        .where(
            ItemListLink.is_deleted.is_(False),
            ItemModel.is_deleted.is_(False),
        )
        .group_by(ItemListLink.list_id)
    )
    return {row[0]: int(row[1]) for row in db.execute(stmt).all()}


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
        parent_id=collection.parent_id,
        item_type=collection.item_type,  # type: ignore[arg-type]
        inherit_parent_properties=collection.inherit_parent_properties,
        item_count=item_count,
        is_deleted=collection.is_deleted,
        created_at=collection.created_at,
        updated_at=collection.updated_at,
    )


def _validate_parent_folder(db: Session, parent_id: str) -> str | None:
    parent = db.execute(
        select(ListModel).where(
            ListModel.id == parent_id,
            ListModel.is_deleted.is_(False),
        )
    ).scalar_one_or_none()
    if parent is None:
        return "parent_not_found"
    if parent.item_type != "folder":
        return "parent_not_folder"
    return None


def _would_create_cycle(db: Session, node_id: str, new_parent_id: str) -> bool:
    current_id: str | None = new_parent_id
    visited: set[str] = set()
    while current_id is not None:
        if current_id == node_id:
            return True
        if current_id in visited:
            return True
        visited.add(current_id)
        current_id = db.execute(
            select(ListModel.parent_id).where(
                ListModel.id == current_id,
                ListModel.is_deleted.is_(False),
            )
        ).scalar_one_or_none()
    return False


def list_collections(
    db: Session,
    *,
    parent_id: str | None = None,
    item_type: CollectionNodeType | None = None,
) -> ListCollectionsResponse:
    """Return active folders/lists with optional `parent_id` and `item_type` filters."""
    counts = _direct_counts_map(db)
    stmt = select(ListModel).where(ListModel.is_deleted.is_(False))

    if parent_id is not None:
        if parent_id == "root":
            stmt = stmt.where(ListModel.parent_id.is_(None))
        else:
            stmt = stmt.where(ListModel.parent_id == parent_id)

    if item_type is not None:
        stmt = stmt.where(ListModel.item_type == item_type)

    stmt = stmt.order_by(ListModel.item_type.desc(), ListModel.name.asc())
    rows = db.execute(stmt).scalars().all()
    return ListCollectionsResponse(
        lists=[_to_record(row, counts.get(row.id, 0)) for row in rows]
    )


def get_folder_tree(db: Session) -> FolderTreeResponse:
    """Build the recursive Folder -> Subfolder -> List tree with aggregate item counts."""
    rows = (
        db.execute(
            select(ListModel)
            .where(ListModel.is_deleted.is_(False))
            .order_by(ListModel.item_type.desc(), ListModel.name.asc())
        )
        .scalars()
        .all()
    )
    direct_counts = _direct_counts_map(db)

    active_ids = {row.id for row in rows}
    children_by_parent: dict[str | None, list[ListModel]] = defaultdict(list)
    for row in rows:
        # Treat orphaned parents safely as root nodes
        key = row.parent_id if row.parent_id in active_ids else None
        children_by_parent[key].append(row)

    def build_node(model: ListModel) -> FolderTreeNode:
        child_models = children_by_parent.get(model.id, [])
        child_nodes = [build_node(child) for child in child_models]
        direct_count = direct_counts.get(model.id, 0) if model.item_type == "list" else 0
        aggregate_count = direct_count + sum(c.item_count for c in child_nodes)
        return FolderTreeNode(
            id=model.id,
            name=model.name,
            description=model.description,
            color_token=model.color_token,
            icon_token=model.icon_token,
            parent_id=model.parent_id,
            item_type=model.item_type,  # type: ignore[arg-type]
            inherit_parent_properties=model.inherit_parent_properties,
            direct_item_count=direct_count,
            item_count=aggregate_count,
            children=child_nodes,
            created_at=model.created_at,
            updated_at=model.updated_at,
        )

    roots = [build_node(root_model) for root_model in children_by_parent.get(None, [])]
    return FolderTreeResponse(nodes=roots)


def get_collection(db: Session, list_id: str) -> ListRecord | None:
    """Fetch a single non-deleted folder or list with its direct item count."""
    collection = db.execute(
        select(ListModel).where(ListModel.id == list_id, ListModel.is_deleted.is_(False))
    ).scalar_one_or_none()
    if collection is None:
        return None
    return _to_record(collection, _count_active_items(db, collection.id))


def create_collection(
    db: Session, payload: CreateListRequest
) -> tuple[ListRecord | None, str | None]:
    """Create a new folder, subfolder, or list collection."""
    if payload.parent_id is not None:
        err = _validate_parent_folder(db, payload.parent_id)
        if err is not None:
            return None, err

    now = utc_now()
    collection = ListModel(
        name=payload.name,
        description=payload.description,
        color_token=payload.color_token,
        icon_token=payload.icon_token,
        parent_id=payload.parent_id,
        item_type=payload.item_type,
        inherit_parent_properties=payload.inherit_parent_properties,
        is_deleted=False,
        created_at=now,
        updated_at=now,
    )
    db.add(collection)
    db.commit()
    db.refresh(collection)
    return _to_record(collection, 0), None


def update_collection(
    db: Session, list_id: str, payload: UpdateListRequest
) -> tuple[ListRecord | None, str | None]:
    """Update mutable fields on a non-deleted folder or list."""
    collection = db.execute(
        select(ListModel).where(ListModel.id == list_id, ListModel.is_deleted.is_(False))
    ).scalar_one_or_none()
    if collection is None:
        return None, "not_found"

    updates = payload.model_dump(exclude_unset=True)
    if "parent_id" in updates and updates["parent_id"] is not None:
        new_parent_id = updates["parent_id"]
        err = _validate_parent_folder(db, new_parent_id)
        if err is not None:
            return None, err
        if _would_create_cycle(db, list_id, new_parent_id):
            return None, "cycle"

    for field_name, value in updates.items():
        setattr(collection, field_name, value)
    collection.updated_at = utc_now()

    db.commit()
    db.refresh(collection)
    return _to_record(collection, _count_active_items(db, collection.id)), None


def delete_collection(db: Session, list_id: str) -> DeleteListResponse | None:
    """Recursively soft-delete a folder/list, descendants, and join rows."""
    root = db.execute(
        select(ListModel).where(ListModel.id == list_id, ListModel.is_deleted.is_(False))
    ).scalar_one_or_none()
    if root is None:
        return None

    active_nodes = (
        db.execute(select(ListModel).where(ListModel.is_deleted.is_(False)))
        .scalars()
        .all()
    )
    children_map: dict[str | None, list[ListModel]] = defaultdict(list)
    for node in active_nodes:
        children_map[node.parent_id].append(node)

    to_delete: list[ListModel] = []
    queue: list[ListModel] = [root]
    while queue:
        current = queue.pop(0)
        to_delete.append(current)
        queue.extend(children_map.get(current.id, []))

    now = utc_now()
    delete_ids = [node.id for node in to_delete]
    for node in to_delete:
        node.is_deleted = True
        node.updated_at = now

    active_links = (
        db.execute(
            select(ItemListLink).where(
                ItemListLink.list_id.in_(delete_ids),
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
    return DeleteListResponse(id=root.id, is_deleted=True, updated_at=now)
