"""Verificación del JWT de Supabase Auth.

Implementa HS256 con la stdlib (secret JWT legacy de Supabase), sin dependencias
adicionales. Para proyectos que usen exclusiveamente RS256/JWKS se puede
instalar PyJWT[crypto] y ampliar esta funcion; queda documentado en el README.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import time
from functools import lru_cache
from fastapi import HTTPException, status

from app.core.config import Settings


def _b64decode(segment: str) -> bytes:
    return base64.urlsafe_b64decode(segment + "=" * (-len(segment) % 4))


def _unauthorized(detail: str) -> HTTPException:
    return HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=detail)


@lru_cache(maxsize=4)
def _jwks_client(jwks_url: str):
    """Un cliente por proyecto: el JWKS se descarga una sola vez por instancia."""
    from jwt import PyJWKClient  # type: ignore[import-not-found]

    return PyJWKClient(jwks_url)


def verify_supabase_token(token: str, settings: Settings) -> dict:
    """Valida el access token de Supabase y devuelve sus claims."""
    parts = token.split(".")
    if len(parts) != 3:
        raise _unauthorized("Token de Supabase mal formado")
    header_segment, payload_segment, signature_segment = parts
    try:
        header = json.loads(_b64decode(header_segment))
        claims = json.loads(_b64decode(payload_segment))
    except (ValueError, UnicodeDecodeError) as exc:
        raise _unauthorized("Token de Supabase ilegible") from exc

    algorithm = header.get("alg")
    if algorithm == "HS256":
        if not settings.supabase_jwt_secret:
            raise _unauthorized("SUPABASE_JWT_SECRET no configurado para verificar HS256")
        expected = hmac.new(
            settings.supabase_jwt_secret.encode("utf-8"),
            f"{header_segment}.{payload_segment}".encode("ascii"),
            hashlib.sha256,
        ).digest()
        if not hmac.compare_digest(expected, _b64decode(signature_segment)):
            raise _unauthorized("Firma del token inválida")
    elif algorithm in ("RS256", "ES256"):
        # Supabase puede usar claves asimétricas. Si PyJWT está disponible se
        # verifica contra JWKS; si no, se rechaza con un mensaje claro.
        try:
            import jwt  # type: ignore[import-not-found]
        except ImportError as exc:
            raise _unauthorized(
                "Token RS256: instala PyJWT[crypto] para verificar contra JWKS"
            ) from exc
        if not settings.supabase_url:
            raise _unauthorized("SUPABASE_URL no configurada")
        try:
            jwks_url = f"{settings.supabase_url.rstrip('/')}/auth/v1/.well-known/jwks.json"
            signing_key = _jwks_client(jwks_url).get_signing_key_from_jwt(token).key
            jwt.decode(token, signing_key, algorithms=[algorithm], options={"verify_aud": False})
        except Exception as exc:  # noqa: BLE001
            raise _unauthorized("Token RS256 inválido o caducado") from exc
    else:
        raise _unauthorized(f"Algoritmo de token no soportado: {algorithm}")

    expires = claims.get("exp")
    if expires is not None and float(expires) < time.time():
        raise _unauthorized("Token caducado")
    return claims
