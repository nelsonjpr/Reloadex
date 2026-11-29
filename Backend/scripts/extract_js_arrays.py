"""Extrae arrays literales de los módulos JS del frontend a JSON para el backend.

Los datasets `abilities.js` y `legendaries.js` del repo fuente son arrays inline
con helpers; se conservan tal cual en el frontend y aquí se genera la copia
JSON que sirve la API. No modifica los archivos fuente.
"""

from __future__ import annotations

import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "Frontend" / "src" / "data"
TARGET = ROOT / "Backend" / "data"

EXPORTS = {
    "abilities": ("abilities.js", "export const abilities = ["),
    "legendaries": ("legendaries.js", "export const legendaries = ["),
}


def extract_array(text: str, marker: str) -> str:
    start = text.index(marker) + len(marker) - 1
    depth = 0
    in_string = False
    escaped = False
    for index in range(start, len(text)):
        char = text[index]
        if in_string:
            if escaped:
                escaped = False
            elif char == "\\":
                escaped = True
            elif char == '"':
                in_string = False
            continue
        if char == '"':
            in_string = True
        elif char == "[":
            depth += 1
        elif char == "]":
            depth -= 1
            if depth == 0:
                return text[start : index + 1]
    raise ValueError("No se encontró el cierre del array")


def extract_legendaries_with_node() -> None:
    """`legendaries.js` usa entry() con plantillas: se ejecuta como CJS con Node."""
    text = (SOURCE / "legendaries.js").read_text(encoding="utf-8")
    cjs = (
        text.replace("export const legendaries =", "module.exports =", 1)
        .replace("export const ", "const ")
        .replace("export function ", "function ")
    )
    temporary = TARGET / "_legendaries.cjs"
    temporary.write_text(cjs, encoding="utf-8")
    destination = TARGET / "legendaries.json"
    code = (
        "const fs=require('fs');"
        "const d=require(process.argv[1]);"
        "fs.writeFileSync(process.argv[2], JSON.stringify(d, null, 2));"
    )
    try:
        subprocess.run(
            ["node", "-e", code, str(temporary), str(destination)],
            check=True,
            capture_output=True,
            text=True,
        )
    finally:
        temporary.unlink(missing_ok=True)


def main() -> None:
    TARGET.mkdir(parents=True, exist_ok=True)
    for name, (filename, marker) in EXPORTS.items():
        if name == "legendaries":
            extract_legendaries_with_node()
            data = json.loads((TARGET / "legendaries.json").read_text(encoding="utf-8"))
        else:
            text = (SOURCE / filename).read_text(encoding="utf-8")
            literal = re.sub(r",\s*]", "]", extract_array(text, marker))
            data = json.loads(literal)
            destination = TARGET / f"{name}.json"
            destination.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"{name}.json: {len(data)} registros")


if __name__ == "__main__":
    main()
