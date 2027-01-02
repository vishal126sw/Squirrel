"""FastAPI router for `GET /v1/export`."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from sqlalchemy.orm import Session

from src.db.session import get_db
from src.export import service

router = APIRouter(prefix="/v1/export", tags=["export"])


@router.get("", operation_id="export_data")
def export_data(
    format: Literal["json", "md"] = Query(default="json"),
    scope: str = Query(default="all", min_length=1, max_length=128),
    db: Session = Depends(get_db),
) -> Response:
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    payload = service.build_export_payload(db, scope=scope)

    if format == "md":
        body = service.render_markdown_export(payload)
        return Response(
            content=body,
            media_type="text/markdown; charset=utf-8",
            headers={
                "Content-Disposition": f'attachment; filename="squirrel-export-{today}.md"',
            },
        )

    body = service.serialize_json_export(payload)
    return Response(
        content=body,
        media_type="application/json; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="squirrel-export-{today}.json"',
        },
    )
