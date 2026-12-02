#!/usr/bin/env node
/**
 * Genera la localización real de cada Pokémon desde los scripts GML del juego:
 *   - AparicionSalvajes.gml: sala, modo, franja de probabilidad, día/noche,
 *     especie normal/rara/super rara y rango de nivel.
 *   - IntercambiadorNHabla/Activate.gml: NPC, Pokémon pedido y entregado.
 *   - CreateNPC*.gml + CreateDoors.gml: sala interior y sala exterior del NPC.
 *   - NameLugar/NameLugarExtended + txt_places.dll: nombre español del lugar.
 * La app solo lee el JSON generado; nunca consulta el juego en runtime.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeFile } from './decodeReloaded.mjs';
import { mergeGuideAreas } from './mergeGuideAreas.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const AREA_SCRIPTS = path.join(HERE, 'game-scripts-areas');
const GML_SCRIPTS = path.join(HERE, 'game-scripts');
const TEXT = 'D:/Juegos/Reloaded/data/text';

const MAPS = decodeFile(`${TEXT}/es/txt_map.dll`);
const PLACES = decodeFile(`${TEXT}/es/txt_places.dll`);
const CHARACTERS = decodeFile(`${TEXT}/es/txt_character.dll`);
const MENU = decodeFile(`${TEXT}/es/txt_menu.dll`);
const POKEMON = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/pokemonIndex.json'), 'utf8'));

const entryText = (list, id) => String(list?.[Number(id) - 1] || '').trim();
const mapName = (room) => entryText(MAPS, room);
const placeName = (id) => entryText(PLACES, id);
const characterName = (id) => entryText(CHARACTERS, id);
const menuText = (id) => entryText(MENU, id).replace(/\.$/, '');
const pokemonById = new Map(POKEMON.map((p) => [Number(p.id), p]));

const readGml = (dir, name) => fs.readFileSync(path.join(dir, `${name}.gml.txt`), 'utf8');

// ---------- utilidades GML ----------
function findIfStatements(src) {
  const found = [];
  const re = /if\s*\(/g;
  let match;
  while ((match = re.exec(src))) {
    let open = match.index + match[0].length - 1;
    let depth = 0;
    let close = -1;
    for (let i = open; i < src.length; i++) {
      if (src[i] === '(') depth++;
      else if (src[i] === ')') {
        depth--;
        if (depth === 0) { close = i; break; }
      }
    }
    if (close < 0) continue;
    const condition = src.slice(open + 1, close).trim();
    let pos = close + 1;
    while (pos < src.length && /\s/.test(src[pos])) pos++;
    let body = '';
    let end = pos;
    if (src[pos] === '{') {
      let braces = 0;
      for (let i = pos; i < src.length; i++) {
        if (src[i] === '{') braces++;
        else if (src[i] === '}') {
          braces--;
          if (braces === 0) { body = src.slice(pos + 1, i); end = i; break; }
        }
      }
    } else {
      const semi = src.indexOf(';', pos);
      if (semi >= 0) { body = src.slice(pos, semi); end = semi; }
    }
    found.push({ condition, body, start: match.index, end });
  }
  return found;
}

function maskRanges(src, ranges) {
  if (!ranges.length) return src;
  const chars = src.split('');
  for (const [from, to] of ranges) {
    for (let i = Math.max(0, from); i < Math.min(chars.length, to); i++) {
      if (chars[i] !== '\n') chars[i] = ' ';
    }
  }
  return chars.join('');
}

// Recoge asignaciones sin atribuir las que viven en bloques que se procesan
// por separado (if de Lugar o de Valor).
function collectAssignments(body, skipPred, depth = 0) {
  if (depth > 8) return [];
  const statements = findIfStatements(body);
  const masked = maskRanges(body, statements.filter((s) => skipPred(s.condition)).map((s) => [s.start, s.end]));
  const out = [];
  for (const raw of masked.split(';')) {
    const stmt = raw.trim();
    if (!stmt || stmt === '{' || stmt === '}' || /^if\b/.test(stmt)) continue;
    const m = /^(PK|RARO|SUPER_RARO|NV)\s*([+\-]?=)\s*(.+)$/.exec(stmt);
    if (m) out.push({ name: m[1], op: m[2], expr: m[3].trim() });
  }
  for (const st of statements) {
    if (!skipPred(st.condition)) out.push(...collectAssignments(st.body, skipPred, depth + 1));
  }
  return out;
}

const hasLugar = (condition) => /Lugar\s*=/.test(condition);
const hasValor = (condition) => /\bValor\b/.test(condition);
const skipOtherBlocks = (condition) => hasLugar(condition) || hasValor(condition);

function splitArgs(text) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '(') depth++;
    else if (c === ')') depth--;
    else if (c === ',' && depth === 0) { parts.push(text.slice(start, i).trim()); start = i + 1; }
  }
  parts.push(text.slice(start).trim());
  return parts;
}

function matchCall(expr, name) {
  const value = String(expr || '').replace(/\s+/g, ' ').trim();
  if (!value.startsWith(`${name}(`)) return null;
  let depth = 0;
  for (let i = name.length; i < value.length; i++) {
    if (value[i] === '(') depth++;
    else if (value[i] === ')') {
      depth--;
      if (depth === 0) {
        if (i !== value.length - 1) return null;
        return splitArgs(value.slice(name.length + 1, i));
      }
    }
  }
  return null;
}

// ex(8009,Dia,A,B) = IfElse: A de día, B de noche. choose(...) es un pool.
function parseSpecies(expression) {
  const value = String(expression || '').replace(/\s+/g, ' ').trim();
  const call = matchCall(value, 'ex');
  if (call && call.length === 4 && call[0] === '8009' && call[1] === 'Dia') {
    return [
      ...parseSpecies(call[2]).map((item) => ({ ...item, when: 'Día' })),
      ...parseSpecies(call[3]).map((item) => ({ ...item, when: 'Noche' })),
    ];
  }
  const choose = matchCall(value, 'choose');
  if (choose) return choose.flatMap(parseSpecies);
  const plain = /^(\d+)$/.exec(value);
  if (plain) {
    const id = Number(plain[1]);
    return id > 0 ? [{ id, when: 'Día y noche' }] : [];
  }
  return [];
}

function levelRange(expression) {
  const value = String(expression || '').replace(/\s+/g, '');
  let m = /^(\d+)$/.exec(value);
  if (m) return [Number(m[1]), Number(m[1])];
  m = /^(\d+)\+ceil\(random\((\d+)\)\)$/.exec(value);
  if (m) return [Number(m[1]) + 1, Number(m[1]) + Number(m[2])];
  m = /^ceil\(random\((\d+)\)\)$/.exec(value);
  if (m) return [1, Number(m[1])];
  return null;
}

function levelFromAssignments(assignments) {
  let range = null;
  for (const item of assignments) {
    if (item.name !== 'NV' || item.op !== '=') continue;
    range = levelRange(item.expr);
    if (range) break;
  }
  if (!range) return '';
  let [min, max] = range;
  for (const item of assignments) {
    if (item.name !== 'NV' || (item.op !== '+=' && item.op !== '-=')) continue;
    const delta = Number(item.expr);
    if (!Number.isInteger(delta)) continue;
    if (item.op === '+=') { min += delta; max += delta; } else { min -= delta; max -= delta; }
  }
  min = Math.max(1, min);
  max = Math.max(min, max);
  return min === max ? String(min) : `${min}-${max}`;
}

function valorInterval(condition) {
  const parts = condition.split(/&&|\|\|/);
  let min = 1;
  let max = 1000;
  for (const raw of parts) {
    const part = raw.replace(/\s+/g, '');
    let m = /^Valor>(?:\((\d+)\)|(\d+))/.exec(part);
    if (m) { min = Math.max(min, Number(m[1] || m[2]) + 1); continue; }
    m = /^Valor>=(?:\((\d+)\)|(\d+))/.exec(part);
    if (m) { min = Math.max(min, Number(m[1] || m[2])); continue; }
    m = /^Valor<(?:\((\d+)\)|(\d+))/.exec(part);
    if (m) { max = Math.min(max, Number(m[1] || m[2]) - 1); continue; }
    m = /^Valor<=(?:\((\d+)\)|(\d+))/.exec(part);
    if (m) { max = Math.min(max, Number(m[1] || m[2])); continue; }
    m = /^Valor=(?:\((\d+)\)|(\d+))/.exec(part);
    if (m) { const n = Number(m[1] || m[2]); min = Math.max(min, n); max = Math.min(max, n); }
  }
  return min <= max ? { min, max, weight: max - min + 1 } : null;
}

// ---------- Normalizador de IDs internos (NumeroPokemonEspecial) ----------
const specialIds = new Map();
{
  const src = readGml(GML_SCRIPTS, 'NumeroPokemonEspecial');
  for (const st of findIfStatements(src)) {
    const ids = [...st.condition.matchAll(/argument0\s*=\s*\(?(\d+)\)?/g)].map((m) => Number(m[1]));
    const range = /argument0>=(\d+)\s*&&\s*argument0<=(\d+)/.exec(st.condition);
    const fixed = /return\((\d+)\)/.exec(st.body);
    const subtract = /return\(argument0-(\d+)\)/.exec(st.body);
    if (fixed && ids.length) for (const id of ids) if (!specialIds.has(id)) specialIds.set(id, Number(fixed[1]));
    if (fixed && range) {
      for (let id = Number(range[1]); id <= Number(range[2]); id++) if (!specialIds.has(id)) specialIds.set(id, Number(fixed[1]));
    }
    if (subtract && ids.length) {
      for (const id of ids) if (!specialIds.has(id)) specialIds.set(id, id - Number(subtract[1]));
    }
  }
}

function normalizePokemonId(raw) {
  let id = Number(raw);
  if (!Number.isFinite(id) || id <= 0) return 0;
  if (id > 200000) return normalizePokemonId(id - 200000);
  if (id > 150000) return normalizePokemonId(id - 150000);
  if (id > 100000) return normalizePokemonId(id - 100000);
  if (id > 1000 && id <= 2000) return normalizePokemonId(id - 1000);
  if (id > 3000 && id <= 4000) return normalizePokemonId(id - 1000);
  if (specialIds.has(id)) return normalizePokemonId(specialIds.get(id));
  return id;
}

const pokemonName = (rawId) => {
  const id = normalizePokemonId(rawId);
  return pokemonById.get(id)?.name || `Pokémon ${id}`;
};

// ---------- sala -> lugar (NameLugar / NameLugarExtended) ----------
const roomPlaces = new Map();
{
  const src = readGml(GML_SCRIPTS, 'NameLugar');
  for (const st of findIfStatements(src)) {
    if (!/argument0\s*=/.test(st.condition) || /room_out/.test(st.body)) continue;
    const rooms = [...st.condition.matchAll(/argument0\s*=\s*\((\d+)\)/g)].map((m) => Number(m[1]));
    const places = [...st.body.matchAll(/ex\(9880,(\d+)\)/g)].map((m) => Number(m[1]));
    if (!rooms.length || !places.length) continue;
    for (const room of rooms) {
      if (!roomPlaces.has(room)) roomPlaces.set(room, new Set());
      for (const place of places) roomPlaces.get(room).add(place);
    }
  }
}

function baseZonesForRoom(room) {
  const roomId = Number(room);
  const places = roomPlaces.get(roomId);
  if (places?.size) {
    const names = [...places].map(placeName).filter(Boolean);
    if (names.length) return names;
  }
  const direct = placeName(roomId);
  if (direct) return [direct];
  const map = mapName(roomId);
  return map ? [map] : [];
}

const extendedOverrides = new Map();
{
  const src = readGml(GML_SCRIPTS, 'NameLugarExtended');
  for (const st of findIfStatements(src)) {
    const rooms = [...st.condition.matchAll(/argument0\s*=\s*\((\d+)\)/g)].map((m) => Number(m[1]));
    if (!rooms.length) continue;
    const direction = /ex\(9880,(\d+)\)\s*\)$/.exec(st.body);
    const explicit = /ex\(9880,(\d+)\)\s*\+\s*" "\s*\+\s*ex\(9880,(\d+)\)/.exec(st.body);
    const recursive = /ex\(8730,argument0\)\s*\+\s*" "\s*\+\s*ex\(9880,(\d+)\)/.exec(st.body);
    for (const room of rooms) {
      if (recursive) extendedOverrides.set(room, { recursive: true, suffix: placeName(Number(recursive[1])) });
      else if (explicit) extendedOverrides.set(room, { base: placeName(Number(explicit[1])), suffix: placeName(Number(explicit[2])) });
      else if (direction && /ex\(8730,argument0\)/.test(st.body)) extendedOverrides.set(room, { recursive: true, suffix: placeName(Number(direction[1])) });
    }
  }
}

function zonesForRoom(room) {
  const override = extendedOverrides.get(Number(room));
  if (override) {
    const bases = override.base ? [override.base] : baseZonesForRoom(room);
    return bases.map((base) => (override.suffix ? `${base} ${override.suffix}` : base)).filter(Boolean);
  }
  return baseZonesForRoom(room);
}

// ---------- encuentros salvajes ----------
const MODE_LABEL_IDS = {
  1: 2109, 2: 2110, 3: 2115, 4: 2114,
  5: 2111, 6: 2112, 7: 2113, 8: 2116, 9: 2458,
};
const MODE_LABELS = Object.fromEntries(
  Object.entries(MODE_LABEL_IDS).map(([mode, id]) => [Number(mode), menuText(id)]),
);

const wildByPokemon = new Map();
const rawWildIds = new Set();
const addWild = (rawId, entry) => {
  rawWildIds.add(Number(rawId));
  const id = normalizePokemonId(rawId);
  if (!id) return;
  if (!wildByPokemon.has(id)) wildByPokemon.set(id, new Map());
  const entries = wildByPokemon.get(id);
  const key = `${entry.zone}|${entry.detail}|${entry.when}|${entry.level}`;
  entries.set(key, entry);
};

const aparicion = readGml(AREA_SCRIPTS, 'AparicionSalvajes');
const allIfs = findIfStatements(aparicion);
const RARITY_LABEL = { PK: '', RARO: ' · raro', SUPER_RARO: ' · super raro' };

for (const modeBlock of allIfs) {
  const modeMatch = /^ModoAparicion\s*=\s*\((\d+)\)$/.exec(modeBlock.condition);
  if (!modeMatch) continue;
  const mode = Number(modeMatch[1]);
  const baseDetail = MODE_LABELS[mode] || 'Encuentro salvaje';
  const roomsInMode = findIfStatements(modeBlock.body);

  for (const locBlock of roomsInMode) {
    if (!hasLugar(locBlock.condition)) continue;
    const rooms = [...locBlock.condition.matchAll(/Lugar\s*=\s*\((\d+)\)/g)].map((m) => Number(m[1]));
    if (!rooms.length) continue;
    const zones = [...new Set(rooms.flatMap(zonesForRoom))];
    if (!zones.length) continue;

    const localAssignments = collectAssignments(locBlock.body, skipOtherBlocks);
    const baseLevel = levelFromAssignments(localAssignments);

    const emit = (assignments, level, detailSuffix, interval) => {
      for (const item of assignments) {
        if (!['PK', 'RARO', 'SUPER_RARO'].includes(item.name)) continue;
        for (const species of parseSpecies(item.expr)) {
          for (const zone of zones) {
            addWild(species.id, {
              zone,
              detail: `${baseDetail}${RARITY_LABEL[item.name]}`,
              when: species.when,
              level,
              weight: interval?.weight || 0,
            });
          }
        }
      }
    };

    // Asignaciones sin franja de Valor (pools de rareza al final del bloque).
    emit(localAssignments, baseLevel, '', null);

    // Cada franja de Valor aporta su propio rango de nivel y peso sobre 1000.
    for (const valorBlock of findIfStatements(locBlock.body)) {
      if (!hasValor(valorBlock.condition)) continue;
      const interval = valorInterval(valorBlock.condition);
      if (!interval) continue;
      const assignments = collectAssignments(valorBlock.body, skipOtherBlocks);
      emit(assignments, levelFromAssignments(assignments) || baseLevel, '', interval);
    }
  }
}

// ---------- puertas interiores -> exteriores ----------
const doorByRoomIndex = new Map();
const outdoorByIndoorIndex = new Map();
{
  const src = readGml(AREA_SCRIPTS, 'CreateDoors');
  for (const st of findIfStatements(src)) {
    const roomMatch = /^room\s*=\s*\((\d+)\)$/.exec(st.condition);
    if (!roomMatch) continue;
    const room = Number(roomMatch[1]);
    let current = {};
    for (const raw of st.body.split(';')) {
      const stmt = raw.trim();
      if (/z\s*=\s*instance_create/.test(stmt)) current = {};
      const to = /z\.ROOM=\((\d+)\)/.exec(stmt);
      if (to) current.room = Number(to[1]);
      const idx = /z\.INDEX=(\d+)/.exec(stmt);
      if (idx) current.index = Number(idx[1]);
      if (current.room != null && current.index != null) {
        const key = `${room}:${current.index}`;
        if (!doorByRoomIndex.has(key)) doorByRoomIndex.set(key, current.room);
        const inverse = `${current.room}:${current.index}`;
        if (!outdoorByIndoorIndex.has(inverse)) outdoorByIndoorIndex.set(inverse, room);
        current = {};
      }
    }
  }
}

// ---------- intercambios con NPC ----------
const TRADE_OBJECT_IDS = [283, 287, 341, 343, 365, 409, 413, 478, 622, 838];
const createNpcSources = Array.from({ length: 5 }, (_, i) => readGml(AREA_SCRIPTS, `CreateNPC${i + 1}`));

function npcPlacement(objectId) {
  for (const src of createNpcSources) {
    const ifs = findIfStatements(src);
    const re = new RegExp(`instance_create\\([^;]*,\\(${objectId}\\)\\)`, 'g');
    let match;
    while ((match = re.exec(src))) {
      const containing = ifs
        .filter((st) => st.start < match.index && st.end >= match.index)
        .sort((a, b) => (b.end - b.start) - (a.end - a.start));
      const room = containing.map((st) => /^room\s*=\s*\((\d+)\)$/.exec(st.condition)).find(Boolean);
      const index = containing.map((st) => /^global\.index_place=(\d+)$/.exec(st.condition)).find(Boolean);
      if (room) return { room: Number(room[1]), index: index ? Number(index[1]) : null };
    }
  }
  return null;
}

const tradesByPokemon = new Map();
const rawTradeIds = new Set();
const addTrade = (rawId, trade) => {
  rawTradeIds.add(Number(rawId));
  const id = normalizePokemonId(rawId);
  if (!id) return;
  if (!tradesByPokemon.has(id)) tradesByPokemon.set(id, []);
  tradesByPokemon.get(id).push(trade);
};

for (let i = 1; i <= TRADE_OBJECT_IDS.length; i++) {
  const habla = readGml(AREA_SCRIPTS, `Intercambiador${i}Habla`);
  const activate = readGml(AREA_SCRIPTS, `Intercambiador${i}Activate`);
  const wants = [...habla.matchAll(/pkmn1\[ACTUAL\]\s*=\s*(\d+)/g)].map((m) => Number(m[1]));
  const gives = [...activate.matchAll(/pkmn2\[0\]\s*=\s*(\d+)/g)].map((m) => Number(m[1]));
  const npcId = /TRAINER_NM\s*=\s*ex\(9860,(\d+)\)/.exec(habla)?.[1];
  const placement = npcPlacement(TRADE_OBJECT_IDS[i - 1]);
  if (!wants.length || !gives.length || !placement) continue;

  const outdoor = placement.index != null
    ? outdoorByIndoorIndex.get(`${placement.room}:${placement.index}`)
    : null;
  const places = zonesForRoom(outdoor ?? placement.room);
  if (!places.length) continue;

  for (const received of [...new Set(gives)]) {
    for (const place of [...new Set(places)]) {
      addTrade(received, {
        npc: npcId ? characterName(npcId) : '',
        place,
        wants: [...new Set(wants)].map(pokemonName).join(', '),
        gives: pokemonName(received),
        when: '',
        detail: 'Nivel igual al del Pokémon entregado',
      });
    }
  }
}

// ---------- guía de localización para singulares ----------
const guideNotes = new Map();
// Conserva las notas de la última generación sin importar el store React/Vite
// (que no es ejecutable desde Node), y las fusiona con las ubicaciones nuevas.
const previousAreasPath = path.join(ROOT, 'src', 'data', 'pokemonAreas.json');
if (fs.existsSync(previousAreasPath)) {
  const previousAreas = JSON.parse(fs.readFileSync(previousAreasPath, 'utf8'));
  for (const [id, entry] of Object.entries(previousAreas.ids || {})) {
    for (const note of entry.notes || []) {
      if (note && !/no disponible/i.test(note)) guideNotes.set(Number(id), note);
    }
  }
}

// ---------- salida ----------
const ids = {};
const writeEntry = (rawId) => {
  const id = normalizePokemonId(rawId);
  if (!id) return null;
  const key = String(id);
  if (!ids[key]) {
    ids[key] = {
      wild: [],
      trades: tradesByPokemon.get(id) || [],
      notes: guideNotes.has(id) ? [guideNotes.get(id)] : [],
    };
  }
  // Los IDs alternativos del juego (formas) también deben resolver.
  if (rawId !== id && pokemonById.has(Number(rawId))) {
    const alias = String(rawId);
    if (!ids[alias]) ids[alias] = ids[key];
  }
  return ids[key];
};

for (const [id, entries] of wildByPokemon) {
  const target = writeEntry(id);
  if (!target) continue;
  const wild = [...entries.values()].sort((a, b) =>
    a.zone.localeCompare(b.zone, 'es')
    || a.detail.localeCompare(b.detail, 'es')
    || a.when.localeCompare(b.when, 'es'));
  // El alias debe apuntar al mismo array, no a una copia.
  target.wild.push(...wild);
}
for (const [id, trades] of tradesByPokemon) writeEntry(id);
for (const [id, note] of guideNotes) {
  const target = writeEntry(id);
  if (target && !target.notes.includes(note)) target.notes.push(note);
}

// Zacian y Zamazenta son los dos jefes legendarios del Templo Passimian.
// Se guardan por IDs de sprite y por número de Pokédex: la Dex abre estas
// fichas usando 888/889, mientras que las formas del juego usan 2158-2163.
const templeBosses = new Map([
  [2158, 'Zacian'], [2162, 'Zacian'], [888, 'Zacian'],
  [2159, 'Zamazenta'], [2163, 'Zamazenta'], [889, 'Zamazenta'],
]);
for (const [id, name] of templeBosses) {
  const target = writeEntry(id);
  if (!target) continue;
  // 888 y 889 son entradas Pokédex; sus áreas anteriores eran encuentros
  // cruzados de IDs del motor y no correspondían a estos legendarios.
  if (id === 888 || id === 889) target.wild = [];
  target.wild.push({
    zone: 'Templo Passimian (Isla Llanos)',
    detail: `Jefe legendario: ${name}`,
    when: 'Dentro del templo, tras entregar los Pendientes Star y vencer a Llanos',
    level: '',
    weight: null,
  });
}
for (const raw of [...rawWildIds, ...rawTradeIds]) {
  const id = normalizePokemonId(raw);
  const alias = String(raw);
  if (raw !== id && pokemonById.has(raw) && ids[String(id)] && !ids[alias]) {
    ids[alias] = ids[String(id)];
  }
}

// La guía de obtención aporta zonas que el GML no registra como captura.
const guideStats = mergeGuideAreas({
  ids,
  pokemonIndex: POKEMON,
  guidePath: path.join(AREA_SCRIPTS, 'guia-obtencion.txt'),
});

// Ordena las listas finales y elimina duplicados de interfaces compartidas.
for (const entry of Object.values(ids)) {
  const seenWild = new Set();
  entry.wild = entry.wild.filter((item) => {
    const key = `${item.zone}|${item.detail}|${item.when}|${item.level}`;
    if (seenWild.has(key)) return false;
    seenWild.add(key);
    return true;
  });
  entry.wild.sort((a, b) =>
    a.zone.localeCompare(b.zone, 'es')
    || a.detail.localeCompare(b.detail, 'es')
    || a.when.localeCompare(b.when, 'es'));
}

const output = {
  version: 2,
  source: 'GML de Pokémon Reloaded (AparicionSalvajes, Intercambiador*, CreateNPC*, CreateDoors) + txt_menu/txt_places/txt_character + NameLugar + Guía de Obtención',
  stats: {
    pokemon: Object.keys(ids).length,
    wildEntries: Object.values(ids).reduce((sum, e) => sum + e.wild.length, 0),
    trades: Object.values(ids).reduce((sum, e) => sum + e.trades.length, 0),
    zones: new Set(Object.values(ids).flatMap((e) => e.wild.map((w) => w.zone))).size,
    guide: guideStats,
    modes: MODE_LABELS,
  },
  ids,
};

const outFile = path.join(ROOT, 'src', 'data', 'pokemonAreas.json');
fs.writeFileSync(outFile, `${JSON.stringify(output, null, 2)}\n`);
console.log('[Reloadex] zonas de captura generadas:', outFile);
console.log(JSON.stringify({ ...output.stats, modes: Object.keys(output.stats.modes).length }, null, 2));
