"""Healthcheck con conteos basicos de datos."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Response

from app.api.v1.deps import get_storage
from app.db.storage import StorageError
from app.services.overlays import build_dataset

router = APIRouter(tags=["health"])

COUNT_KEYS = (
    ("reloadex", "pokemon"),
    ("abilities", "abilities"),
    ("moveCatalog", "moves"),
    ("objectLocations", "items"),
    ("quests", "quests"),
    ("puzzles", "puzzles"),
    ("faces", "faces"),
    ("guide", "guide"),
)


def health_payload(storage) -> dict:
    counts: dict[str, int] = {}
    for name, key in COUNT_KEYS:
        try:
            document = storage.get_document(name)
            if isinstance(document, list):
                counts[key] = len(document)
            elif isinstance(document, dict):
                value = document.get(key) if key != "guide" else document.get("chapters")
                counts[key] = len(value) if isinstance(value, (list, dict)) else 0
        except (KeyError, OSError, StorageError):
            counts[key] = -1
    try:
        version = storage.get_meta('app_version') or '1.0.0'
    except StorageError:
        version = 'unknown'
    return {
        "status": "degraded" if any(value < 0 for value in counts.values()) else "ok",
        "version": version,
        "storage": storage.mode,
        "counts": counts,
    }


@router.get("/health")
def health(storage=Depends(get_storage)) -> dict:
    return health_payload(storage)


@router.get("/meta/version")
def content_version(response: Response, storage=Depends(get_storage)) -> dict:
    """Versión del contenido: el frontend la vigila para recargar datasets."""
    # La respuesta es común a todos los usuarios. Una ventana corta agrupa las
    # comprobaciones de clientes activos sin retrasar de forma apreciable una
    # publicación del administrador.
    response.headers["Cache-Control"] = "public, max-age=0, s-maxage=5"
    return {"version": storage.get_meta("content_version") or "1.0.0"}


@router.get("/meta/release")
def latest_release(response: Response, storage=Depends(get_storage)) -> dict:
    """Última versión publicada, con su descripción, para avisar en las apps."""
    response.headers["Cache-Control"] = "public, max-age=0, s-maxage=30"
    release = storage.get_latest_release() or {}
    return {
        "version": storage.get_meta("app_version") or release.get("version") or "1.0.0",
        "description": release.get("description") or "",
        "changes": release.get("changes") or [],
        "published_at": release.get("published_at"),
    }
