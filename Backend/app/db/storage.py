"""Adaptadores de almacenamiento: JSON local (desarrollo) y Supabase (producción).

Ambos exponen la misma interfaz. FastAPI solo conoce esta interfaz, de modo que
el cambio a Supabase no obliga a reescribir routers ni servicios.
"""

from __future__ import annotations

import json
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import quote

import httpx

from app.core.config import Settings

DATA_DIR = Path(__file__).resolve().parents[2] / "data"
OVERRIDES_DIR = DATA_DIR / "_overrides"

# Columnas editables por entidad (lista cerrada v1, ver Docs/SCHEMA_SUPABASE.md).
EDITABLE_COLUMNS: dict[str, tuple[str, ...]] = {
    "pokemon": (
        "name",
        "display_name",
        "description",
        "species",
        "height",
        "weight",
        "types",
        "hp",
        "attack",
        "defense",
        "sp_attack",
        "sp_defense",
        "speed",
        "abilities",
        "form_label",
        "form_name",
        "area",
        "area_notes",
    ),
    "abilities": ("name", "description", "sort_es"),
    "moves": (
        "name",
        "description",
        "power",
        "accuracy",
        "pp_cost",
        "category_key",
        "item_id",
        "tutor_index",
    ),
    "items": ("name", "category"),
    "quests": ("title", "description", "objectives", "resolution", "group_label"),
}

DATASET_NAMES: tuple[str, ...] = (
    "reloadex",
    "pokemonIndex",
    "teamData",
    "abilities",
    "legendaries",
    "moveCatalog",
    "movePp",
    "learnsets",
    "objectLocations",
    "itemGifts",
    "pokemonAreas",
    "quests",
    "puzzles",
    "guide",
    "faces",
    "formGroups",
    "equippableItems",
    "provenance",
)

EDITABLE_DATASETS: frozenset[str] = frozenset({"itemGifts", "guide", "pokemonAreas", "conquestRules"})


class StorageError(RuntimeError):
    pass


class LocalStorage:
    """Modo desarrollo: documentos en Backend/data/*.json y overrides en _overrides/."""

    mode = "local"

    def __init__(self) -> None:
        OVERRIDES_DIR.mkdir(parents=True, exist_ok=True)
        # publish_pending llama a set_document/upsert_entity dentro de su propia
        # sección crítica: necesitamos un lock reentrante para no bloquearnos.
        self._lock = threading.RLock()

    def list_dataset_names(self) -> list[str]:
        return sorted(path.stem for path in DATA_DIR.glob("*.json") if not path.name.startswith("_"))

    def get_document(self, name: str) -> Any:
        path = DATA_DIR / f"{name}.json"
        if not path.exists():
            raise KeyError(name)
        return json.loads(path.read_text(encoding="utf-8"))

    def set_document(self, name: str, document: Any) -> None:
        path = DATA_DIR / f"{name}.json"
        with self._lock:
            path.write_text(json.dumps(document, ensure_ascii=False, indent=2), encoding="utf-8")

    def _overrides_path(self, table: str) -> Path:
        return OVERRIDES_DIR / f"{table}.json"

    def list_entity_overrides(self, table: str) -> dict[str, dict[str, Any]]:
        path = self._overrides_path(table)
        if not path.exists():
            return {}
        return json.loads(path.read_text(encoding="utf-8"))

    def get_entity_override(self, table: str, key: str) -> dict[str, Any] | None:
        return self.list_entity_overrides(table).get(str(key))

    def upsert_entity(self, table: str, key: str, patch: dict[str, Any]) -> dict[str, Any]:
        with self._lock:
            overrides = self.list_entity_overrides(table)
            current = dict(overrides.get(str(key), {}))
            current.update(patch)
            overrides[str(key)] = current
            self._overrides_path(table).write_text(
                json.dumps(overrides, ensure_ascii=False, indent=2), encoding="utf-8"
            )
        return current

    def get_profile(self, user_id: str) -> dict[str, Any] | None:
        # En local el token de desarrollo ya implica rol admin (ver deps.py).
        return None

    def _meta_path(self) -> Path:
        return OVERRIDES_DIR / "meta.json"

    def get_meta(self, key: str) -> str | None:
        path = self._meta_path()
        if not path.exists():
            return None
        try:
            value = json.loads(path.read_text(encoding="utf-8")).get(key)
        except (ValueError, OSError):
            return None
        return str(value) if value is not None else None

    def set_meta(self, key: str, value: str) -> None:
        with self._lock:
            data: dict[str, Any] = {}
            if self._meta_path().exists():
                try:
                    data = json.loads(self._meta_path().read_text(encoding="utf-8"))
                except (ValueError, OSError):
                    data = {}
            data[key] = value
            self._meta_path().write_text(
                json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8"
            )

    def _pending_path(self) -> Path:
        return OVERRIDES_DIR / "pending.json"

    def _releases_path(self) -> Path:
        return OVERRIDES_DIR / "releases.json"

    def list_pending_changes(self) -> dict[str, dict[str, dict[str, Any]]]:
        if not self._pending_path().exists():
            return {}
        return json.loads(self._pending_path().read_text(encoding="utf-8"))

    def upsert_pending_change(
        self, table: str, key: str, patch: dict[str, Any]
    ) -> dict[str, Any]:
        with self._lock:
            pending = self.list_pending_changes()
            current = dict(pending.get(table, {}).get(str(key), {}))
            current.update(patch)
            pending.setdefault(table, {})[str(key)] = current
            self._pending_path().write_text(
                json.dumps(pending, ensure_ascii=False, indent=2), encoding="utf-8"
            )
        return current

    def clear_pending_changes(self) -> None:
        with self._lock:
            self._pending_path().write_text("{}", encoding="utf-8")

    def publish_pending(
        self,
        version: str | None,
        description: str | None,
        published_by: str | None = None,
    ) -> dict[str, Any]:
        pending = self.list_pending_changes()
        changes: list[dict[str, Any]] = []
        final_version = str(
            version
            or self.get_meta("app_version")
            or (self.get_latest_release() or {}).get("version")
            or "1.0.0"
        )
        with self._lock:
            for table, rows in pending.items():
                for key, patch in rows.items():
                    if table == "datasets":
                        document = patch.get("document")
                        if document is None:
                            document = self.get_document(key)
                        if key == "pokemonAreas" and "map_locations" in patch:
                            document = dict(document)
                            document["mapLocations"] = patch["map_locations"]
                        self.set_document(key, document)
                    else:
                        self.upsert_entity(table, key, patch)
                    changes.append({"table": table, "id": key, "patch": patch})
            releases: list[dict[str, Any]] = []
            if self._releases_path().exists():
                try:
                    releases = json.loads(self._releases_path().read_text(encoding="utf-8"))
                except (ValueError, OSError):
                    releases = []
            published_at = datetime.now(timezone.utc).isoformat()
            release = {
                "version": final_version,
                "description": description or "",
                "changes": changes,
                "published_by": published_by,
                "published_at": published_at,
            }
            releases.append(release)
            self._releases_path().write_text(
                json.dumps(releases, ensure_ascii=False, indent=2), encoding="utf-8"
            )
            self._pending_path().write_text("{}", encoding="utf-8")
        self.set_meta("app_version", final_version)
        self.set_meta("content_version", published_at)
        return release

    def get_latest_release(self) -> dict[str, Any] | None:
        if not self._releases_path().exists():
            return None
        try:
            releases = json.loads(self._releases_path().read_text(encoding="utf-8"))
        except (ValueError, OSError):
            return None
        return releases[-1] if releases else None


class SupabaseStorage:
    """Producción: PostgREST sobre Supabase usando la service role key."""

    mode = "supabase"

    def __init__(self, settings: Settings) -> None:
        if not settings.supabase_url or not settings.supabase_service_role_key:
            raise StorageError(
                "Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY para RELOADEX_STORAGE=supabase"
            )
        self._base = settings.supabase_url.rstrip("/")
        key = settings.supabase_service_role_key
        self._headers = {
            "apikey": key,
            "Authorization": f"Bearer {key}",
            "Content-Type": "application/json",
        }

    def _request(self, method: str, path: str, **kwargs: Any) -> httpx.Response:
        headers = dict(self._headers)
        headers.update(kwargs.pop("headers", {}))
        try:
            response = httpx.request(
                method, f"{self._base}{path}", headers=headers, timeout=30.0, **kwargs
            )
        except httpx.HTTPError as exc:
            raise StorageError(f"Error de red con Supabase: {exc}") from exc
        if response.is_error:
            raise StorageError(f"{method} {path}: {response.status_code} {response.text[:300]}")
        return response

    def list_dataset_names(self) -> list[str]:
        rows = self._request("GET", "/rest/v1/datasets?select=name").json()
        return [row["name"] for row in rows]

    def get_document(self, name: str) -> Any:
        rows = self._request(
            "GET", f"/rest/v1/datasets?name=eq.{quote(name)}&select=document"
        ).json()
        if not rows:
            # Este dataset puede estrenarse antes de ejecutar de nuevo el seed
            # en el proyecto Supabase existente. El JSON versionado permite que
            # la pantalla siga disponible hasta que el primer admin lo publique.
            if name == "conquestRules":
                path = DATA_DIR / f"{name}.json"
                if path.exists():
                    return json.loads(path.read_text(encoding="utf-8"))
            raise KeyError(name)
        return rows[0]["document"]

    def set_document(self, name: str, document: Any) -> None:
        response = self._request(
            "PATCH",
            f"/rest/v1/datasets?name=eq.{quote(name)}",
            json={"document": document},
            headers={"Prefer": "return=representation"},
        )
        if response.json():
            return
        # A dataset introduced after the initial seed has no row yet. Create it
        # on first publish so subsequent reads use Supabase as the source.
        self._request(
            "POST",
            "/rest/v1/datasets",
            json={"name": name, "document": document, "description": "Editable app dataset", "version": "1.0.0"},
            headers={"Prefer": "resolution=merge-duplicates,return=minimal"},
        )

    def _select_columns(self, table: str) -> str:
        return "id," + ",".join(EDITABLE_COLUMNS[table])

    def list_entity_overrides(self, table: str) -> dict[str, dict[str, Any]]:
        # PostgREST devuelve como máximo 1000 filas por petición. Sin paginación,
        # una fila editada recientemente puede quedar fuera de esa primera página
        # y el cambio no se reflejaría en los datasets. Pedimos todas las páginas
        # con orden estable por id.
        select = self._select_columns(table)
        overrides: dict[str, dict[str, Any]] = {}
        batch_size = 1000
        for start in range(0, 100000, batch_size):
            response = self._request(
                "GET",
                f"/rest/v1/{table}?select={select}&order=id.asc",
                headers={
                    "Range": f"{start}-{start + batch_size - 1}",
                    "Prefer": "count=exact",
                },
            )
            rows = response.json()
            for row in rows:
                overrides[str(row["id"])] = {
                    key: value for key, value in row.items() if value is not None
                }
            if len(rows) < batch_size:
                break
        return overrides

    def get_entity_override(self, table: str, key: str) -> dict[str, Any] | None:
        rows = self._request(
            "GET",
            f"/rest/v1/{table}?id=eq.{quote(str(key))}&select={self._select_columns(table)}",
        ).json()
        if not rows:
            return None
        return {k: v for k, v in rows[0].items() if v is not None}

    def upsert_entity(self, table: str, key: str, patch: dict[str, Any]) -> dict[str, Any]:
        response = self._request(
            "PATCH",
            f"/rest/v1/{table}?id=eq.{quote(str(key))}",
            json=patch,
            headers={"Prefer": "return=representation"},
        )
        rows = response.json()
        if not rows:
            self._request("POST", f"/rest/v1/{table}", json={"id": key, **patch})
            return {"id": key, **patch}
        return rows[0]

    def get_profile(self, user_id: str) -> dict[str, Any] | None:
        rows = self._request(
            "GET", f"/rest/v1/profiles?id=eq.{quote(str(user_id))}&select=role"
        ).json()
        return rows[0] if rows else None

    def get_meta(self, key: str) -> str | None:
        rows = self._request(
            "GET", f"/rest/v1/app_meta?key=eq.{quote(key)}&select=value"
        ).json()
        return str(rows[0]["value"]) if rows else None

    def set_meta(self, key: str, value: str) -> None:
        rows = self._request(
            "PATCH",
            f"/rest/v1/app_meta?key=eq.{quote(key)}",
            json={"value": value},
            headers={"Prefer": "return=representation"},
        ).json()
        if not rows:
            self._request(
                "POST", "/rest/v1/app_meta", json={"key": key, "value": value}
            )

    # Los pendientes y los releases viven en app_meta (jsonb). No hace falta
    # crear tablas nuevas y solo la service role puede escribirlos: el frontend
    # nunca recibe los cambios todavía no publicados.
    def _get_json_meta(self, key: str, default: Any) -> Any:
        rows = self._request(
            "GET", f"/rest/v1/app_meta?key=eq.{quote(key)}&select=value"
        ).json()
        if not rows:
            return default
        value = rows[0]["value"]
        if isinstance(value, str):
            try:
                return json.loads(value)
            except ValueError:
                return default
        return value

    def _set_json_meta(self, key: str, value: Any) -> None:
        rows = self._request(
            "PATCH",
            f"/rest/v1/app_meta?key=eq.{quote(key)}",
            json={"value": value},
            headers={"Prefer": "return=representation"},
        ).json()
        if not rows:
            self._request(
                "POST", "/rest/v1/app_meta", json={"key": key, "value": value}
            )

    def list_pending_changes(self) -> dict[str, dict[str, dict[str, Any]]]:
        value = self._get_json_meta("admin_pending_changes", {})
        return value if isinstance(value, dict) else {}

    def upsert_pending_change(
        self, table: str, key: str, patch: dict[str, Any]
    ) -> dict[str, Any]:
        pending = self.list_pending_changes()
        current = dict(pending.get(table, {}).get(str(key), {}))
        current.update(patch)
        pending.setdefault(table, {})[str(key)] = current
        self._set_json_meta("admin_pending_changes", pending)
        return current

    def clear_pending_changes(self) -> None:
        self._set_json_meta("admin_pending_changes", {})

    def publish_pending(
        self,
        version: str | None,
        description: str | None,
        published_by: str | None = None,
    ) -> dict[str, Any]:
        pending = self.list_pending_changes()
        changes: list[dict[str, Any]] = []
        for table, rows in pending.items():
            for key, patch in rows.items():
                if table == "datasets":
                    document = patch.get("document")
                    if document is None:
                        document = self.get_document(key)
                    if key == "pokemonAreas" and "map_locations" in patch:
                        document = dict(document)
                        document["mapLocations"] = patch["map_locations"]
                    self.set_document(key, document)
                else:
                    self.upsert_entity(table, key, patch)
                changes.append({"table": table, "id": key, "patch": patch})
        # La misma versión puede publicarse muchas veces: cada cambio se identifica
        # por content_version/published_at, no por un número de versión nuevo.
        final_version = str(
            version
            or self.get_meta("app_version")
            or (self.get_latest_release() or {}).get("version")
            or "1.0.0"
        )
        stored = self._get_json_meta("admin_releases", [])
        releases = stored if isinstance(stored, list) else []
        published_at = datetime.now(timezone.utc).isoformat()
        release: dict[str, Any] = {
            "version": final_version,
            "description": description or "",
            "changes": changes,
            "published_by": published_by,
            "published_at": published_at,
        }
        releases.append(release)
        self._set_json_meta("admin_releases", releases)
        self.clear_pending_changes()
        self.set_meta("app_version", final_version)
        self.set_meta("content_version", published_at)
        return release

    def get_latest_release(self) -> dict[str, Any] | None:
        stored = self._get_json_meta("admin_releases", [])
        if not isinstance(stored, list) or not stored:
            return None
        return stored[-1]
