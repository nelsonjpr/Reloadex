"""Datasets completos consumidos por el frontend (una sola fuente de verdad)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Response, status

from app.api.v1.deps import get_storage
from app.db.storage import DATASET_NAMES
from app.services.overlays import build_dataset

router = APIRouter(prefix="/datasets", tags=["datasets"])

# Los usuarios consumen el mismo dataset publicado. La versión en la URL hace
# que cada publicación cree una clave nueva y permite cachear el JSON en el CDN
# y en el dispositivo sin servir contenido antiguo tras publicar cambios.
VERSIONED_DATASET_CACHE = "public, max-age=86400, s-maxage=31536000, immutable"
LEGACY_DATASET_CACHE = "public, max-age=0, s-maxage=10"


@router.get("")
def list_datasets(storage=Depends(get_storage)) -> dict:
    names = storage.list_dataset_names()
    return {"datasets": sorted(set(names) | set(DATASET_NAMES))}


@router.get("/{name}")
def get_dataset(
    name: str,
    response: Response,
    v: str | None = None,
    storage=Depends(get_storage),
):
    try:
        response.headers["Cache-Control"] = (
            VERSIONED_DATASET_CACHE if v else LEGACY_DATASET_CACHE
        )
        return build_dataset(name, storage)
    except KeyError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Dataset '{name}' no encontrado",
        ) from exc
