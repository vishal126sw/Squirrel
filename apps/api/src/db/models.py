"""SQLAlchemy 2.0 ORM models for Folders, Lists, Saved Items, and join relations."""

from __future__ import annotations

from datetime import datetime, timezone
from uuid import uuid4

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from src.db.session import Base


def utc_now() -> datetime:
    """Return a timezone-aware UTC timestamp."""
    return datetime.now(timezone.utc)


def new_id() -> str:
    """Generate a compact string UUID primary key."""
    return str(uuid4())


class ItemListLink(Base):
    """Many-to-many join table between `items` and `lists`.

    Carries `is_deleted` and `updated_at` tombstones so list assignments can
    converge cleanly during future delta sync with Firestore.
    """

    __tablename__ = "item_lists"

    item_id: Mapped[str] = mapped_column(
        String(128),
        ForeignKey("items.id", ondelete="CASCADE"),
        primary_key=True,
    )
    list_id: Mapped[str] = mapped_column(
        String(128),
        ForeignKey("lists.id", ondelete="CASCADE"),
        primary_key=True,
    )
    is_deleted: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    item: Mapped[ItemModel] = relationship(back_populates="list_links")
    collection: Mapped[ListModel] = relationship(back_populates="item_links")

    __table_args__ = (
        Index("ix_item_lists_list_deleted", "list_id", "is_deleted"),
        Index("ix_item_lists_updated_at", "updated_at"),
    )


class ListModel(Base):
    """User-created organizational node: either a nested `folder` or a `list`."""

    __tablename__ = "lists"

    id: Mapped[str] = mapped_column(String(128), primary_key=True, default=new_id)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[str | None] = mapped_column(String(500), nullable=True)
    color_token: Mapped[str | None] = mapped_column(String(64), nullable=True)
    icon_token: Mapped[str | None] = mapped_column(String(64), nullable=True)
    parent_id: Mapped[str | None] = mapped_column(
        String(128),
        ForeignKey("lists.id", ondelete="CASCADE"),
        nullable=True,
    )
    item_type: Mapped[str] = mapped_column(
        String(16), nullable=False, default="list"
    )
    inherit_parent_properties: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )
    is_deleted: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    item_links: Mapped[list[ItemListLink]] = relationship(
        back_populates="collection", cascade="all, delete-orphan"
    )

    __table_args__ = (
        Index("ix_lists_is_deleted_updated_at", "is_deleted", "updated_at"),
        Index("ix_lists_parent_deleted", "parent_id", "is_deleted"),
        Index("ix_lists_type_deleted", "item_type", "is_deleted"),
    )


class ItemModel(Base):
    """Saved Instagram Reel or website URL."""

    __tablename__ = "items"

    id: Mapped[str] = mapped_column(String(128), primary_key=True, default=new_id)
    url: Mapped[str] = mapped_column(String(2048), nullable=False)
    source_type: Mapped[str] = mapped_column(String(32), nullable=False)
    title: Mapped[str | None] = mapped_column(String(300), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    tags: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    is_read: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_deleted: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    list_links: Mapped[list[ItemListLink]] = relationship(
        back_populates="item", cascade="all, delete-orphan"
    )

    __table_args__ = (
        Index("ix_items_is_deleted_updated_at", "is_deleted", "updated_at"),
        Index("ix_items_source_type", "source_type"),
    )


class PropertyDefinitionModel(Base):
    """Dynamic custom property schema attached to a folder or list."""

    __tablename__ = "property_definitions"

    id: Mapped[str] = mapped_column(String(128), primary_key=True, default=new_id)
    owner_type: Mapped[str] = mapped_column(String(16), nullable=False)
    owner_id: Mapped[str] = mapped_column(
        String(128),
        ForeignKey("lists.id", ondelete="CASCADE"),
        nullable=False,
    )
    key: Mapped[str] = mapped_column(String(64), nullable=False)
    label: Mapped[str] = mapped_column(String(120), nullable=False)
    type: Mapped[str] = mapped_column(String(24), nullable=False)
    options_json: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    position: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    is_deleted: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    __table_args__ = (
        Index("ix_prop_defs_owner_deleted", "owner_type", "owner_id", "is_deleted"),
        Index("ix_prop_defs_updated_at", "updated_at"),
    )


class ItemPropertyValueModel(Base):
    """Stored value for a single (item, property_definition) pair."""

    __tablename__ = "item_property_values"

    item_id: Mapped[str] = mapped_column(
        String(128),
        ForeignKey("items.id", ondelete="CASCADE"),
        primary_key=True,
    )
    property_id: Mapped[str] = mapped_column(
        String(128),
        ForeignKey("property_definitions.id", ondelete="CASCADE"),
        primary_key=True,
    )
    value_json: Mapped[object | None] = mapped_column(JSON, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    __table_args__ = (
        Index("ix_item_prop_values_updated_at", "updated_at"),
    )
