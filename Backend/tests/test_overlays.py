from __future__ import annotations

import copy
import unittest
from typing import Any

from app.services.overlays import build_dataset, build_pokemon_record


class FakeStorage:
    def __init__(
        self,
        documents: dict[str, Any],
        overrides: dict[str, dict[str, dict[str, Any]]],
    ) -> None:
        self.documents = documents
        self.overrides = overrides

    def get_document(self, name: str) -> Any:
        return copy.deepcopy(self.documents[name])

    def list_entity_overrides(self, table: str) -> dict[str, dict[str, Any]]:
        return copy.deepcopy(self.overrides.get(table, {}))

    def list_pending_changes(self) -> dict[str, dict[str, dict[str, Any]]]:
        return {}


class PokemonStatsOverlayTests(unittest.TestCase):
    def setUp(self) -> None:
        self.pokemon = {
            "id": 25,
            "name": "Pikachu",
            "stats": {
                "hp": 35,
                "attack": 55,
                "defense": 40,
                "spAttack": 50,
                "spDefense": 50,
                "speed": 90,
            },
        }
        self.storage = FakeStorage(
            {"reloadex": [self.pokemon]},
            {"pokemon": {"25": {"hp": 45}}},
        )

    def test_partial_stat_override_preserves_other_stats_in_dataset(self) -> None:
        result = build_dataset("reloadex", self.storage)

        self.assertEqual(
            result[0]["stats"],
            {
                "hp": 45,
                "attack": 55,
                "defense": 40,
                "spAttack": 50,
                "spDefense": 50,
                "speed": 90,
            },
        )

    def test_partial_stat_override_preserves_other_stats_in_admin_record(self) -> None:
        result = build_pokemon_record("25", self.storage)

        self.assertIsNotNone(result)
        self.assertEqual(result["stats"]["hp"], 45)
        self.assertEqual(result["stats"]["attack"], 55)
        self.assertEqual(result["stats"]["speed"], 90)

    def test_overlay_does_not_mutate_canonical_document(self) -> None:
        build_dataset("reloadex", self.storage)

        self.assertEqual(self.pokemon["stats"]["hp"], 35)
        self.assertEqual(self.pokemon["stats"]["attack"], 55)


if __name__ == "__main__":
    unittest.main()
