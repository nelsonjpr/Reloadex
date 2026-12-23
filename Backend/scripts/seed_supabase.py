"""Siembra Supabase desde los JSON canónicos de Backend/data (Fase 2).

Idempotente: usa upsert (merge-duplicates), se puede ejecutar las veces que
haga falta. Nunca envía la service role key al frontend.

Uso:
    cd Backend
    python scripts/seed_supabase.py            # seed real (requiere .env)
    python scripts/seed_supabase.py --dry-run  # solo valida y muestra conteos
"""

from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterable

import httpx

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
DATA = ROOT / "data"

DOCUMENT_DATASETS = (
    "learnsets",
    "guide",
    "faces",
    "legendaries",
    "itemGifts",
    "pokemonAreas",
    "movePp",
    "provenance",
    "reloadex",
    "pokemonIndex",
    "teamData",
    "moveCatalog",
    "objectLocations",
    "quests",
    "puzzles",
    "abilities",
    "formGroups",
    "equippableItems",
    "conquestRules",
)

BATCH_SIZE = 250


def load(name: str) -> Any:
    return json.loads((DATA / f"{name}.json").read_text(encoding="utf-8"))


def _evolution_id(value: Any) -> int | None:
    """El dataset trae prevEvolution como objeto; la columna SQL guarda su id."""
    if value is None:
        return None
    if isinstance(value, dict):
        value = value.get("id")
    elif isinstance(value, list) and value:
        first = value[0]
        value = first.get("id") if isinstance(first, dict) else first
    try:
        return int(value) if value is not None and value != "" else None
    except (TypeError, ValueError):
        return None


def pokemon_rows() -> list[dict[str, Any]]:
    rows = []
    for raw in load("reloadex"):
        stats = raw.get("stats") or {}
        rows.append({
            "id": int(raw["id"]),
            "name": raw.get("name") or "",
            "display_name": raw.get("displayName") or raw.get("name") or "",
            "description": raw.get("description"),
            "species": raw.get("species"),
            "height": raw.get("height"),
            "weight": raw.get("weight"),
            "types": raw.get("types") or [],
            "hp": stats.get("hp", 0),
            "attack": stats.get("attack", 0),
            "defense": stats.get("defense", 0),
            "sp_attack": stats.get("spAttack", 0),
            "sp_defense": stats.get("spDefense", 0),
            "speed": stats.get("speed", 0),
            "abilities": raw.get("abilities") or [],
            "form": raw.get("form"),
            "base_form": raw.get("baseForm"),
            "form_label": raw.get("formLabel"),
            "form_name": raw.get("formName"),
            "generation": raw.get("generation"),
            "region": raw.get("region"),
            "evolution_known": bool(raw.get("evolutionKnown")),
            "prev_evolution": _evolution_id(raw.get("prevEvolution")),
            "evolutions": raw.get("evolutions") or [],
            "sprite": raw.get("sprite") or {},
            "area_notes": [],
            "raw": raw,
            "source_fields": {
                "nameSource": raw.get("nameSource"),
                "statsSource": raw.get("statsSource"),
                "typesSource": raw.get("typesSource"),
            },
        })
    return rows


def ability_rows() -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    used_keys: set[str] = set()
    for raw in load("abilities"):
        key = str(raw["key"])
        # El dataset tiene dos "As One" con ids distintos; la columna es unique.
        if key in used_keys:
            key = f"{key}-{raw['id']}"
        used_keys.add(key)
        rows.append(
            {
                "id": int(raw["id"]),
                "key": key,
                "name": raw["name"],
                "description": raw.get("description"),
                "sort_es": raw.get("sortEs"),
                "raw": raw,
            }
        )
    return rows


def move_rows() -> list[dict[str, Any]]:
    return [
        {
            "id": raw["id"],
            "internal_id": raw.get("internalId"),
            "name": raw.get("name") or raw["id"],
            "type": raw.get("type"),
            "power": raw.get("power"),
            "accuracy": raw.get("accuracy"),
            "category": raw.get("category"),
            "description": raw.get("description"),
            "category_key": raw.get("categoryKey"),
            "item_id": raw.get("itemId"),
            "tutor_index": raw.get("tutorIndex"),
            "pp_cost": raw.get("ppCost"),
            "raw": raw,
        }
        for raw in load("moveCatalog")["moves"]
    ]


def item_rows() -> list[dict[str, Any]]:
    return [
        {
            "id": int(raw["id"]),
            "name": raw.get("name") or "",
            "category": raw.get("category"),
            "locations": raw.get("locations") or [],
            "raw": raw,
        }
        for raw in load("objectLocations")["items"]
    ]


def quest_rows() -> list[dict[str, Any]]:
    return [
        {
            "id": raw["id"],
            "game_id": raw.get("gameId"),
            "group_key": raw.get("group"),
            "group_label": raw.get("groupLabel"),
            "title": raw.get("title") or raw["id"],
            "description": raw.get("description"),
            "objectives": raw.get("objectives") or [],
            "resolution": raw.get("resolution"),
            "raw": raw,
        }
        for raw in load("quests")["quests"]
    ]


class Seeder:
    def __init__(self, url: str, key: str) -> None:
        self.base = url.rstrip("/")
        self.headers = {
            "apikey": key,
            "Authorization": f"Bearer {key}",
            "Content-Type": "application/json",
        }
        self.client = httpx.Client(timeout=60.0, headers=self.headers)

    def upsert(
        self, table: str, rows: Iterable[dict[str, Any]], overwrite: bool = True
    ) -> int:
        rows = list(rows)
        # Por defecto no se pisan ediciones hechas desde el admin: solo se
        # insertan filas que falten. --force sí sobrescribe con el JSON canónico.
        resolution = "merge-duplicates" if overwrite else "ignore-duplicates"
        for start in range(0, len(rows), BATCH_SIZE):
            batch = rows[start : start + BATCH_SIZE]
            response = self.client.post(
                f"{self.base}/rest/v1/{table}",
                json=batch,
                headers={"Prefer": f"resolution={resolution},return=minimal"},
            )
            if response.is_error:
                raise RuntimeError(f"upsert {table}: {response.status_code} {response.text[:400]}")
        return len(rows)

    def count(self, table: str) -> int:
        response = self.client.get(
            f"{self.base}/rest/v1/{table}",
            headers={"Prefer": "count=exact"},
        )
        if response.is_error:
            raise RuntimeError(f"count {table}: {response.status_code} {response.text[:400]}")
        content_range = response.headers.get("content-range", "")
        return int(content_range.split("/")[-1]) if "/" in content_range else len(response.json())


def expected_counts() -> dict[str, int]:
    return {
        "pokemon": len(load("reloadex")),
        "abilities": len(load("abilities")),
        "moves": len(load("moveCatalog")["moves"]),
        "items": len(load("objectLocations")["items"]),
        "quests": len(load("quests")["quests"]),
        "datasets": len(DOCUMENT_DATASETS),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Siembra Supabase con los datos de Reloadex")
    parser.add_argument("--dry-run", action="store_true", help="No hace requests; muestra conteos esperados")
    parser.add_argument("--verify-only", action="store_true", help="Solo comprueba conteos en Supabase")
    parser.add_argument(
        "--force",
        action="store_true",
        help="Sobrescribe también las filas existentes con el JSON canónico",
    )
    args = parser.parse_args()

    expected = expected_counts()
    print("Conteos esperados (repo fuente):")
    for name, value in expected.items():
        print(f"  {name}: {value}")

    if args.dry_run:
        return

    from app.core.config import get_settings

    settings = get_settings()
    if settings.storage != "supabase" or not settings.supabase_url or not settings.supabase_service_role_key:
        raise SystemExit(
            "Configura SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en Backend/.env "
            "y RELOADEX_STORAGE=supabase antes de sembrar."
        )

    seeder = Seeder(settings.supabase_url, settings.supabase_service_role_key)

    if not args.verify_only:
        written = {
            "pokemon": seeder.upsert("pokemon", pokemon_rows(), overwrite=args.force),
            "abilities": seeder.upsert("abilities", ability_rows(), overwrite=args.force),
            "moves": seeder.upsert("moves", move_rows(), overwrite=args.force),
            "items": seeder.upsert("items", item_rows(), overwrite=args.force),
            "quests": seeder.upsert("quests", quest_rows(), overwrite=args.force),
            "datasets": seeder.upsert(
                "datasets",
                [
                    {
                        "name": name,
                        "document": load(name),
                        "description": "Documento canónico migrado desde el repo fuente",
                        "version": "1.0.0",
                    }
                    for name in DOCUMENT_DATASETS
                ],
                overwrite=args.force,
            ),
        }
        seeder.upsert(
            "app_meta",
            [
                {"key": "content_version", "value": datetime.now(timezone.utc).isoformat()},
                {"key": "provenance", "value": load("provenance")},
            ],
        )
        print("Filas escritas:", written)

    print("Conteos en Supabase:")
    mismatches = []
    for name, expected_value in expected.items():
        actual = seeder.count(name)
        status = "OK" if actual == expected_value else "DESAJUSTE"
        print(f"  {name}: {actual}/{expected_value} {status}")
        if actual != expected_value:
            mismatches.append(name)
    if mismatches:
        raise SystemExit(f"Verificación fallida: {', '.join(mismatches)}")
    print("Semilla verificada correctamente.")


if __name__ == "__main__":
    main()
