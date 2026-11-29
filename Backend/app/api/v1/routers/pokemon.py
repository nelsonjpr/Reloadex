"""Endpoints públicos de lectura (contratos v1 del plan)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.v1.deps import get_storage
from app.services.overlays import build_dataset, build_pokemon_record

router = APIRouter(tags=["pokemon"])


@router.get("/pokemon")
def list_pokemon(limit: int | None = None, offset: int = 0, storage=Depends(get_storage)) -> list:
    document = build_dataset("reloadex", storage)
    return document[offset : offset + limit] if limit else document[offset:]


@router.get("/pokemon/{pokemon_id}")
def get_pokemon(pokemon_id: str, storage=Depends(get_storage)) -> dict:
    record = build_pokemon_record(pokemon_id, storage)
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pokémon no encontrado")
    return record


@router.get("/pokemon/{pokemon_id}/areas")
def get_pokemon_areas(pokemon_id: str, storage=Depends(get_storage)) -> dict:
    document = build_dataset("pokemonAreas", storage)
    entry = (document.get("ids") or {}).get(str(pokemon_id))
    if entry is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sin áreas para ese Pokémon")
    return entry


@router.get("/moves")
def list_moves(storage=Depends(get_storage)) -> list:
    return build_dataset("moveCatalog", storage).get("moves", [])


@router.get("/learnsets")
def get_learnset(pokemon_id: int, storage=Depends(get_storage)) -> dict:
    document = build_dataset("learnsets", storage)
    entry = (document.get("byPokemon") or {}).get(str(pokemon_id))
    if entry is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Learnset no encontrado")
    return entry
