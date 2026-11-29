// Extrae las stats base REALES de Pokémon Reloaded desde los scripts GML
// embebidos en el EXE: StatPSPokemon, StatATPokemon, StatDEFPokemon,
// StatATSpPokemon, StatDEFSpPokemon y StatVELPokemon.
// Regenerar con: node scripts/buildGameBaseStats.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPTS = path.join(ROOT, 'scripts/game-scripts-extra');
const STAT_SCRIPTS = {
  hp: 'StatPSPokemon',
  attack: 'StatATPokemon',
  defense: 'StatDEFPokemon',
  spAttack: 'StatATSpPokemon',
  spDefense: 'StatDEFSpPokemon',
  speed: 'StatVELPokemon',
};

const compileCondition = (cond) => {
  const js = cond
    .replace(/argument0/g, 'ID')
    .replace(/<>/g, '!=')
    // En GML "=" es igualdad; respeta >=, <=, != y ==.
    .replace(/(?<![<>!=])=(?!=)/g, '===');
  // eslint-disable-next-line no-new-func
  return new Function('ID', `return (${js});`);
};

const parseScript = (name) => {
  const src = fs.readFileSync(path.join(SCRIPTS, `${name}.gml.txt`), 'utf8');
  const rules = [];
  let pos = 0;
  while (pos < src.length) {
    const ifIndex = src.indexOf('if(', pos);
    if (ifIndex < 0) break;
    let depth = 0;
    let end = ifIndex + 2;
    for (; end < src.length; end += 1) {
      if (src[end] === '(') depth += 1;
      else if (src[end] === ')' && --depth === 0) break;
    }
    const condition = src.slice(ifIndex + 3, end);
    // `ex(7521, argument0)` solo detecta el sufijo shiny (+1000). Las IDs del
    // dataset son las de sprite normal, así que esa rama no se aplica aquí.
    if (condition.includes('ex(')) {
      pos = end + 1;
      continue;
    }
    let body = end + 1;
    while (/\s/.test(src[body] || '')) body += 1;
    // Además de `argument0=N`, el GML usa `argument0-=100000/150000/200000`
    // para reducir megas y formas a su ID base. Ignorar esos ajustes dejaba
    // las stats de esas formas copiadas de la ficha heredada.
    const assignment = src.slice(body).match(/^(base|argument0)\s*([-+]?=)\s*(-?\d+)/);
    if (assignment) {
      rules.push({
        type: assignment[1] === 'base' ? 'base' : 'alias',
        op: assignment[2],
        test: compileCondition(condition),
        value: Number(assignment[3]),
      });
      pos = body + assignment[0].length;
    } else {
      pos = end + 1;
    }
  }
  return rules;
};

const rules = Object.fromEntries(
  Object.entries(STAT_SCRIPTS).map(([key, name]) => [key, parseScript(name)]),
);

const baseFor = (key, id) => {
  let current = id;
  let base = -1;
  for (const rule of rules[key]) {
    if (!rule.test(current)) continue;
    if (rule.type === 'base') {
      base = rule.value;
    } else if (rule.op === '=') {
      current = rule.value;
    } else if (rule.op === '-=') {
      current -= rule.value;
    } else if (rule.op === '+=') {
      current += rule.value;
    }
  }
  return base;
};

const reloadex = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/reloadex.json'), 'utf8'));
const pokemon = Array.isArray(reloadex) ? reloadex : (reloadex.pokemon || reloadex.data || []);
const ids = [...new Set([
  ...pokemon.map((p) => Number(p.id)),
  ...Array.from({ length: 1000 }, (_, i) => i + 1),
])].filter((id) => Number.isFinite(id) && id > 0).sort((a, b) => a - b);

// El propio juego reduce las IDs especiales con NumeroPokemonEspecial antes
// de buscar stats (los bloques `argument0-=100000/150000/200000` del GML).
// Solo se usa como respaldo cuando la tabla no trae las seis stats: por ejemplo
// las 28 letras de Unown (601-628 -> 201) o los Gigamax tardíos.
const specialIdFor = (id) => {
  const v = Number(id);
  if (!Number.isFinite(v)) return v;
  if (v > 200000) return specialIdFor(v - 200000);
  if (v > 150000) return specialIdFor(v - 150000);
  if (v > 100000) return specialIdFor(v - 100000);
  if (v >= 601 && v <= 628) return 201;
  return v;
};

const raw = {};
const complete = {};
for (const id of ids) {
  const entry = {};
  complete[id] = true;
  for (const key of Object.keys(STAT_SCRIPTS)) {
    const value = baseFor(key, id);
    if (value < 0) complete[id] = false;
    entry[key] = value;
  }
  raw[id] = entry;
}

const stats = {};
const fallbacks = {};
for (const id of ids) {
  let entry = raw[id];
  if (!complete[id]) {
    const mapped = specialIdFor(id);
    if (mapped !== id && complete[mapped] && raw[mapped]) {
      entry = { ...raw[mapped] };
      fallbacks[id] = mapped;
    } else {
      continue;
    }
  }
  stats[id] = entry;
}

const outFile = path.join(ROOT, 'src/data/gameBaseStats.json');
fs.writeFileSync(outFile, `${JSON.stringify({ version: 1, source: 'GML Stat*Pokemon scripts', stats, fallbacks })}\n`);
console.log('[Reloadex] stats base del juego extraídas:', outFile);
console.log('IDs completos:', Object.keys(stats).length, 'de', ids.length, `(respaldos: ${Object.keys(fallbacks).length})`);
for (const id of [1, 6, 25, 150, 809, 1000]) {
  if (stats[id]) console.log(id, JSON.stringify(stats[id]));
}
