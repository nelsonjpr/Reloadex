"""FastAPI app: CORS, healthcheck y routers v1."""

from __future__ import annotations

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.deps import get_storage
from app.api.v1.routers import admin, auth, datasets, health, pokemon
from app.core.config import get_settings

settings = get_settings()

app = FastAPI(
    title="Reloadex API",
    description="API de contenido de Reloadex (React+Vite + FastAPI + Supabase)",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router, prefix="/api/v1")
app.include_router(auth.router, prefix="/api/v1")
app.include_router(datasets.router, prefix="/api/v1")
app.include_router(pokemon.router, prefix="/api/v1")
app.include_router(admin.router, prefix="/api/v1")


@app.get("/api/health", tags=["health"], include_in_schema=False)
def api_health(storage=Depends(get_storage)) -> dict:
    """Alias pedido en Fase 1 del plan (`GET /api/health`)."""
    return health.health_payload(storage)


@app.get("/health", tags=["health"], include_in_schema=False)
def root_health(storage=Depends(get_storage)) -> dict:
    """Alias corto para sondas externas que preguntan por `/health`."""
    return health.health_payload(storage)
