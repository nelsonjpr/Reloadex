"""Configuración desde variables de entorno / .env (pydantic-settings)."""

from __future__ import annotations

from functools import lru_cache
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


# Capacitor Android sirve la WebView desde http://localhost (y según la plataforma
# también desde https://localhost o capacitor://localhost). Se añaden siempre para
# que el panel admin pueda llamar a la API de producción desde la APK.
NATIVE_APP_ORIGINS = (
    "http://localhost",
    "https://localhost",
    "capacitor://localhost",
)


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    storage: Literal["local", "supabase"] = Field(default="local", alias="RELOADEX_STORAGE")

    # Supabase: la service role key NUNCA se envía al frontend.
    supabase_url: str = Field(default="", alias="SUPABASE_URL")
    supabase_anon_key: str = Field(default="", alias="SUPABASE_ANON_KEY")
    supabase_service_role_key: str = Field(default="", alias="SUPABASE_SERVICE_ROLE_KEY")
    supabase_jwt_secret: str = Field(default="", alias="SUPABASE_JWT_SECRET")

    api_host: str = Field(default="0.0.0.0", alias="API_HOST")
    api_port: int = Field(default=8000, alias="API_PORT")
    api_cors_origins: str = Field(
        default="http://localhost:5173,http://localhost:4173,http://127.0.0.1:5173",
        alias="API_CORS_ORIGINS",
    )
    # Modo local: sin valores por defecto. Si se usa RELOADEX_STORAGE=local hay
    # que definir DEV_ADMIN_* en .env; en producción se usa siempre Supabase.
    dev_admin_token: str = Field(default="", alias="DEV_ADMIN_TOKEN")
    dev_admin_email: str = Field(default="", alias="DEV_ADMIN_EMAIL")
    dev_admin_password: str = Field(default="", alias="DEV_ADMIN_PASSWORD")
    log_level: str = Field(default="INFO", alias="LOG_LEVEL")

    @property
    def cors_origins(self) -> list[str]:
        configured = [origin.strip() for origin in self.api_cors_origins.split(",") if origin.strip()]
        # Capacitor sirve la WebView de la APK desde http://localhost. Sin estos
        # orígenes el login admin falla con "Failed to fetch" aunque haya red,
        # porque el navegador bloquea la petición antes de llegar al backend.
        return list(dict.fromkeys([*configured, *NATIVE_APP_ORIGINS]))


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
