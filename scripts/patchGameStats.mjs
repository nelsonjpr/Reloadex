#!/usr/bin/env node
/**
 * Aplica a reloadex.json y pokemonIndex.json las stats base reales del juego.
 * Solo toca `stats` (y `statsSource` en el dataset completo); el resto se
 * conserva intacto. Fuente: tablas `Stat*Pokemon` extraídas del GML del EXE
 * por `scripts/extractGameScripts.py` y compiladas por
 * `scripts/buildGameBaseStats.mjs` en `src/data/gameBaseStats.json`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC_DATA = path.resolve(HERE, '..', 'src', 'data');
const gameStats = JSON.parse(fs.readFileSync(path.join(SRC_DATA, 'gameBaseStats.json'), 'utf8')).stats;
const fields = ['hp', 'attack', 'defense', 'spAttack', 'spDefense', 'speed'];

const apply = (file, setSource, pretty) => {
  const pokemon = JSON.parse(fs.readFileSync(file, 'utf8'));
  let changedEntries = 0;
  let changedFields = 0;
  const examples = [];

  for (const p of pokemon) {
    const s = gameStats[String(p.id)] || gameStats[p.id];
    if (!s) continue;
    const before = { ...(p.stats || {}) };
    const next = Object.fromEntries(fields.map((key) => [key, Number(s[key]) || 0]));
    let touched = false;
    for (const key of fields) {
      if (p.stats?.[key] !== next[key]) {
        if (!p.stats) p.stats = {};
        p.stats[key] = next[key];
        touched = true;
        changedFields++;
      }
    }
    if (touched) {
      changedEntries++;
      if (examples.length < 12) {
        examples.push({ id: p.id, name: p.name, form: p.form, before, after: next });
      }
    }
    if (setSource) p.statsSource = 'game-gml';
  }

  fs.writeFileSync(file, pretty ? `${JSON.stringify(pokemon, null, 2)}\n` : JSON.stringify(pokemon));
  return { file: path.relative(process.cwd(), file), total: pokemon.length, changedEntries, changedFields, examples };
};

const results = [
  apply(path.join(SRC_DATA, 'reloadex.json'), true, true),
  apply(path.join(SRC_DATA, 'pokemonIndex.json'), false, false),
];
console.log(JSON.stringify(results, null, 2));
