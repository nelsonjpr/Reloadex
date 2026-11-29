"""Sustituye los arrays inline de habilidades/legendarios por el store de la API.

Se ejecuta una sola vez durante la migración. Los datos ya están en
Backend/data/*.json y se sirven por /api/v1/datasets/{name}.
"""

from __future__ import annotations

from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "Frontend" / "src" / "data"


def replace_export(filename: str, variable: str) -> None:
    path = DATA / filename
    text = path.read_text(encoding="utf-8")
    marker = f"export const {variable} = ["
    start = text.index(marker)
    depth = 0
    in_string = False
    quote = ""
    escaped = False
    end = None
    for index in range(start + len(marker) - 1, len(text)):
        char = text[index]
        if in_string:
            if escaped:
                escaped = False
            elif char == "\\":
                escaped = True
            elif char == quote:
                in_string = False
            continue
        if char in ('"', "'", "`"):
            in_string = True
            quote = char
        elif char == "[":
            depth += 1
        elif char == "]":
            depth -= 1
            if depth == 0:
                end = index + 1
                break
    if end is None:
        raise ValueError(f"No se encontró el cierre de {variable}")
    replacement = f"export const {variable} = getDataset('{variable}');"
    text = text[:start] + replacement + text[end:]
    if "from '../api/store'" not in text:
        text = "import { getDataset } from '../api/store';\n" + text
    path.write_text(text, encoding="utf-8")
    print(f"{filename}: export '{variable}' -> getDataset('{variable}')")


if __name__ == "__main__":
    replace_export("abilities.js", "abilities")
    replace_export("legendaries.js", "legendaries")
