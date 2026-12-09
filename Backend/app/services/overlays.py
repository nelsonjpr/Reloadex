"""Aplica las ediciones del admin sobre los datasets originales del juego.

Los documentos base se copian tal cual desde el repo fuente. Las tablas
editables guardan solo los campos modificados; aquí se reconstruye la forma
exacta que consume la UI (paridad visual).
"""

from __future__ import annotations

from typing import Any

POKEMON_FIELDS = {
    "name": "name",
    "display_name": "displayName",
    "description": "description",
    "species": "species",
    "height": "height",
    "weight": "weight",
    "types": "types",
    "abilities": "abilities",
    "form_label": "formLabel",
    "form_name": "formName",
}
STAT_FIELDS = {
    "hp": "hp",
    "attack": "attack",
    "defense": "defense",
    "sp_attack": "spAttack",
    "sp_defense": "spDefense",
    "speed": "speed",
}

DATASET_TABLES: dict[str, tuple[str, ...]] = {
    "reloadex": ("pokemon",),
    "pokemonIndex": ("pokemon",),
    "teamData": ("pokemon",),
    "pokemonAreas": ("pokemon",),
    "abilities": ("abilities",),
    "moveCatalog": ("moves",),
    "objectLocations": ("items",),
    "quests": ("quests",),
}


def pokemon_json_override(override: dict[str, Any]) -> dict[str, Any]:
    result = {json_key: override[column] for column, json_key in POKEMON_FIELDS.items() if column in override}
    stats = {json_key: override[column] for column, json_key in STAT_FIELDS.items() if column in override}
    if stats:
        result["stats"] = stats
    return result


def apply_to_pokemon_row(row: dict[str, Any], overrides: dict[str, dict[str, Any]]) -> dict[str, Any]:
    override = overrides.get(str(row.get("id")))
    if override:
        changes = pokemon_json_override(override)
        if "stats" in changes:
            current_stats = row.get("stats")
            row["stats"] = {
                **(current_stats if isinstance(current_stats, dict) else {}),
                **changes.pop("stats"),
            }
        row.update(changes)
    return row


def apply_dataset(
    name: str,
    document: Any,
    overrides: dict[str, dict[str, dict[str, Any]]],
) -> Any:
    if name in ("reloadex", "pokemonIndex") and isinstance(document, list):
        pokemon = overrides.get("pokemon", {})
        for row in document:
            apply_to_pokemon_row(row, pokemon)
    elif name == "teamData" and isinstance(document, dict):
        pokemon = overrides.get("pokemon", {})
        for row in document.get("pokemon", []):
            apply_to_pokemon_row(row, pokemon)
    elif name == "pokemonAreas" and isinstance(document, dict):
        pokemon = overrides.get("pokemon", {})
        for key, entry in (document.get("ids") or {}).items():
            override = pokemon.get(str(key))
            if not override:
                continue
            # El editor de la ficha guarda la pestaña Área completa (zonas,
            # intercambios y notas) en la columna `area`. Se aplica sobre la
            # entrada original para conservar campos que la UI no edita.
            area = override.get("area") or {}
            for field in ("wild", "trades", "notes"):
                if field in area and area[field] is not None:
                    entry[field] = area[field]
            if "area_notes" in override:
                entry["notes"] = override["area_notes"]
        # Permite crear el área de un Pokémon que no tenía entrada en el dataset.
        ids = document.setdefault("ids", {})
        for key, override in pokemon.items():
            if "area" in override and key not in ids:
                area = override["area"] or {}
                ids[key] = {
                    "wild": area.get("wild") or [],
                    "trades": area.get("trades") or [],
                    "notes": area.get("notes") or [],
                }
    elif name == "abilities" and isinstance(document, list):
        abilities = overrides.get("abilities", {})
        for row in document:
            override = abilities.get(str(row.get("id")))
            if override:
                for column, json_key in (("name", "name"), ("description", "description"), ("sort_es", "sortEs")):
                    if column in override:
                        row[json_key] = override[column]
    elif name == "moveCatalog" and isinstance(document, dict):
        moves = overrides.get("moves", {})
        mapping = {
            "name": "name",
            "description": "description",
            "power": "power",
            "accuracy": "accuracy",
            "pp_cost": "ppCost",
            "category_key": "categoryKey",
            "item_id": "itemId",
            "tutor_index": "tutorIndex",
        }
        for row in document.get("moves", []):
            override = moves.get(str(row.get("id")))
            if override:
                for column, json_key in mapping.items():
                    if column in override:
                        row[json_key] = override[column]
    elif name == "objectLocations" and isinstance(document, dict):
        items = overrides.get("items", {})
        for row in document.get("items", []):
            override = items.get(str(row.get("id")))
            if override:
                for column in ("name", "category"):
                    if column in override:
                        row[column] = override[column]
    elif name == "quests" and isinstance(document, dict):
        quests = overrides.get("quests", {})
        mapping = {
            "title": "title",
            "description": "description",
            "objectives": "objectives",
            "resolution": "resolution",
            "group_label": "groupLabel",
        }
        for row in document.get("quests", []):
            override = quests.get(str(row.get("id")))
            if override:
                for column, json_key in mapping.items():
                    if column in override:
                        row[json_key] = override[column]
    return document


def build_dataset(name: str, storage: Any, pending: bool = False) -> Any:
    document = storage.get_document(name)
    pending_rows = storage.list_pending_changes() if pending else {}
    if pending:
        # El panel admin necesita ver sus cambios todavía no publicados. Los
        # documentos editados directamente (dataset) sustituyen al original;
        # el resto se mezcla encima de la versión publicada.
        patch = pending_rows.get("datasets", {}).get(name, {})
        if "document" in patch:
            document = patch["document"]
        if name == "pokemonAreas" and "map_locations" in patch:
            document = dict(document)
            document["mapLocations"] = patch["map_locations"]
    overrides = {
        table: storage.list_entity_overrides(table)
        for table in DATASET_TABLES.get(name, ())
    }
    for table, rows in pending_rows.items():
        if table not in overrides:
            continue
        for key, patch in rows.items():
            overrides[table][key] = {**overrides[table].get(key, {}), **patch}
    return apply_dataset(name, document, overrides)


def build_pokemon_record(
    pokemon_id: str, storage: Any, pending: bool = False
) -> dict[str, Any] | None:
    document = storage.get_document("reloadex")
    overrides = storage.list_entity_overrides("pokemon")
    if pending:
        for key, patch in storage.list_pending_changes().get("pokemon", {}).items():
            overrides[key] = {**overrides.get(key, {}), **patch}
    for row in document:
        if str(row.get("id")) == str(pokemon_id):
            return apply_to_pokemon_row(dict(row), overrides)
    return None
