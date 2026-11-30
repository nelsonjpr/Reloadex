"""Dependencias: almacenamiento y autorización de admin."""

from __future__ import annotations

from fastapi import Depends, Header, HTTPException, status

from app.core.config import Settings, get_settings
from app.core.security import verify_supabase_token
from app.db.storage import LocalStorage, StorageError, SupabaseStorage


def get_storage(settings: Settings = Depends(get_settings)):
    try:
        if settings.storage == "supabase":
            return SupabaseStorage(settings)
        return LocalStorage()
    except StorageError as exc:
        raise RuntimeError(str(exc)) from exc


async def require_admin(
    authorization: str | None = Header(default=None),
    storage=Depends(get_storage),
    settings: Settings = Depends(get_settings),
) -> dict:
    """Exige Bearer JWT de Supabase con rol admin.

    En modo local se acepta un token de desarrollo (`DEV_ADMIN_TOKEN`) para
    poder probar el panel sin proyecto de Supabase. Nunca en producción.
    """
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Se requiere cabecera Authorization: Bearer <token>",
        )
    token = authorization.split(" ", 1)[1].strip()

    if storage.mode == "local":
        if not settings.dev_admin_token:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="DEV_ADMIN_TOKEN no configurado; define DEV_ADMIN_* en .env o usa RELOADEX_STORAGE=supabase",
            )
        if token == settings.dev_admin_token:
            return {"sub": "dev", "role": "admin", "email": "dev@local"}
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Token de desarrollo inválido (DEV_ADMIN_TOKEN)",
        )

    claims = verify_supabase_token(token, settings)
    user_id = claims.get("sub")
    profile = storage.get_profile(user_id) if user_id else None
    if not profile or profile.get("role") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="El usuario no tiene rol admin",
        )
    return {"sub": user_id, "role": "admin", "email": claims.get("email")}
