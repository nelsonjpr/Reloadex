"""Datasets completos consumidos por el frontend (una sola fuente de verdad)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.v1.deps import get_storage
from app.db.storage import DATASET_NAMES
from app.services.overlays import build_dataset

router = APIRouter(prefix="/datasets", tags=["datasets"])


@router.get("")
def list_datasets(storage=Depends(get_storage)) -> dict:
    names = storage.list_dataset_names()
    return {"datasets": sorted(set(names) | set(DATASET_NAMES))}


@router.get("/{name}")
def get_dataset(name: str, storage=Depends(get_storage)):
    try:
        return build_dataset(name, storage)
    except KeyError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Dataset '{name}' no encontrado",
        ) from exc
