// Genera el catálogo COMPLETO de movimientos de Pokémon Reloaded.
//
// Fuentes reales (sin inventar campos):
//   txt_attack.dll        -> nombre de los 866 movimientos
//   txt_attack_desc.dll   -> descripción real del juego
//   TheoricTypeAttack     -> tipo por ID interno de movimiento
//   TheoricBaseAttack     -> potencia por ID interno de movimiento
//   movePp.json           -> coste real de PP en Reloaded
//   learnsets.json        -> clasificación MO / MT / DT / Tutor / otros
//
// Regenerar con: node scripts/buildMoveCatalog.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeFile } from './decodeReloaded.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAW = path.join(ROOT, 'src/data/learnsets.json');
const PP = path.join(ROOT, 'src/data/movePp.json');
const EXTRA = path.join(ROOT, 'scripts/game-scripts-extra');
const OUTPUT = path.join(ROOT, 'src/data/moveCatalog.json');
const GAME_DATA = process.env.RELOADEX_GAME_DATA
  || 'D:\\Juegos\\Proyecto Reloaded The Last Beta 1.9.3 Full\\data';
const TEXT = path.join(GAME_DATA, 'text', 'es');
const gameMoveNames = decodeFile(path.join(TEXT, 'txt_attack.dll'));
const gameMoveDescriptions = decodeFile(path.join(TEXT, 'txt_attack_desc.dll'));

const read = (name) => fs.readFileSync(path.join(EXTRA, `${name}.gml.txt`), 'utf8');
const parseReturns = (src, pattern = /if\(argument0=(\d+)\)return\((\d+)\);?/g) => {
  const table = {};
  for (const match of src.matchAll(pattern)) table[match[1]] = Number(match[2]);
  return table;
};

// Tipos internos del GML de Reloaded, confirmados contra TypeAPokemon y
// TheoricTypeAttack. Se usan las claves internas de la app; la UI muestra los
// nombres españoles exactos. Reloaded usa el tipo 19 (desconocido) para
// movimientos especiales como Forcejeo, así que se conserva como `unknown`.
const TYPES = {
  1: 'normal', 2: 'fire', 3: 'water', 4: 'grass', 5: 'electric',
  6: 'rock', 7: 'fighting', 8: 'ground', 9: 'psychic', 10: 'poison',
  11: 'bug', 12: 'ice', 13: 'dark', 14: 'steel', 15: 'flying',
  16: 'ghost', 17: 'dragon', 18: 'fairy', 19: 'unknown',
};

const raw = JSON.parse(fs.readFileSync(RAW, 'utf8'));
const pp = JSON.parse(fs.readFileSync(PP, 'utf8'));
const power = parseReturns(read('TheoricBaseAttack'));
// Algunas ramas del GML omiten el «;» final, de ahí el «;?» del patrón.
const typeIds = parseReturns(read('TheoricTypeAttack'), /if\(argument0=(\d+)\)return\(\((\d+)\)\);?/g);

// ---------- clasificación según cómo se aprende en el juego ----------
const moveByItem = new Map();
for (const learnset of Object.values(raw.byPokemon || {})) {
  for (const [moveId, itemId] of learnset.tm || []) {
    if (!moveByItem.has(itemId)) moveByItem.set(itemId, moveId);
  }
}

const sourceByMove = new Map();
for (const [itemId, name] of Object.entries(raw.items || {})) {
  const match = String(name || '').match(/^(MO|MT)(\d+)\b/);
  if (!match) continue;
  const moveId = moveByItem.get(Number(itemId));
  if (!moveId) continue;
  sourceByMove.set(moveId, {
    key: match[1],
    label: `${match[1]}${match[2]}`,
    itemId: Number(itemId),
    tutorIndex: null,
  });
}
// Las máquinas del juego prevalecen sobre los tutores: algunos movimientos
// aparecen en ambas listas, pero siguen siendo DT si están en Ataque_DT.
for (const learnset of Object.values(raw.byPokemon || {})) {
  for (const [moveId] of learnset.dt || []) {
    if (!sourceByMove.has(moveId)) {
      sourceByMove.set(moveId, { key: 'DT', label: `DT${moveId}`, itemId: null, tutorIndex: null });
    }
  }
}
for (const tutor of raw.tutors || []) {
  if (!tutor.moveId || sourceByMove.has(tutor.moveId)) continue;
  sourceByMove.set(tutor.moveId, {
    key: 'TM_TUTOR',
    label: `TM${String(tutor.index).padStart(2, '0')}`,
    itemId: null,
    tutorIndex: tutor.index,
  });
}

const catalog = raw.moves.map((name, index) => {
  const internalId = index + 1;
  const source = sourceByMove.get(internalId) || {
    key: 'OTROS',
    label: `AT${internalId}`,
    itemId: null,
    tutorIndex: null,
  };
  const rawType = typeIds[internalId];
  const rawPower = power[internalId];
  const cost = pp.costs[String(internalId)];
  return {
    id: source.label,
    internalId,
    name: gameMoveNames[index] || name || `Ataque ${internalId}`,
    type: TYPES[rawType] || null,
    power: rawPower > 0 ? rawPower : null,
    // El juego no expone precisión ni categoría por ID: se omiten.
    accuracy: null,
    category: '',
    description: gameMoveDescriptions[index] || raw.moveDesc[index] || '',
    categoryKey: source.key,
    itemId: source.itemId,
    tutorIndex: source.tutorIndex,
    ppCost: cost > 0 ? cost : null,
  };
});

const payload = {
  source: 'Reloaded: txt_attack.dll, txt_attack_desc.dll, TheoricTypeAttack, TheoricBaseAttack, movePp.json, learnsets.json',
  note: 'Precisión y categoría no figuran en los datos del juego: se omiten.',
  moves: catalog,
};
fs.writeFileSync(OUTPUT, `${JSON.stringify(payload)}\n`);

const counts = {};
for (const move of catalog) counts[move.categoryKey] = (counts[move.categoryKey] || 0) + 1;
console.log(`[moveCatalog] ${catalog.length} movimientos -> ${OUTPUT}`);
console.log('[moveCatalog] por categoría:', counts);
for (const id of [1, 831, 866]) {
  console.log(`[moveCatalog] ${id}:`, JSON.stringify(catalog[id - 1]));
}
