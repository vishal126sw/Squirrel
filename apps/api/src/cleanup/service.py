"""Service logic for duplicate URL detection and on-demand dead-link scanning."""

from __future__ import annotations

import socket
import urllib.error
import urllib.parse
import urllib.request
from sqlalchemy import select
from sqlalchemy.orm import Session

from src.cleanup.schemas import (
    CleanupBreadcrumb,
    DeadLinkHit,
    DeadLinksResponse,
    DuplicateCopy,
    DuplicateGroup,
    DuplicatesResponse,
)
from src.db.models import ItemListLink, ItemModel, ListModel

TRACKING_PARAMS = {
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_term",
    "utm_content",
    "fbclid",
    "gclid",
    "igsh",
    "igshid",
    "avpt",
}


def normalize_url(raw: str) -> str:
    """Normalize a URL for reliable duplicate detection."""
    try:
        parsed = urllib.parse.urlsplit(raw.strip())
    except ValueError:
        return raw.strip().lower()

    scheme = parsed.scheme.lower() or "https"
    netloc = parsed.netloc.lower()
    if netloc.startswith("www."):
        netloc = netloc[4:]

    path = parsed.path.rstrip("/") or "/"
    query_pairs = [
        (k, v)
        for k, v in urllib.parse.parse_qsl(parsed.query, keep_blank_values=False)
        if k.lower() not in TRACKING_PARAMS
    ]
    query_pairs.sort()
    query = urllib.parse.urlencode(query_pairs)
    return urllib.parse.urlunsplit((scheme, netloc, path, query, ""))


def _build_breadcrumbs(
    node_id: str | None, nodes_by_id: dict[str, ListModel]
) -> list[CleanupBreadcrumb]:
    trail: list[CleanupBreadcrumb] = []
    seen: set[str] = set()
    cur = node_id
    while cur and cur not in seen:
        seen.add(cur)
        node = nodes_by_id.get(cur)
        if node is None:
            break
        trail.append(
            CleanupBreadcrumb(
                id=node.id,
                name=node.name,
                item_type="folder" if node.item_type == "folder" else "list",
            )
        )
        cur = node.parent_id
    trail.reverse()
    return trail


def _load_context(db: Session):
    active_nodes = (
        db.execute(select(ListModel).where(ListModel.is_deleted.is_(False)))
        .scalars()
        .all()
    )
    nodes_by_id = {n.id: n for n in active_nodes}

    links = db.execute(
        select(ItemListLink.item_id, ItemListLink.list_id).where(
            ItemListLink.is_deleted.is_(False)
        )
    ).all()
    primary_list_by_item: dict[str, str] = {}
    for item_id, list_id in links:
        if item_id not in primary_list_by_item and list_id in nodes_by_id:
            primary_list_by_item[item_id] = list_id

    items = (
        db.execute(
            select(ItemModel)
            .where(ItemModel.is_deleted.is_(False))
            .order_by(ItemModel.created_at.asc())
        )
        .scalars()
        .all()
    )
    return items, nodes_by_id, primary_list_by_item


def find_duplicate_items(db: Session) -> DuplicatesResponse:
    """Group active Acorns sharing the same normalized URL."""
    items, nodes_by_id, primary_list_by_item = _load_context(db)
    buckets: dict[str, list[ItemModel]] = {}

    for item in items:
        norm = normalize_url(item.url)
        buckets.setdefault(norm, []).append(item)

    groups: list[DuplicateGroup] = []
    extra_copies = 0

    for norm_url, rows in buckets.items():
        if len(rows) < 2:
            continue

        copies: list[DuplicateCopy] = []
        distinct_locations: set[str | None] = set()
        for row in rows:
            list_id = primary_list_by_item.get(row.id)
            list_node = nodes_by_id.get(list_id) if list_id else None
            distinct_locations.add(list_id)
            copies.append(
                DuplicateCopy(
                    id=row.id,
                    title=row.title,
                    url=row.url,
                    source_type=row.source_type,
                    list_id=list_id,
                    list_name=list_node.name if list_node else None,
                    breadcrumbs=_build_breadcrumbs(list_id, nodes_by_id)
                    if list_id
                    else [],
                    created_at=row.created_at.isoformat(),
                )
            )

        scope = "same_collection" if len(distinct_locations) == 1 else "cross_collection"
        groups.append(
            DuplicateGroup(
                normalized_url=norm_url,
                scope=scope,
                copies=copies,
            )
        )
        extra_copies += len(copies) - 1

    groups.sort(key=lambda g: len(g.copies), reverse=True)
    return DuplicatesResponse(
        groups=groups,
        total_duplicate_groups=len(groups),
        total_extra_copies=extra_copies,
    )


def _probe_url(url: str, timeout: float = 4.0) -> tuple[int | None, str | None]:
    """Return `(status_code, error_reason)` if URL appears dead/unreachable, else `(code, None)`."""
    parsed = urllib.parse.urlsplit(url)
    if parsed.scheme.lower() not in ("http", "https"):
        return None, "Unsupported URL scheme"

    headers = {
        "User-Agent": "SquirrelHealthCheck/0.1 (+local-first)",
        "Accept": "*/*",
    }

    for method in ("HEAD", "GET"):
        req = urllib.request.Request(url, headers=headers, method=method)
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                code = int(getattr(resp, "status", 200))
                if code in (404, 410):
                    return code, f"HTTP {code} Not Found"
                return code, None
        except urllib.error.HTTPError as exc:
            if exc.code == 405 and method == "HEAD":
                continue
            if exc.code in (404, 410):
                return exc.code, f"HTTP {exc.code}"
            if exc.code >= 500:
                return exc.code, f"Server error (HTTP {exc.code})"
            # 401/403 often indicate bot protection rather than a dead link.
            return exc.code, None
        except socket.timeout:
            return None, "Connection timed out"
        except urllib.error.URLError as exc:
            if isinstance(exc.reason, socket.timeout):
                return None, "Connection timed out"
            return None, "Unreachable host"
        except Exception:
            return None, "Request failed"

    return None, None


def scan_dead_links(db: Session, max_items: int | None = None) -> DeadLinksResponse:
    """On-demand scan of saved URLs for 404/410/timeout/unreachable errors."""
    items, nodes_by_id, primary_list_by_item = _load_context(db)
    if max_items is not None:
        truncated = len(items) > max_items
        subset = items[:max_items]
    else:
        truncated = False
        subset = items

    probe_cache: dict[str, tuple[int | None, str | None]] = {}
    dead_hits: list[DeadLinkHit] = []

    for item in subset:
        if item.url not in probe_cache:
            probe_cache[item.url] = _probe_url(item.url)
        status_code, reason = probe_cache[item.url]
        if reason is not None:
            list_id = primary_list_by_item.get(item.id)
            list_node = nodes_by_id.get(list_id) if list_id else None
            dead_hits.append(
                DeadLinkHit(
                    id=item.id,
                    title=item.title,
                    url=item.url,
                    source_type=item.source_type,
                    status_code=status_code,
                    reason=reason,
                    list_id=list_id,
                    list_name=list_node.name if list_node else None,
                    breadcrumbs=_build_breadcrumbs(list_id, nodes_by_id)
                    if list_id
                    else [],
                )
            )

    return DeadLinksResponse(
        checked_count=len(subset),
        dead_links=dead_hits,
        truncated=truncated,
    )
