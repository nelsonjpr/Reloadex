"""Endpoints de administración (JWT Supabase + rol admin).

Las ediciones se guardan como pendientes: no cambian lo que ven los usuarios
hasta que el admin llama a /publish con versión y descripción opcional.
"""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.v1.deps import get_storage, require_admin
from app.db.storage import EDITABLE_DATASETS, StorageError
from app.schemas.admin import (
    AbilityPatch,
    DatasetPatch,
    ItemPatch,
    MapLocationsPatch,
    MovePatch,
    PokemonPatch,
    PublishRequest,
    QuestPatch,
)
from app.services.overlays import build_dataset, build_pokemon_record

router = APIRouter(prefix="/admin", tags=["admin"])


def _columns(patch: Any) -> dict[str, Any]:
    payload = patch.model_dump(exclude_none=True)
    stats = payload.pop("stats", None)
    if stats:
        payload.update(stats)
    return payload


def _pending_changes(storage: Any) -> list[dict[str, Any]]:
    return [
        {"table": table, "id": key, "patch": patch}
        for table, rows in storage.list_pending_changes().items()
        for key, patch in rows.items()
    ]


@router.get("/me")
def admin_me(user: dict = Depends(require_admin), storage=Depends(get_storage)) -> dict:
    return {
        "id": user.get("sub"),
        "role": user.get("role"),
        "email": user.get("email"),
        "storage": storage.mode,
    }


@router.get("/pending")
def pending_changes(
    user: dict = Depends(require_admin), storage=Depends(get_storage)
) -> dict:
    changes = _pending_changes(storage)
    release = storage.get_latest_release() or {}
    current = storage.get_meta("app_version") or release.get("version") or "1.0.0"
    return {
        "changes": changes,
        "count": len(changes),
        "version": current,
        "suggested_version": current,
        "release": release or None,
    }


@router.post("/publish")
def publish(
    body: PublishRequest,
    user: dict = Depends(require_admin),
    storage=Depends(get_storage),
) -> dict:
    try:
        requested_version = (body.version or "").strip() or None
        release = storage.publish_pending(
            requested_version, body.description, user.get("sub")
        )
    except StorageError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail=str(exc)
        ) from exc
    return {"ok": True, "release": release}


@router.delete("/pending")
def discard_pending(
    user: dict = Depends(require_admin), storage=Depends(get_storage)
) -> dict:
    storage.clear_pending_changes()
    return {"ok": True}


@router.get("/datasets/{name}")
def admin_dataset(
    name: str,
    user: dict = Depends(require_admin),
    storage=Depends(get_storage),
):
    """Dataset con los cambios pendientes del admin, sin publicar."""
    try:
        return build_dataset(name, storage, pending=True)
    except KeyError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Dataset '{name}' no encontrado",
        ) from exc


@router.get("/map-locations")
def admin_map_locations(
    user: dict = Depends(require_admin), storage=Depends(get_storage),
) -> dict[str, Any]:
    pending = storage.list_pending_changes().get("datasets", {}).get("pokemonAreas", {})
    if "map_locations" in pending:
        return pending["map_locations"]
    if "document" in pending:
        return pending["document"].get("mapLocations") or {}
    return storage.get_document("pokemonAreas").get("mapLocations") or {}


@router.patch("/map-locations")
def patch_admin_map_locations(
    body: MapLocationsPatch,
    user: dict = Depends(require_admin),
    storage=Depends(get_storage),
) -> dict[str, Any]:
    locations = {
        key: [rect.model_dump() for rect in rectangles]
        for key, rectangles in body.map_locations.items()
    }
    storage.upsert_pending_change("datasets", "pokemonAreas", {"map_locations": locations})
    return {"ok": True, "pending": True, "locations": len(locations)}


@router.patch("/pokemon/{pokemon_id}")
def patch_pokemon(
    pokemon_id: str,
    patch: PokemonPatch,
    user: dict = Depends(require_admin),
    storage=Depends(get_storage),
) -> dict:
    if build_pokemon_record(pokemon_id, storage, pending=True) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pokémon no encontrado")
    storage.upsert_pending_change("pokemon", pokemon_id, _columns(patch))
    return {
        "ok": True,
        "id": pokemon_id,
        "pending": True,
        "record": build_pokemon_record(pokemon_id, storage, pending=True),
    }


@router.patch("/abilities/{ability_id}")
def patch_ability(
    ability_id: str,
    patch: AbilityPatch,
    user: dict = Depends(require_admin),
    storage=Depends(get_storage),
) -> dict:
    storage.upsert_pending_change("abilities", ability_id, _columns(patch))
    return {"ok": True, "id": ability_id, "pending": True}


@router.patch("/moves/{move_id}")
def patch_move(
    move_id: str,
    patch: MovePatch,
    user: dict = Depends(require_admin),
    storage=Depends(get_storage),
) -> dict:
    storage.upsert_pending_change("moves", move_id, _columns(patch))
    return {"ok": True, "id": move_id, "pending": True}


@router.patch("/items/{item_id}")
def patch_item(
    item_id: str,
    patch: ItemPatch,
    user: dict = Depends(require_admin),
    storage=Depends(get_storage),
) -> dict:
    storage.upsert_pending_change("items", item_id, _columns(patch))
    return {"ok": True, "id": item_id, "pending": True}


@router.patch("/quests/{quest_id}")
def patch_quest(
    quest_id: str,
    patch: QuestPatch,
    user: dict = Depends(require_admin),
    storage=Depends(get_storage),
) -> dict:
    storage.upsert_pending_change("quests", quest_id, _columns(patch))
    return {"ok": True, "id": quest_id, "pending": True}


@router.patch("/datasets/{name}")
def patch_dataset(
    name: str,
    patch: DatasetPatch,
    user: dict = Depends(require_admin),
    storage=Depends(get_storage),
) -> dict:
    if name not in EDITABLE_DATASETS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Dataset '{name}' no editable en v1; usa los endpoints de entidades",
        )
    if not isinstance(patch.document, dict):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="El documento debe ser un objeto JSON",
        )
    storage.upsert_pending_change("datasets", name, {"document": patch.document})
    return {"ok": True, "id": name, "pending": True}
