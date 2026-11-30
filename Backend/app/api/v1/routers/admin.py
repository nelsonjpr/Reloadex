"""Endpoints de administración (JWT Supabase + rol admin)."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.v1.deps import get_storage, require_admin
from app.db.storage import EDITABLE_DATASETS
from app.schemas.admin import (
    AbilityPatch,
    DatasetPatch,
    ItemPatch,
    MovePatch,
    PokemonPatch,
    QuestPatch,
)
from app.services.overlays import build_pokemon_record

router = APIRouter(prefix="/admin", tags=["admin"])


def _columns(patch: Any) -> dict[str, Any]:
    payload = patch.model_dump(exclude_none=True)
    stats = payload.pop("stats", None)
    if stats:
        payload.update(stats)
    return payload


def _touch_content(storage: Any) -> None:
    """Publica una nueva versión para que las apps abiertas recarguen datos."""
    storage.set_meta("content_version", datetime.now(timezone.utc).isoformat())


@router.get("/me")
def admin_me(user: dict = Depends(require_admin), storage=Depends(get_storage)) -> dict:
    return {
        "id": user.get("sub"),
        "role": user.get("role"),
        "email": user.get("email"),
        "storage": storage.mode,
    }


@router.patch("/pokemon/{pokemon_id}")
def patch_pokemon(
    pokemon_id: str,
    patch: PokemonPatch,
    user: dict = Depends(require_admin),
    storage=Depends(get_storage),
) -> dict:
    if build_pokemon_record(pokemon_id, storage) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pokémon no encontrado")
    storage.upsert_entity("pokemon", pokemon_id, _columns(patch))
    _touch_content(storage)
    return {"ok": True, "id": pokemon_id, "record": build_pokemon_record(pokemon_id, storage)}


@router.patch("/abilities/{ability_id}")
def patch_ability(
    ability_id: str,
    patch: AbilityPatch,
    user: dict = Depends(require_admin),
    storage=Depends(get_storage),
) -> dict:
    storage.upsert_entity("abilities", ability_id, _columns(patch))
    _touch_content(storage)
    return {"ok": True, "id": ability_id}


@router.patch("/moves/{move_id}")
def patch_move(
    move_id: str,
    patch: MovePatch,
    user: dict = Depends(require_admin),
    storage=Depends(get_storage),
) -> dict:
    storage.upsert_entity("moves", move_id, _columns(patch))
    _touch_content(storage)
    return {"ok": True, "id": move_id}


@router.patch("/items/{item_id}")
def patch_item(
    item_id: str,
    patch: ItemPatch,
    user: dict = Depends(require_admin),
    storage=Depends(get_storage),
) -> dict:
    storage.upsert_entity("items", item_id, _columns(patch))
    _touch_content(storage)
    return {"ok": True, "id": item_id}


@router.patch("/quests/{quest_id}")
def patch_quest(
    quest_id: str,
    patch: QuestPatch,
    user: dict = Depends(require_admin),
    storage=Depends(get_storage),
) -> dict:
    storage.upsert_entity("quests", quest_id, _columns(patch))
    _touch_content(storage)
    return {"ok": True, "id": quest_id}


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
    storage.set_document(name, patch.document)
    _touch_content(storage)
    return {"ok": True, "id": name}
