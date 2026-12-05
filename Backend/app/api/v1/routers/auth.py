"""Login admin.

En modo supabase se proxea el endpoint de Supabase Auth (email+password) con
la anon key, que es pública. El access token resultante se envía al backend en
cada petición /admin/* y se verifica con el JWT secret/JWKS.

En modo local se acepta un usuario de desarrollo definido en .env para poder
probar el panel sin proyecto de Supabase.
"""

from __future__ import annotations

import httpx
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.api.v1.deps import get_storage
from app.core.config import Settings, get_settings

router = APIRouter(prefix="/auth", tags=["auth"])


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=200)
    password: str = Field(min_length=1, max_length=200)


class RefreshRequest(BaseModel):
    refresh_token: str = Field(min_length=10, max_length=4096)


@router.post("/login")
def login(
    request: LoginRequest,
    storage=Depends(get_storage),
    settings: Settings = Depends(get_settings),
) -> dict:
    if storage.mode == "local":
        if not (settings.dev_admin_email and settings.dev_admin_password and settings.dev_admin_token):
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Credenciales de desarrollo no configuradas (DEV_ADMIN_EMAIL/PASSWORD/TOKEN)",
            )
        if request.email.lower() != settings.dev_admin_email.lower() or request.password != settings.dev_admin_password:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Credenciales de desarrollo incorrectas",
            )
        return {
            "access_token": settings.dev_admin_token,
            "token_type": "bearer",
            "expires_in": None,
            "user": {"id": "dev", "email": settings.dev_admin_email},
            "mode": "local",
        }

    if not settings.supabase_url or not settings.supabase_anon_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase no está configurado en el backend",
        )
    try:
        response = httpx.post(
            f"{settings.supabase_url.rstrip('/')}/auth/v1/token?grant_type=password",
            headers={"apikey": settings.supabase_anon_key},
            json={"email": request.email, "password": request.password},
            timeout=20.0,
        )
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="No se pudo contactar con Supabase Auth") from exc

    if response.is_error:
        detail = "Credenciales incorrectas"
        try:
            payload = response.json()
            detail = payload.get("msg") or payload.get("message") or detail
        except ValueError:
            pass
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=detail)

    payload = response.json()
    user = payload.get("user") or {}
    return {
        "access_token": payload.get("access_token"),
        # Permite renovar la sesión cuando el access token caduca (1 h por
        # defecto en Supabase) sin obligar al admin a volver a escribir.
        "refresh_token": payload.get("refresh_token"),
        "token_type": payload.get("token_type", "bearer"),
        "expires_in": payload.get("expires_in"),
        "user": {"id": user.get("id"), "email": user.get("email")},
        "mode": "supabase",
    }


@router.post("/refresh")
def refresh(
    request: RefreshRequest,
    storage=Depends(get_storage),
    settings: Settings = Depends(get_settings),
) -> dict:
    """Renueva el access token a partir del refresh token de Supabase."""
    if storage.mode == "local":
        if not settings.dev_admin_token:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Credenciales de desarrollo no configuradas (DEV_ADMIN_TOKEN)",
            )
        return {
            "access_token": settings.dev_admin_token,
            "token_type": "bearer",
            "expires_in": None,
            "user": {"id": "dev", "email": settings.dev_admin_email},
            "mode": "local",
        }

    if not settings.supabase_url or not settings.supabase_anon_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase no está configurado en el backend",
        )
    try:
        response = httpx.post(
            f"{settings.supabase_url.rstrip('/')}/auth/v1/token?grant_type=refresh_token",
            headers={"apikey": settings.supabase_anon_key},
            json={"refresh_token": request.refresh_token},
            timeout=20.0,
        )
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="No se pudo contactar con Supabase Auth") from exc

    if response.is_error:
        detail = "La sesión ha caducado. Vuelve a iniciar sesión."
        try:
            error = response.json()
            detail = (
                error.get("error_description")
                or error.get("msg")
                or error.get("message")
                or detail
            )
        except ValueError:
            pass
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=detail)

    payload = response.json()
    user = payload.get("user") or {}
    return {
        "access_token": payload.get("access_token"),
        "refresh_token": payload.get("refresh_token"),
        "token_type": payload.get("token_type", "bearer"),
        "expires_in": payload.get("expires_in"),
        "user": {"id": user.get("id"), "email": user.get("email")},
        "mode": "supabase",
    }
