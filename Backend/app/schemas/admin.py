"""Esquemas estrictos para los PATCH del admin (lista cerrada v1)."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

TYPE_KEYS = {
    "normal", "fire", "water", "grass", "electric", "ice", "fighting", "poison",
    "ground", "flying", "psychic", "bug", "rock", "ghost", "dragon", "dark",
    "steel", "fairy", "unknown",
}


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class StatsPatch(StrictModel):
    hp: int | None = Field(default=None, ge=0, le=999)
    attack: int | None = Field(default=None, ge=0, le=999)
    defense: int | None = Field(default=None, ge=0, le=999)
    sp_attack: int | None = Field(default=None, ge=0, le=999)
    sp_defense: int | None = Field(default=None, ge=0, le=999)
    speed: int | None = Field(default=None, ge=0, le=999)


class AreaWildPatch(StrictModel):
    zone: str | None = Field(default=None, max_length=200)
    detail: str | None = Field(default=None, max_length=200)
    when: str | None = Field(default=None, max_length=200)
    level: str | None = Field(default=None, max_length=80)
    weight: int | None = Field(default=None, ge=0, le=1000)


class AreaTradePatch(StrictModel):
    npc: str | None = Field(default=None, max_length=200)
    place: str | None = Field(default=None, max_length=200)
    wants: str | None = Field(default=None, max_length=400)
    gives: str | None = Field(default=None, max_length=400)
    when: str | None = Field(default=None, max_length=200)
    detail: str | None = Field(default=None, max_length=400)


class AreaPatch(StrictModel):
    """Contenido editable de la pestaña Área de la ficha del Pokémon."""

    wild: list[AreaWildPatch] | None = Field(default=None, max_length=200)
    trades: list[AreaTradePatch] | None = Field(default=None, max_length=100)
    notes: list[str] | None = Field(default=None, max_length=100)

    @field_validator("notes")
    @classmethod
    def check_area_notes(cls, values: list[str] | None) -> list[str] | None:
        if values is None:
            return None
        return [str(value)[:1000] for value in values]


class PokemonPatch(StrictModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    display_name: str | None = Field(default=None, min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=4000)
    species: str | None = Field(default=None, max_length=120)
    height: float | None = Field(default=None, ge=0)
    weight: float | None = Field(default=None, ge=0)
    types: list[str] | None = Field(default=None, max_length=2)
    abilities: list[dict[str, Any]] | None = None
    stats: StatsPatch | None = None
    form_label: str | None = Field(default=None, max_length=120)
    form_name: str | None = Field(default=None, max_length=120)
    area: AreaPatch | None = None
    area_notes: list[str] | None = None

    @field_validator("types")
    @classmethod
    def check_types(cls, values: list[str] | None) -> list[str] | None:
        if values is None:
            return None
        invalid = [value for value in values if value not in TYPE_KEYS]
        if invalid:
            raise ValueError(f"Tipos no válidos: {invalid}")
        return values

    @field_validator("area_notes")
    @classmethod
    def check_notes(cls, values: list[str] | None) -> list[str] | None:
        if values is None:
            return None
        return [str(value)[:1000] for value in values]


class AbilityPatch(StrictModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=4000)
    sort_es: int | None = Field(default=None, ge=0)


class MovePatch(StrictModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=4000)
    power: int | None = Field(default=None, ge=0, le=999)
    accuracy: int | None = Field(default=None, ge=0, le=999)
    pp_cost: int | None = Field(default=None, ge=0, le=999)
    category_key: Literal["MO", "MT", "DT", "TM_TUTOR", "OTROS"] | None = None
    item_id: int | None = Field(default=None, ge=0)
    tutor_index: int | None = Field(default=None, ge=0)


class ItemPatch(StrictModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    category: str | None = Field(default=None, max_length=120)


class QuestPatch(StrictModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=4000)
    objectives: list[dict[str, Any]] | None = None
    resolution: str | None = Field(default=None, max_length=4000)
    group_label: str | None = Field(default=None, max_length=120)


class DatasetPatch(StrictModel):
    document: Any


class MapRectangle(StrictModel):
    x: float = Field(ge=0, le=1280)
    y: float = Field(ge=0, le=720)
    width: float = Field(gt=0, le=1280)
    height: float = Field(gt=0, le=720)


class MapLocationsPatch(StrictModel):
    map_locations: dict[str, list[MapRectangle]]


class PublishRequest(StrictModel):
    # Opcional: si no se envía, se publica con la versión actual de la app.
    version: str | None = Field(default=None, max_length=40)
    description: str | None = Field(default=None, max_length=4000)
