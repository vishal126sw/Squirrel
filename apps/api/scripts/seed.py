"""CLI tool to seed Squirrel's local SQLite database with reusable test scenarios.

Usage (inside Docker or local venv from `apps/api`):
    python scripts/seed.py --list
    python scripts/seed.py small
    python scripts/seed.py deep_inheritance --reset
    python scripts/seed.py stash_health --reset
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import sys
from typing import Any

from sqlalchemy import delete

API_ROOT = Path(__file__).resolve().parent.parent
if str(API_ROOT) not in sys.path:
    sys.path.insert(0, str(API_ROOT))

from src.db.models import (  # noqa: E402
    ItemListLink,
    ItemModel,
    ItemPropertyValueModel,
    ListModel,
    PropertyDefinitionModel,
)
from src.db.session import SessionLocal, init_db  # noqa: E402
from src.items import service as items_service  # noqa: E402
from src.items.schemas import SaveItemRequest, UpdateItemRequest  # noqa: E402
from src.lists import service as lists_service  # noqa: E402
from src.lists.schemas import CreateListRequest  # noqa: E402
from src.properties import service as props_service  # noqa: E402
from src.properties.schemas import CreatePropertyRequest  # noqa: E402

SCENARIOS_DIR = API_ROOT / "seeds" / "scenarios"


def list_scenarios() -> list[Path]:
    if not SCENARIOS_DIR.exists():
        return []
    return sorted(SCENARIOS_DIR.glob("*.json"))


def reset_database(db: Any) -> None:
    db.execute(delete(ItemPropertyValueModel))
    db.execute(delete(ItemListLink))
    db.execute(delete(PropertyDefinitionModel))
    db.execute(delete(ItemModel))
    db.execute(delete(ListModel))
    db.commit()
    print("Cleared existing database rows.")


def _create_traits(
    db: Any,
    owner_type: str,
    owner_id: str,
    traits: list[dict[str, Any]],
) -> dict[str, str]:
    label_to_id: dict[str, str] = {}
    for trait in traits:
        created, err = props_service.create_property(
            db,
            CreatePropertyRequest(
                owner_type=owner_type,  # type: ignore[arg-type]
                owner_id=owner_id,
                label=trait["label"],
                type=trait["type"],
                options=trait.get("options", []),
            ),
        )
        if err or created is None:
            raise RuntimeError(f"Failed to create trait '{trait['label']}': {err}")
        label_to_id[trait["label"]] = created.id
    return label_to_id


def _seed_stash(
    db: Any,
    scenario_name: str,
    stash_def: dict[str, Any],
    parent_id: str | None = None,
    inherited_traits: dict[str, str] | None = None,
) -> None:
    created, err = lists_service.create_collection(
        db,
        CreateListRequest(
            name=stash_def["name"],
            description=stash_def.get("description"),
            parent_id=parent_id,
            item_type="folder",
            inherit_parent_properties=bool(
                stash_def.get("inherit_parent_properties", False)
            ),
        ),
    )
    if err or created is None:
        raise RuntimeError(f"Failed to create stash '{stash_def['name']}': {err}")

    active_traits = dict(inherited_traits) if (
        inherited_traits and stash_def.get("inherit_parent_properties", False)
    ) else {}
    own_traits = _create_traits(db, "folder", created.id, stash_def.get("traits", []))
    active_traits.update(own_traits)

    for col_def in stash_def.get("collections", []):
        _seed_collection(db, scenario_name, col_def, created.id, active_traits)

    for child_def in stash_def.get("children", []):
        _seed_stash(db, scenario_name, child_def, created.id, active_traits)


def _seed_collection(
    db: Any,
    scenario_name: str,
    col_def: dict[str, Any],
    parent_id: str | None,
    inherited_traits: dict[str, str] | None,
) -> None:
    created, err = lists_service.create_collection(
        db,
        CreateListRequest(
            name=col_def["name"],
            description=col_def.get("description"),
            parent_id=parent_id,
            item_type="list",
            inherit_parent_properties=bool(
                col_def.get("inherit_parent_properties", False)
            ),
        ),
    )
    if err or created is None:
        raise RuntimeError(f"Failed to create collection '{col_def['name']}': {err}")

    active_traits = dict(inherited_traits) if (
        inherited_traits and col_def.get("inherit_parent_properties", False)
    ) else {}
    own_traits = _create_traits(db, "list", created.id, col_def.get("traits", []))
    active_traits.update(own_traits)

    seed_tag = f"seed:{scenario_name}"
    for acorn in col_def.get("acorns", []):
        tags = list(dict.fromkeys([*(acorn.get("tags", [])), seed_tag]))
        saved = items_service.save_item(
            db,
            SaveItemRequest(
                url=acorn["url"],
                source_type=acorn.get("source_type", "web"),
                title=acorn.get("title"),
                notes=acorn.get("notes"),
                tags=tags,
                list_id=created.id,
            ),
        )
        if saved is None:
            raise RuntimeError(f"Failed to save acorn '{acorn['url']}'")
        raw_values = acorn.get("trait_values") or {}
        if raw_values:
            mapped: dict[str, Any] = {}
            for label, val in raw_values.items():
                prop_id = active_traits.get(label)
                if prop_id:
                    mapped[prop_id] = val
            if mapped:
                updated, upd_err = items_service.update_item(
                    db,
                    saved.id,
                    UpdateItemRequest(properties=mapped),
                )
                if upd_err or updated is None:
                    raise RuntimeError(
                        f"Failed to set traits on '{acorn['url']}': {upd_err}"
                    )


def _count_scenario(data: dict[str, Any]) -> tuple[int, int, int]:
    stashes = 0
    collections = 0
    acorns = 0

    def walk_collection(col: dict[str, Any]) -> None:
        nonlocal collections, acorns
        collections += 1
        acorns += len(col.get("acorns", []))

    def walk_stash(stash: dict[str, Any]) -> None:
        nonlocal stashes
        stashes += 1
        for col in stash.get("collections", []):
            walk_collection(col)
        for child in stash.get("children", []):
            walk_stash(child)

    for top in data.get("stashes", []):
        walk_stash(top)
    return stashes, collections, acorns


def main() -> int:
    parser = argparse.ArgumentParser(description="Seed Squirrel test scenarios.")
    parser.add_argument("scenario", nargs="?", help="Scenario name (without .json)")
    parser.add_argument(
        "--reset",
        action="store_true",
        help="Clear existing database rows before seeding.",
    )
    parser.add_argument(
        "--list",
        action="store_true",
        help="List available scenarios.",
    )
    args = parser.parse_args()

    if args.list or not args.scenario:
        print("Available scenarios:")
        for path in list_scenarios():
            data = json.loads(path.read_text(encoding="utf-8-sig"))
            st, co, ac = _count_scenario(data)
            print(f"  - {path.stem}: {data.get('description', '')}")
            print(f"      {st} stashes, {co} collections, {ac} acorns")
        return 0

    scenario_path = SCENARIOS_DIR / f"{args.scenario}.json"
    if not scenario_path.exists():
        print(f"Scenario '{args.scenario}' not found at {scenario_path}", file=sys.stderr)
        return 1

    scenario = json.loads(scenario_path.read_text(encoding="utf-8-sig"))
    init_db()

    with SessionLocal() as db:
        if args.reset:
            reset_database(db)
        for stash_def in scenario.get("stashes", []):
            _seed_stash(db, args.scenario, stash_def)

    print(f"Seeded scenario '{args.scenario}' successfully.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
