// Genera src/data/learnsets.json desde los scripts GML reales del juego.
// Fuentes: scripts/game-scripts/*.gml.txt (extraídos por extractGameScripts.py)
// y los DLL de texto descifrados (nombres de movimientos y objetos).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeFile } from './decodeReloaded.mjs';

const PROJECT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPTS = path.join(PROJECT, 'scripts', 'game-scripts');
// La ruta de los datos del juego cambia entre instalaciones. Se puede fijar con
// RELOADEX_GAME_DATA (la carpeta `data`); si no, se prueban las habituales.
const GAME_DATA = [
  process.env.RELOADEX_GAME_DATA,
  'D:/Juegos/Reloaded/data',
  'D:/reloaded/Proyecto Reloaded The Last Beta 1.9.3.2 x64/data',
].filter(Boolean).find((candidate) => fs.existsSync(path.join(candidate, 'text', 'es', 'txt_attack.dll')));
if (!GAME_DATA) {
  throw new Error('No se encontró la carpeta data de Reloaded. Define RELOADEX_GAME_DATA.');
}
const GAME_TEXT = path.join(GAME_DATA, 'text');
const OUT = path.join(PROJECT, 'src', 'data', 'learnsets.json');

const readScript = (name) => fs.readFileSync(path.join(SCRIPTS, `${name}.gml.txt`), 'utf8');

// Devuelve el contenido de la llave que empieza en `open`.
function blockAt(src, open) {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') {
      depth--;
      if (depth === 0) return src.slice(open + 1, i);
    }
  }
  return '';
}

function parseLevelUp(src) {
  const out = new Map();
  const re = /if\(PK=(\d+)\)\{/g;
  let m;
  while ((m = re.exec(src))) {
    const body = blockAt(src, m.index + m[0].length - 1);
    // En Ataque_Nivel, NV es el nivel (o pseudo-nivel 200/201/202) y el valor
    // devuelto es el ID del movimiento. Se guarda como [ID movimiento, nivel],
    // el mismo formato que consume PokemonMovesPanel.jsx.
    const pairs = [...body.matchAll(/if\(NV=(\d+)\)return\((\d+)\);/g)]
      .map((p) => [Number(p[2]), Number(p[1])]);
    if (pairs.length) out.set(Number(m[1]), pairs);
  }
  return out;
}

function parseSwitchScript(src, key) {
  const out = new Map();
  const re = new RegExp(`if\\(${key}=(\\d+)\\)\\{switch\\(PK\\)\\{`, 'g');
  let m;
  while ((m = re.exec(src))) {
    const body = blockAt(src, m.index + m[0].length - 1);
    const inverted = /return\(false\);\s*exit;\s*\}\s*default:\s*return\(true\)/.test(body);
    const ids = new Set();
    // Bloque normal:   case ... {return(true);exit;}  default: return(false);
    // Bloque invertido: case ... {return(false);exit;} default: return(true);
    // En invertidos los case son excluidos, no aprendices.
    const marker = inverted ? '{return(false);exit;}' : '{return(true);exit;}';
    for (const group of body.split(marker)) {
      for (const c of group.matchAll(/case (\d+):/g)) ids.add(Number(c[1]));
    }
    if (ids.size) out.set(Number(m[1]), { ids: [...ids].sort((a, b) => a - b), inverted });
  }
  return out;
}

// En Ataque_DT hay dos formatos de bloque:
//   if(PK=...)return true;                    -> esos PK aprenden el movimiento
//   if(PK=...)return false; else return true; -> esos PK NO lo aprenden, el
//                                                resto sí (listas de excluidos)
// Tratar ambos como lista de aprendices metía a los excluidos como si lo
// aprendieran (p. ej. Tambor (238) decía que lo aprendían 1045 Pokémon).
function parseDt(src) {
  const out = new Map();
  const re = /if\(AT=(\d+)\)\{/g;
  let m;
  while ((m = re.exec(src))) {
    const body = blockAt(src, m.index + m[0].length - 1);
    const ids = [...new Set([...body.matchAll(/PK=(\d+)/g)].map((p) => Number(p[1])))];
    if (!ids.length) continue;
    out.set(Number(m[1]), {
      ids: ids.sort((a, b) => a - b),
      inverted: /return false;\s*else\s*return true;/.test(body),
    });
  }
  return out;
}

function parseEgg(src) {
  const out = new Map();
  const re = /if\((PK=\d+(?:\s*\|\|\s*PK=\d+)*)\)\{/g;
  let m;
  while ((m = re.exec(src))) {
    const body = blockAt(src, m.index + m[0].length - 1);
    const ats = [...body.matchAll(/AT=(\d+)/g)].map((p) => Number(p[1]));
    if (!ats.length) continue;
    for (const pk of m[1].matchAll(/PK=(\d+)/g)) {
      const id = Number(pk[1]);
      const set = out.get(id) || new Set();
      for (const at of ats) set.add(at);
      out.set(id, set);
    }
  }
  return out;
}

function parseIdReturn(src) {
  const out = new Map();
  for (const m of src.matchAll(/if\(argument0=(\d+)\)return\((\d+)\);/g)) {
    out.set(Number(m[1]), Number(m[2]));
  }
  return out;
}

// ---------- parseo ----------
const levelSrc = readScript('Ataque_Nivel');
const tmSrc = readScript('Ataque_MT');
const tutorSrc = readScript('Ataque_Tutor');
const dtSrc = readScript('Ataque_DT');
const eggSrc = readScript('AprendeAtaqueHuevo');
const itemToMove = parseIdReturn(readScript('MTAtack'));
const tutorToMove = parseIdReturn(readScript('IndiceTutor'));

const levelUp = parseLevelUp(levelSrc);
const tmRaw = parseSwitchScript(tmSrc, 'MK');
const tutorRaw = parseSwitchScript(tutorSrc, 'MV');
const dtRaw = parseDt(dtSrc);
// Compatibilidad interna de Tambor. No implica que exista un objeto DT para enseñarlo.
const tambor = dtRaw.get(238);
if (tambor?.inverted) fs.writeFileSync(path.join(PROJECT, 'src/data/tamborCompatibility.json'), JSON.stringify({ moveId: 238, source: 'Ataque_DT GML, AT=238, lista invertida', excluded: tambor.ids }) + '\n');
const eggRaw = parseEgg(eggSrc);

// Lista real de discos técnicos del juego: solo estos movimientos existen como
// DT. Ataque_DT trae compatibilidad para todos los movimientos (la usa también
// el programa de Aprendizaje de Ataques), así que sin este filtro la app
// anunciaba DTs que no existen, como Tambor.
const dtListIds = new Set(
  fs.readFileSync(path.join(PROJECT, 'scripts', 'data', 'dtMoves.txt'), 'utf8')
    .split(/\r?\n/)
    .map((line) => line.trim().match(/^(\d+)\s+/))
    .filter(Boolean)
    .map((match) => Number(match[1])),
);
if (!dtListIds.size) throw new Error('Lista de DTs vacía: scripts/data/dtMoves.txt');
const dtMoves = [...dtRaw.keys()].filter((mv) => dtListIds.has(mv)).sort((a, b) => a - b);

// IDs de Pokémon con los que trabaja Ataque_DT. El GML aplica a cualquier PK,
// pero solo hay datos de aprendizaje para estos; usar todo el dataset haría
// que las listas invertidas regalasen el movimiento a IDs sin datos.
const dtUniverse = [...new Set([...dtRaw.values()].flatMap((block) => block.ids))].sort((a, b) => a - b);

console.log('[learnsets] bloques:', {
  nivel: levelUp.size,
  mt: tmRaw.size,
  mtInvertidos: [...tmRaw.values()].filter((block) => block.inverted).length,
  tutor: tutorRaw.size,
  tutorInvertidos: [...tutorRaw.values()].filter((block) => block.inverted).length,
  dt: dtRaw.size,
  dtInvertidos: [...dtRaw.values()].filter((block) => block.inverted).length,
  dtEnLista: dtMoves.length,
  huevo: eggRaw.size,
  itemToMove: itemToMove.size,
  tutorToMove: tutorToMove.size,
});

// ---------- catálogos en español ----------
const moveNames = decodeFile(`${GAME_TEXT}/es/txt_attack.dll`);
const moveDesc = decodeFile(`${GAME_TEXT}/es/txt_attack_desc.dll`);
const itemNames = decodeFile(`${GAME_TEXT}/es/txt_obj.dll`);
// La lista de tutores del juego viene en ANSI (Windows-1252); el descifrador
// solo arregla los DLL de texto, no este TXT.
const tutorNames = fs.readFileSync(path.join(GAME_DATA, 'attack_pkmn', 'Lista de Tutores.txt'), 'latin1')
  .split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => l.replace(/^TM\d+\s*/, '').trim());

const moves = moveNames.map((n, i) => n || `Ataque ${i + 1}`);
const items = {};
for (const [id, name] of itemNames.entries()) if (name) items[id + 1] = name;

// La lista de tutores tiene dos nombres intercambiados (Voto Agua / Voto Planta)
// y varios alias de UI. El ID real lo da IndiceTutor, así que cuando el nombre
// de la lista no coincide con el move ID, se muestra el nombre del DLL.
const normalize = (value) => String(value || '')
  .toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
const moveIdsByName = new Map();
moves.forEach((name, i) => { if (name) moveIdsByName.set(normalize(name), i + 1); });
const tutorIndexToMove = new Map([...tutorToMove.entries()].map(([index, mv]) => [index, mv]));
const tutors = tutorNames.map((name, i) => {
  const index = i + 1;
  const moveId = tutorIndexToMove.get(index) ?? null;
  const listedMove = moveIdsByName.get(normalize(name));
  return {
    index,
    moveId,
    name: moveId && listedMove && listedMove !== moveId ? moves[moveId - 1] : name,
  };
});

// ---------- índice por Pokémon ----------
const byPokemon = {};
const ensure = (pk) => (byPokemon[pk] ||= { level: [], tm: [], tutor: [], dt: [], egg: [] });

for (const [pk, pairs] of levelUp) {
  for (const [lv, mv] of pairs) if (moves[mv - 1]) ensure(pk).level.push([lv, mv]);
}
// Universo de IDs vistos en tablas (para invertir bloques "excluidos").
// Se usa la uni?n de IDs conocidos por el juego para no regalar movimientos a
// IDs ausentes de una tabla concreta cuando el bloque es invertido.
const knownIds = new Set([151, 235, 500]);
for (const pk of levelUp.keys()) knownIds.add(pk);
for (const block of tmRaw.values()) for (const pk of block.ids) knownIds.add(pk);
for (const block of tutorRaw.values()) for (const pk of block.ids) knownIds.add(pk);
for (const block of dtRaw.values()) for (const pk of block.ids) knownIds.add(pk);
for (const pk of eggRaw.keys()) knownIds.add(pk);
const mtUniverse = [...knownIds].sort((a, b) => a - b);
const tutorUniverse = mtUniverse;

for (const [itemId, block] of tmRaw) {
  const mv = itemToMove.get(itemId);
  if (!mv || !moves[mv - 1]) continue;
  const excluded = new Set(block.ids);
  const learners = block.inverted ? mtUniverse.filter((pk) => !excluded.has(pk)) : block.ids;
  for (const pk of learners) ensure(pk).tm.push([mv, itemId]);
}
// Regla global del GML MT: Mew (151) y Mewthree (500) aprenden cualquier MT; PK=235 ninguno.
for (const pk of [151, 500]) {
  for (const [itemId] of tmRaw) {
    const mv = itemToMove.get(itemId);
    if (!mv || !moves[mv - 1]) continue;
    ensure(pk).tm.push([mv, itemId]);
  }
  // limpiar posible 235 si apareciera
}
if (byPokemon[235]) byPokemon[235].tm = [];

for (const [tutorMove, block] of tutorRaw) {
  if (!moves[tutorMove - 1]) continue;
  const tIndex = [...tutorToMove.entries()].find(([, mv]) => mv === tutorMove)?.[0] ?? null;
  const excluded = new Set(block.ids);
  const learners = block.inverted ? tutorUniverse.filter((pk) => !excluded.has(pk)) : block.ids;
  for (const pk of learners) ensure(pk).tutor.push([tutorMove, tIndex]);
}
// Regla global del GML Tutor: Mew/Mewthree aprenden todos excepto estos 7 movimientos.
const TUTOR_MEW_EXCEPT = new Set([196, 195, 172, 437, 547, 548, 549]);
for (const pk of [151, 500]) {
  for (const [tutorMove] of tutorRaw) {
    if (!moves[tutorMove - 1] || TUTOR_MEW_EXCEPT.has(tutorMove)) continue;
    const tIndex = [...tutorToMove.entries()].find(([, mv]) => mv === tutorMove)?.[0] ?? null;
    ensure(pk).tutor.push([tutorMove, tIndex]);
  }
}
if (byPokemon[235]) byPokemon[235].tutor = [];
// DT: los bloques normales listan a los aprendices y los invertidos (return
// false; else return true) listan a los excluidos. Sin esta distinción se
// mostraba «Tambor» a los 1045 Pokémon que NO pueden aprenderlo.
if (!dtUniverse.length) throw new Error('Ataque_DT no contiene IDs de Pokémon.');
for (const [mv, block] of dtRaw) {
  if (!moves[mv - 1] || !dtListIds.has(mv)) continue;
  const excluded = new Set(block.ids);
  const learners = block.inverted
    ? dtUniverse.filter((pk) => !excluded.has(pk))
    : block.ids;
  for (const pk of learners) ensure(pk).dt.push([mv]);
}
// El GML devuelve true antes de mirar la tabla: Mew (151) y Mewthree (500)
// aprenden cualquier DT.
for (const pk of [151, 500]) {
  if (!dtUniverse.includes(pk)) continue;
  for (const mv of dtMoves) ensure(pk).dt.push([mv]);
}
for (const [pk, ats] of eggRaw) {
  for (const mv of ats) if (moves[mv - 1]) ensure(pk).egg.push([mv]);
}

for (const entry of Object.values(byPokemon)) {
  entry.level.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  for (const key of ['tm', 'tutor', 'dt', 'egg']) {
    entry[key] = [...new Set(entry[key].map((e) => JSON.stringify(e)))].map(JSON.parse);
  }
  entry.tm.sort((a, b) => a[1] - b[1]);
  entry.tutor.sort((a, b) => (a[1] ?? 999) - (b[1] ?? 999));
  entry.dt.sort((a, b) => a[0] - b[0]);
  entry.egg.sort((a, b) => a[0] - b[0]);
}

const result = {
  version: 1,
  source: 'GameMaker 8 gamedata: Ataque_Nivel, Ataque_MT, Ataque_Tutor, Ataque_DT, AprendeAtaqueHuevo',
  moves,
  moveDesc,
  items,
  tutors,
  byPokemon,
};
fs.writeFileSync(OUT, JSON.stringify(result));
console.log('[learnsets] escrito:', OUT, `${(fs.statSync(OUT).size / 1024 / 1024).toFixed(2)} MB`);
for (const id of [6, 280]) {
  const e = byPokemon[id];
  console.log(`[learnsets] PK=${id}:`, e
    ? Object.fromEntries(Object.entries(e).map(([k, v]) => [k, v.length]))
    : 'sin datos');
}
