#!/usr/bin/env node
/**
 * buildReloadexData.mjs
 *
 * Construye el dataset profesional de "Reloadex" (Pokédex de Pokémon Reloaded).
 *
 * Fuente de verdad (ground truth), en orden:
 *   1. Carpeta de sprites del juego:  <GAME>/data/pkmn            -> qué Pokémon EXISTEN y sus IDs
 *      Carpeta shiny:                  <GAME>/data/pkmn_shiny
 *      Carpeta de gritos (fuente actualizada por el usuario):
 *        D:\\reloaded\\Proyecto Reloaded The Last Beta 1.9.2.2 Full\\data\\audio\\grito
 *   2. Sprites/gritos ya empaquetados en la app: public/sprites/*, public/cries
 *   3. Datos base ya presentes en la app (src/data/pokemon.js) para nombre/tipos,
 *      SIEMPRE marcados con su procedencia (no se disfraza de "verificado Reloaded").
 *   4. Stats base reales extraídas del GML del EXE (`gameBaseStats.json`), que
 *      prevalecen sobre cualquier ficha heredada, incluidas megas y formas.
 *
 * Honestidad de procedencia (no se inventa nada):
 *   - id / sprite / shiny / cry / baseForm / nombre / descripción / categoría / altura / peso:
 *     verificables en disco (textos del juego descifrados).
 *   - stats: tablas `Stat*Pokemon` del GML incrustado en el EXE; para formas
 *     nuevas ausentes del GML, solo se usan valores verificados en la wiki.
 *   - types: heredados del dataset anterior; Reloaded no expone esa tabla en archivos legibles.
 *
 * Uso:
 *   node scripts/buildReloadexData.mjs
 *   RELOADEX_GAME_DATA="D:\\Juegos\\Reloaded\\data" node scripts/buildReloadexData.mjs
 *   RELOADEX_CRIES_DATA="D:\\...\\data\\audio\\grito" node scripts/buildReloadexData.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gameEvolutionById } from './parseGameEvolutions.mjs';
import { decodeFile } from './decodeReloaded.mjs';
import { dexTextForId } from './dexTextMap.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT = path.resolve(__dirname, '..');
const GAME_DATA = process.env.RELOADEX_GAME_DATA || 'D:\\Juegos\\Proyecto Reloaded The Last Beta 1.9.3 Full\\data';
// Los gritos de la serie extraídos por fans se mantienen en esta carpeta, que el
// usuario actualiza. Se sincroniza a public/cries en cada build de datos.
const CRIES_SOURCE = process.env.RELOADEX_CRIES_DATA
  || path.join(GAME_DATA, 'audio', 'grito');
const PUBLIC = path.join(PROJECT, 'public');
const SRC_DATA = path.join(PROJECT, 'src', 'data');
const GAME_BASE_STATS_FILE = JSON.parse(
  fs.readFileSync(path.join(SRC_DATA, 'gameBaseStats.json'), 'utf8'),
);
const GAME_BASE_STATS = GAME_BASE_STATS_FILE.stats;
// IDs que los scripts GML resuelven restando 100000/150000/200000: su entrada
// existe, pero son las stats de la especie base, no una tabla de la mega.
const GAME_BASE_STATS_FALLBACKS = GAME_BASE_STATS_FILE.fallbacks || {};
// El extractor de stats corresponde a 1.9.2.2. Hasta extraer las tablas del
// EXE 1.9.3, no mostramos stats base como si fueran los valores de estas megas.
// 102236/102237 (Mega Urshifu): sin entradas Stat* en GML extraído y sin método/obtención
// mega en scripts; se evita mostrar stats alias-base como reales.
const UNEXTRACTED_193_MEGA_STATS = new Set([100952, 102356, 102398, 102399, 102236, 102237]);
const WIKI_STATS_BY_ID = new Map([
  [100857, { hp: 86, attack: 88, defense: 92, spAttack: 129, spDefense: 86, speed: 126 }],
  [100952, { hp: 75, attack: 150, defense: 175, spAttack: 70, spDefense: 120, speed: 40 }],
  [102356, { hp: 68, attack: 65, defense: 90, spAttack: 135, spDefense: 125, speed: 92 }],
  [102398, { hp: 68, attack: 65, defense: 90, spAttack: 135, spDefense: 125, speed: 92 }],
  [102399, { hp: 68, attack: 65, defense: 90, spAttack: 135, spDefense: 125, speed: 92 }],
]);
// Megas que en el GML solo tienen tabla bajo otro ID interno. El juego registra
// Mega Meowstic en 100773; 100879 es el mismo sprite/mega en otro slot de la
// 1.9.3.2 y no trae tabla propia (su stats caen a la especie base por alias).
const SHARED_GML_STATS_BY_ID = new Map([
  [100879, 100773],
]);
// Nombres que el txt del juego no desambigua (varias formas comparten la misma
// línea de especie) o que el emparejamiento automático resuelve mal. Se
// contrastaron con la wiki del juego y con las stats de cada ID.
const NAME_OVERRIDES_BY_ID = new Map([
  [2247, { name: 'Black Tyranitar', source: 'reloaded-wiki' }],
  [2248, { name: 'Dark Mewtwo', source: 'reloaded-wiki' }],
  [2249, { name: 'Dark Mewthree', source: 'reloaded-wiki' }],
  [100026, { name: 'Mega Raichu Z' }],
  [150026, { name: 'Mega Raichu X' }],
  [200026, { name: 'Mega Raichu Y' }],
  [102001, { name: 'Mega Raichu A' }],
  [100358, { name: 'Mega Chimeco' }], // txt_pkmn.dll (la wiki escribe Chimecho)
  [102247, { name: 'Mega Black Tyranitar' }],
  [102248, { name: 'Mega Dark Mewtwo X' }],
  [202248, { name: 'Mega Dark Mewtwo Y' }],
]);

const OUT_JSON = path.join(SRC_DATA, 'reloadex.json');
// Índice para la lista/team/árbol: sin descripciones, habilidades ni metadatos
// de procedencia. La ficha lazy carga el dataset completo cuando se abre.
const OUT_INDEX = path.join(SRC_DATA, 'pokemonIndex.json');
// El informe de procedencia es un artefacto derivado; se permite redirigirlo para
// regenerar solo reloadex.json sin tocar otros archivos del repositorio.
const OUT_REPORT = process.env.RELOADEX_PROVENANCE_OUT || path.join(SRC_DATA, 'reloadex.provenance.json');
const TEXT_DIR = path.join(GAME_DATA, 'text');

// ---------- helpers ----------
const numericIdsFromDir = (dir, exts = ['.gif', '.png', '.wav']) => {
  const ids = new Set();
  let names = [];
  if (!fs.existsSync(dir)) return { ids, names };
  names = fs.readdirSync(dir);
  for (const n of names) {
    const ext = path.extname(n).toLowerCase();
    if (!exts.includes(ext)) continue;
    const base = path.basename(n, ext);
    if (/^\d+$/.test(base)) ids.add(Number(base));
  }
  return { ids, names };
};

const idSetHas = (set, id) => set.has(Number(id));

// Convierte un grito del juego (WAV estéreo con carátula) a MP3 mono 96 kbps.
// El MP3 es ~10 veces más liviano y es lo que se empaqueta en el APK.
const toMp3 = (src, dst) => {
  const ext = path.extname(src).toLowerCase();
  if (ext === '.mp3') {
    fs.copyFileSync(src, dst);
    return true;
  }
  const ffmpeg = process.env.RELOADEX_FFMPEG || 'ffmpeg';
  const result = spawnSync(ffmpeg, [
    '-nostdin', '-loglevel', 'error', '-y',
    '-i', src, '-vn', '-ac', '1', '-b:a', '96k', dst,
  ], { encoding: 'utf8' });
  if (result.status !== 0) {
    console.warn(`[gritos] No se pudo convertir ${path.basename(src)}: ${result.stderr || result.error}`);
    return false;
  }
  return true;
};

// Sincroniza los gritos de la carpeta del usuario a public/cries, siempre como MP3.
// Se conservan los archivos ya empaquetados (formas especiales antiguas) y se
// sobrescriben solo los nombres que existen en la fuente nueva.
const syncCries = () => {
  const dest = path.join(PUBLIC, 'cries');
  if (!fs.existsSync(CRIES_SOURCE)) {
    console.warn(`[gritos] No se encontró la carpeta fuente: ${CRIES_SOURCE}`);
  } else {
    fs.mkdirSync(dest, { recursive: true });
  }
  let copied = 0;
  if (fs.existsSync(CRIES_SOURCE)) {
    for (const name of fs.readdirSync(CRIES_SOURCE)) {
      const ext = path.extname(name).toLowerCase();
      if (!['.wav', '.mp3', '.ogg'].includes(ext)) continue;
      const src = path.join(CRIES_SOURCE, name);
      if (!fs.statSync(src).isFile()) continue;
      const dst = path.join(dest, `${path.basename(name, ext)}.mp3`);
      if (toMp3(src, dst)) copied++;
    }
  }
  // Los WAV/OGG que ya estuvieran en public también pasan a MP3 y se eliminan.
  if (fs.existsSync(dest)) {
    for (const name of fs.readdirSync(dest)) {
      const ext = path.extname(name).toLowerCase();
      if (ext !== '.wav' && ext !== '.ogg') continue;
      const src = path.join(dest, name);
      const dst = path.join(dest, `${path.basename(name, ext)}.mp3`);
      if (toMp3(src, dst)) fs.unlinkSync(src);
    }
  }
  return copied;
};

const syncedCries = process.env.RELOADEX_SYNC_CRIES === '0' ? 0 : syncCries();

const isPlaceholderName = (name, id) => {
  if (!name) return true;
  const n = String(name).trim().toLowerCase();
  return (
    n === `forma especial #${id}`.toLowerCase() ||
    n === `pokémon #${id}`.toLowerCase() ||
    n === `pokemon #${id}`.toLowerCase() ||
    n.startsWith('forma especial #')
  );
};

const cleanAbility = (a) => {
  if (!a) return null;
  if (typeof a === 'object') {
    return { id: a.id, key: a.key, name: String(a.name || '').trim(), hidden: !!a.hidden };
  }
  let s = String(a).trim();
  let hidden = false;
  // formatos del proyecto original: "Nombre (Oculta)"
  const m = s.match(/^(.*?)\s*\((oculta|hidden)\)\s*$/i);
  if (m) { s = m[1].trim(); hidden = true; }
  return s ? { name: s, hidden } : null;
};

// Catálogo y asignación reales, generados por scripts/buildAbilities.mjs desde
// los DLL de habilidades y el script PokemonHabilidad del propio juego.
const GAME_ABILITIES = JSON.parse(fs.readFileSync(path.join(SRC_DATA, 'gameAbilities.json'), 'utf8'));
const ABILITY_BY_ID = new Map(GAME_ABILITIES.catalog.map((a) => [a.id, a]));
const ABILITY_ID_BY_KEY = new Map();
for (const a of GAME_ABILITIES.catalog) {
  if (!ABILITY_ID_BY_KEY.has(a.key)) ABILITY_ID_BY_KEY.set(a.key, a.id);
}
for (const [alias, target] of Object.entries(GAME_ABILITIES.aliases || {})) {
  const id = ABILITY_ID_BY_KEY.get(target);
  if (id) ABILITY_ID_BY_KEY.set(alias, id);
}
const ABILITY_ID_BY_NORMALIZED_KEY = new Map(
  [...ABILITY_ID_BY_KEY].map(([key, id]) => [
    String(key).toLowerCase().replace(/[^a-z0-9]/g, ''),
    id,
  ]),
);
const GAME_ASSIGNMENTS = new Map(
  Object.entries(GAME_ABILITIES.assignments || {}).map(([id, list]) => [Number(id), list]),
);
const normalizeAbilityKey = (value) => String(value || '')
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]/g, '');
const abilityIdFromRaw = (raw) => {
  if (raw == null) return null;
  if (typeof raw === 'number' || /^\d+$/.test(String(raw))) {
    const id = Number(raw);
    return ABILITY_BY_ID.has(id) ? id : null;
  }
  const key = String(raw).trim();
  if (ABILITY_ID_BY_KEY.has(key)) return ABILITY_ID_BY_KEY.get(key);
  return ABILITY_ID_BY_NORMALIZED_KEY.get(normalizeAbilityKey(key)) || null;
};
const displayAbilities = (list) => [...new Map((list || [])
  .filter((a) => a && ABILITY_BY_ID.has(a.id))
  .map((a) => [a.id, { id: a.id, hidden: !!a.hidden }])).values()]
  .sort((a, b) => a.id - b.id)
  .map((a) => {
    const gameAbility = ABILITY_BY_ID.get(a.id);
    return { id: a.id, key: gameAbility.key, name: gameAbility.name, hidden: a.hidden };
  });

// Orden de resolución: ID exacto del juego -> ID base -> otro ID con el mismo
// nombre del juego -> habilidades heredadas (solo para entradas que el script
// PokemonHabilidad no contempla, como formas/Gigamax añadidos después).
const abilitiesForGameId = (id, name, baseForm, existing) => {
  let raw = GAME_ASSIGNMENTS.get(Number(id));
  let source = raw ? 'game-script' : null;
  if (!raw && baseForm != null) {
    raw = GAME_ASSIGNMENTS.get(Number(baseForm));
    if (raw) source = 'game-script-base';
  }
  if (!raw && name && typeof gameIdByName === 'object') {
    const byNameId = gameIdByName.get(normName(name));
    if (byNameId != null) {
      raw = GAME_ASSIGNMENTS.get(byNameId);
      if (raw) source = 'game-script-name';
    }
  }
  if (!raw && Array.isArray(existing)) {
    raw = existing
      .map(cleanAbility)
      .filter(Boolean)
      .map((a) => {
        const abilityId = abilityIdFromRaw(a.id ?? a.key ?? a.name);
        return abilityId ? { id: abilityId, hidden: a.hidden } : null;
      })
      .filter(Boolean);
    source = 'dataset-cache';
  }
  const curatedSource = (GAME_ABILITIES.assignmentSources || {})[id];
  if (curatedSource) source = curatedSource;
  return { abilities: displayAbilities(raw), source };
};

const num = (v, d = null) => (Number.isFinite(Number(v)) ? Number(v) : d);

const cleanLink = (x) => {
  if (x == null) return null;
  const rawId = typeof x === 'object' ? (x.id ?? x) : x;
  const id = num(rawId);
  if (id == null) return null;
  const name = typeof x === 'object' ? x.name : null;
  const method = typeof x === 'object' ? (x.method || null) : null;
  return { id, name: name || null, method: method || null };
};

// ---------- 2b. textos REALES de Reloaded (archivos .dll cifrados por sustitución) ----------
const readText = (rel) => {
  try { return decodeFile(path.join(TEXT_DIR, rel)); } catch { return []; }
};
const gameNames = readText('es/txt_pkmn.dll');
const gameInfo = readText('es/dex_info.dll');
const gameHeights = readText('zz/dex_height_m.dll');
const gameWeights = readText('zz/dex_weight_kg.dll');
const gameSpecies = readText('es/dex_espec.dll');

// txt_pkmn.dll: el nombre se toma de su LÍNEA CANÓNICA, no de una correlación
// ciega con el ID en los demás archivos de texto:
//   IDs 1..1000       -> idx = id - 1
//   IDs 2001..2425    -> idx = id - 1001
//   variantes Mega/Gigamax -> idx = txt_pkmn.indexOf(nombre exacto)
// textIndexForId se conserva solo para resolver enlaces evolutivos heredados.
const textIndexForId = (id) => {
  const n = Number(id);
  if (n >= 1 && n <= 1000) return n - 1;
  if (n >= 2001 && n <= 2425) return n - 1001;
  return -1;
};
const canonicalNameLine = (id, name) => {
  const n = Number(id);
  if (n >= 100000 && name) {
    const exact = gameNames.indexOf(name);
    if (exact >= 0) return exact;
  }
  if (n >= 1 && n <= 1000) return n - 1;
  if (n >= 2001 && n <= 2425) return n - 1001;
  if (name) {
    const exact = gameNames.indexOf(name);
    if (exact >= 0) return exact;
  }
  return -1;
};
const gameNameForId = (id) => {
  const i = canonicalNameLine(id);
  return i >= 0 ? (gameNames[i] || null) : null;
};
// La descripción, categoría, altura y peso NO se infieren del nombre: el juego
// usa su propio mapa ID -> línea (GetOrdenDex / GetOrdenDexEspecial /
// NumeroPokemonEspecial). Ver `dexTextMap.mjs`; las correlaciones por nombre
// asignaban textos ajenos, por ejemplo la de Groudon a Marowak de Alola.

// nombre de archivo EXACTO de cada grito (los base van con ceros: 001.mp3).
// Se prefiere el nombre del juego; si la app empaquetó otro nombre, se añade como respaldo.
const cryFileById = new Map();
for (const dir of [CRIES_SOURCE, path.join(PUBLIC, 'cries')]) {
  if (!fs.existsSync(dir)) continue;
  for (const n of fs.readdirSync(dir)) {
    const m = /^(\d+)\.(wav|mp3|ogg)$/i.exec(n);
    if (m && !cryFileById.has(Number(m[1]))) cryFileById.set(Number(m[1]), n);
  }
}
const baseOfVariant = (id) => {
  const n = Number(id);
  if (n >= 200000) return n - 200000;
  if (n >= 150000) return n - 150000;
  if (n >= 100000) return n - 100000;
  return n;
};

// ---------- 1. cargar dataset actual de la app (procedencia, no verdad absoluta) ----------
// Se lee la copia ORIGINAL (no el pokemon.js reescrito que ya importa reloadex.json).
const backupPath = path.join(SRC_DATA, 'pokemon.original.backup.js');
const pokemonJsPath = fs.existsSync(backupPath) ? backupPath : path.join(SRC_DATA, 'pokemon.js');
let existing = [];
if (fs.existsSync(backupPath)) {
  const mod = await import(pathToFileURL(backupPath).href + `?t=${Date.now()}`);
  existing = Array.isArray(mod.pokemonData) ? mod.pokemonData : [];
} else if (fs.existsSync(OUT_JSON)) {
  // El archivo de salida ya es la fuente local de las fichas heredadas. Leerlo
  // como JSON evita cargar módulos React/Vite y hace que el generador corra en Node.
  existing = JSON.parse(fs.readFileSync(OUT_JSON, 'utf8'));
} else {
  const mod = await import(pathToFileURL(pokemonJsPath).href + `?t=${Date.now()}`);
  existing = Array.isArray(mod.pokemonData) ? mod.pokemonData : [];
}

const normName = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');

// El descifrador de Reloaded escribe algunas letras como "?" (Quilava ->
// "?uilava") y usa grafías propias (Capdos -> Zapdos). Estos alias permiten
// emparejar la ficha heredada por NOMBRE, nunca por el ID del hueco.
const GAME_NAME_ALIASES = new Map([
  ['nidoranh', 'nidoran♀'], ['nidoranm', 'nidoran♂'],
  ['farfetchd', "farfetch'd"], ['sirfetchd', "sirfetch'd"],
  ['porygonc', 'porygon-z'], ['capdos', 'zapdos'],
  ['cebstrika', 'zebstrika'], ['cigzagoon', 'zigzagoon'],
  ['cangoose', 'zangoose'], ['cubat', 'zubat'],
  ['cygarde', 'zygarde'], ['cacian', 'zacian'],
  ['camazenta', 'zamazenta'], ['cweilous', 'zweilous'],
]);
const gameNameKey = (value) => {
  const raw = String(value || '').toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/['’,]/g, '')
    .replace(/^\?u/, 'qu').replace(/^\?w/, 'qw')
    .replace(/[^a-z0-9]/g, '');
  return GAME_NAME_ALIASES.get(raw) ? normName(GAME_NAME_ALIASES.get(raw)) : raw;
};

// Tipos confirmados por textos del juego para criaturas exclusivas de Reloaded.
// Pikablue es la evolución de Pikachu (txt_menu.dll:473 y dex_info.dll:915) y
// sus movimientos propios Pikaturbo/Pikatormenta son descargas eléctricas.
// Drakeon y Duneon están confirmados literalmente en txt_dialog.dll.
const CURATED_GAME_TYPES = new Map([
  ['pikablue', { types: ['electric'], source: 'game-evolution-inferred' }],
  ['megapikablue', { types: ['electric'], source: 'game-evolution-inferred' }],
  ['drakeon', { types: ['dragon'], source: 'game-dialog-confirmed' }],
  ['duneon', { types: ['ground'], source: 'game-dialog-confirmed' }],
]);

// Tipos corregidos por ID. El tipo PRIMARIO sale de `TypeAPokemon.gml` (script
// real del juego, extraído en game-scripts-extra/TypeAPokemon.gml.txt) y los
// secundarios de las formas, de la wiki oficial de Pokémon Reloaded. Se aplican
// siempre por ID: buscar por nombre mezclaría las formas con su especie base.
const CURATED_TYPES_BY_ID = new Map([
  [498, ['ice', 'ground']], // Onix de Cristal
  [500, ['unknown']], // Mewthree: el juego sortea el tipo en cada combate
  [567, ['grass', 'ghost']], [568, ['fire', 'ghost']], [569, ['water', 'ghost']],
  [570, ['ground', 'ghost']], [571, ['psychic', 'ghost']], // Rotom nuevas formas
  [701, ['fire']], [702, ['water']], [703, ['grass']], [704, ['electric']],
  [705, ['rock']], [706, ['fighting']], [707, ['ground']], [708, ['psychic']],
  [709, ['poison']], [710, ['bug']], [711, ['ice']], [712, ['dark']],
  [713, ['steel']], [714, ['flying']], [715, ['ghost']], [716, ['dragon']],
  [717, ['unknown']], [807, ['fairy']], // Arceus (Tabla Prohibida / Tabla Duende)
  [822, ['rock', 'dragon']], // Dialga Primario
  [823, ['water']], [824, ['fire']], [825, ['ice']], // Castform
  [884, ['electric', 'fire']], [885, ['electric', 'water']], [886, ['electric', 'grass']],
  [888, ['electric', 'ice']], [889, ['electric', 'flying']], // Rotom electrodomésticos
  [921, ['electric', 'flying']], [922, ['psychic', 'flying']], [923, ['ghost', 'flying']], // Oricorio
  [998, ['dark', 'normal']], [999, ['dark', 'normal']], // Rattata/Raticate de Alola
  // Urshifu: TypeAPokemon.gml da primario Lucha (7) a 2236/2237 (sin TypeB GML extraído).
  // Evolución del juego (parseGameEvolutions.mjs): 2237 = "Nv: 36 + Agua Mística" (estilo Fluido) => Agua;
  // 2236 = "Nv: 36 + Gafas de Sol" (estilo Brusco) => Siniestro. Secundario inferido por esa evidencia.
  [2237, ['fighting', 'water']],
  [102236, ['fighting', 'dark']],
  [102237, ['fighting', 'water']],
  [1000, ['unknown']], // MissingNo
  [2016, ['ghost', 'fire']], // Marowak de Alola
  [2019, ['steel']], [2020, ['water']], [2021, ['bug']], [2022, ['dragon']],
  [2023, ['electric']], [2024, ['ghost']], [2025, ['fire']], [2026, ['fairy']],
  [2027, ['ice']], [2028, ['fighting']], [2029, ['grass']], [2030, ['psychic']],
  [2031, ['rock']], [2032, ['dark']], [2033, ['ground']], [2034, ['poison']],
  [2035, ['flying']], // Silvally (una entrada por tabla)
  [2051, ['psychic', 'steel']], [2052, ['psychic', 'ghost']], [2053, ['psychic', 'dragon']], // Necrozma
  [2126, ['fighting']], // Farfetch'd de Galar
  [2128, ['ice', 'psychic']], // Mr. Mime de Galar
  [2227, ['ice', 'fire']], // Darmanitan de Galar (Modo Daruma)
  [2246, ['ice']], // Snow Snorlax
  [2247, ['dark', 'fire']], // Black Tyranitar
  [2248, ['psychic', 'dark']], // Dark Mewtwo
  [2249, ['unknown']], // Dark Mewthree
  [2252, ['psychic', 'ice']], [2253, ['psychic', 'ghost']], // Calyrex Jinete Glacial/Espectral
  [2424, ['steel']], // Sudowoodo Dorado
  [100398, ['fighting', 'flying']], // Mega Staraptor
  [100358, ['psychic']], // Mega Chimeco (TypeAPokemon 100358 = Psíquico)
  [100952, ['bug', 'steel']], // Mega Golisopod (Golisopodita: Bicho/Acero)
  [100026, ['electric', 'fighting']], // Mega Raichu Z (wiki)
  [102001, ['electric', 'psychic']], // Mega Raichu A (wiki; base es Raichu de Alola)
  [102248, ['psychic', 'fighting']], // Mega Dark Mewtwo X (wiki)
  [202248, ['psychic', 'dark']], // Mega Dark Mewtwo Y (wiki)
  [102247, ['dark', 'fire']], // Mega Black Tyranitar
  [495, ['electric', 'dark']], [100495, ['electric', 'dark']], // Pikablue y Mega Pikablue
  [821, ['psychic', 'dark']], // Lugia Oscuro (Prisma Oscuro)
  [100006, ['fire', 'dragon']], [100127, ['bug', 'flying']], [100130, ['water', 'dark']],
  [100150, ['psychic', 'fighting']], [100181, ['electric', 'dragon']], [100254, ['grass', 'dragon']],
  [100306, ['steel']], [100334, ['dragon', 'fairy']], [100428, ['normal', 'fighting']],
  [100645, ['normal', 'fairy']], // Megas que cambian uno o ambos tipos
]);

// El backup con línea evolutiva (primeras generaciones) es el único dataset interno
// que registra METHODS de evolución. Se usa solo como dato heredado, nunca inventado.
const legacyEvoPath = path.join(SRC_DATA, 'pokemon_backup.js');
const legacyEvoMod = fs.existsSync(legacyEvoPath)
  ? await import(pathToFileURL(legacyEvoPath).href + `?t=${Date.now()}`)
  : { pokemonData: [] };
const legacyEvolutionById = new Map(
  (Array.isArray(legacyEvoMod.pokemonData) ? legacyEvoMod.pokemonData : [])
    .map((p) => [num(p.id), p])
    .filter(([id]) => id != null),
);

// pokemonFull.js registra más métodos de evolución (p. ej. las 8 ramas de Eevee).
// Se importa quitando su dependencia extensionless para que Node pueda leerlo.
const fullEvoSource = fs.readFileSync(path.join(SRC_DATA, 'pokemonFull.js'), 'utf8')
  .replace(/^import .*$/gm, '')
  .replace(/^export \{[^}]*\};$/gm, '');
const fullEvoUrl = `data:text/javascript;base64,${Buffer.from(fullEvoSource).toString('base64')}`;
const fullEvoMod = await import(fullEvoUrl);
const fullEvolutionById = new Map(
  (Array.isArray(fullEvoMod.fullPokemonData) ? fullEvoMod.fullPokemonData : [])
    .map((p) => [num(p.id), p])
    .filter(([id]) => id != null),
);
const fullEvolutionByName = new Map(
  (Array.isArray(fullEvoMod.fullPokemonData) ? fullEvoMod.fullPokemonData : [])
    .map((p) => [normName(p.name), p])
    .filter(([key]) => key),
);
const fullEvolutionByGameName = new Map();
for (const p of (Array.isArray(fullEvoMod.fullPokemonData) ? fullEvoMod.fullPokemonData : [])) {
  const key = gameNameKey(p.name);
  if (key && !fullEvolutionByGameName.has(key)) fullEvolutionByGameName.set(key, p);
}

// CORRECCIÓN de un error del backup interno: el ID 979 del backup era "Annihilape",
// pero en Reloaded 979 es "Tapu Fini" (txt_pkmn.dll). El ID real de Annihilape es 2357.
{
  const primeape = legacyEvolutionById.get(57);
  if (primeape && Array.isArray(primeape.evolutions)) {
    primeape.evolutions = primeape.evolutions.map((e) => {
      const link = cleanLink(e);
      return link && /annihilape/i.test(link.name || '') ? { ...link, id: 2357 } : e;
    });
  }
  const annihilape = legacyEvolutionById.get(2357);
  if (annihilape) annihilape.prevEvolution = { id: 57, name: 'Primeape', method: 'Furia 20x' };
}

// Eevee: el propio juego confirma 18 especies evolutivas por piedras
// (dex_info.dll:133 y txt_dialog.dll:14712). La correspondencia piedra -> especie
// está en la wiki oficial del juego; los nombres/IDs de las piedras se contrastaron
// con txt_obj.dll (es/en). ID 738 = Sylveon; 2054-2059 son los IDs de sprite de
// Aereon...Titaneon (en txt_pkmn.dll ocupan las líneas 1054-1059).
const EEVEE_STONE_EVOLUTIONS = [
  [134, 'Piedra Agua'],
  [135, 'Piedra Trueno'],
  [136, 'Piedra Fuego'],
  [196, 'Piedra Solar'],
  [197, 'Piedra Lunar'],
  [470, 'Piedra Hoja'],
  [471, 'Piedra Hielo'],
  [738, 'Piedra Ninfa'],
  [505, 'Piedra Día'],
  [506, 'Piedra Noche'],
  [507, 'Piedra Alba'],
  [508, 'Piedra Mineral'],
  [2054, 'Piedra Celeste'],
  [2055, 'Piedra Bicho'],
  [2056, 'Piedra Desierto'],
  [2057, 'Piedra Marte'],
  [2058, 'Piedra Venus'],
  [2059, 'Piedra Metálica'],
];

const byId = new Map();
for (const p of existing) {
  const id = num(p.id);
  if (id == null) continue;
  if (!byId.has(id)) byId.set(id, []);
  byId.get(id).push(p);
}
const pickExisting = (id) => {
  const arr = byId.get(Number(id)) || [];
  // preferir entrada con nombre real (no placeholder)
  return arr.find((p) => !isPlaceholderName(p.name, id)) || arr[0] || null;
};

const existingByName = new Map();
const existingByGameName = new Map();
for (const p of existing) {
  const key = normName(p.name);
  if (!key || existingByName.has(key)) continue;
  existingByName.set(key, p);
  const gameKey = gameNameKey(p.name);
  if (gameKey && !existingByGameName.has(gameKey)) existingByGameName.set(gameKey, p);
}

// ---------- 2. ground truth de IDs desde el juego + lo empaquetado ----------
const gameNormal = numericIdsFromDir(path.join(GAME_DATA, 'pkmn'));
const gameShiny = numericIdsFromDir(path.join(GAME_DATA, 'pkmn_shiny'));
const gameCries = numericIdsFromDir(CRIES_SOURCE, ['.wav', '.mp3', '.ogg']);

const appNormal = numericIdsFromDir(path.join(PUBLIC, 'sprites', 'normal'));
const appShiny = numericIdsFromDir(path.join(PUBLIC, 'sprites', 'shiny'));
const appCries = numericIdsFromDir(path.join(PUBLIC, 'cries'), ['.wav', '.mp3', '.ogg']);

// IDs de existencia: sprites NORMALES del juego + app + datos previos. (El shiny NO crea Pokémon nuevos.)
const normalIds = new Set([...gameNormal.ids, ...appNormal.ids].filter((n) => Number.isFinite(n)));
const cryIds = new Set([
  ...gameCries.ids, ...appCries.ids,
  ...appCries.names.map((n) => path.basename(n, path.extname(n))).filter((b) => /^\d+$/.test(b)).map(Number),
].map(Number));

// shiny: el juego lo guarda como 1000+ID (1.gif -> 1001.gif); la app también tiene
// copias renombradas a ID base. Se comprueban ambos nombres y se recuerda el real
// para pedir siempre un archivo que exista.
const shinyRaw = new Set([...gameShiny.ids, ...appShiny.ids].map(Number));
const shinyFileFor = (id) => {
  const n = Number(id);
  if (!Number.isFinite(n)) return null;
  if (shinyRaw.has(n)) return `${n}.gif`;
  if (shinyRaw.has(1000 + n)) return `${1000 + n}.gif`;
  return null;
};
const hasShinyFor = (id) => !!shinyFileFor(id);

// ---------- 3. construir entradas ----------
const allIds = new Set();
for (const id of normalIds) allIds.add(id);
for (const id of byId.keys()) allIds.add(id);
allIds.delete(0); // 0.gif / huevo no son un Pokémon

const baseIds = [...allIds].filter((id) => id < 100000).sort((a, b) => a - b);
const baseNameById = new Map();
for (const id of baseIds) {
  const gname = gameNameForId(id);
  const ex = pickExisting(id);
  if (gname) baseNameById.set(id, gname);
  else if (ex && !isPlaceholderName(ex.name, id)) baseNameById.set(id, ex.name);
}
// El txt del juego comparte nombre entre especie y forma especial; los enlaces
// evolutivos deben mostrar el nombre propio (Black Tyranitar, Dark Mewtwo...).
for (const [id, override] of NAME_OVERRIDES_BY_ID) {
  if (id < 100000 && baseNameById.has(id)) baseNameById.set(id, override.name);
}

// ID real en Reloaded para un nombre del juego (útil cuando el ID cambió en el juego).
const gameIdByName = new Map();
gameNames.forEach((name, i) => {
  const id = i < 1000 ? i + 1 : i + 1001;
  const key = normName(name);
  if (key && !gameIdByName.has(key)) gameIdByName.set(key, id);
});
for (const [id, name] of baseNameById) {
  const key = normName(name);
  if (key && !gameIdByName.has(key)) gameIdByName.set(key, id);
}

// Emparejar las variantes reales del juego (Mega / Gigamax) con sus IDs de sprite.
const variantNames = new Map();
{
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
  const megaList = gameNames.filter((n) => /^mega /i.test(n));
  const gigaList = gameNames.filter((n) => /gigamax/i.test(n));
  const byBase = new Map();
  for (const id of allIds) {
    if (id < 100000) continue;
    const base = baseOfVariant(id);
    if (!byBase.has(base)) byBase.set(base, []);
    byBase.get(base).push(id);
  }
  for (const [base, ids] of byBase) {
    const bn = gameNameForId(base) || baseNameById.get(base);
    if (!bn) continue;
    const nb = norm(bn);
    const candidates = [
      ...megaList.filter((n) => norm(n).includes(nb)),
      ...gigaList.filter((n) => norm(n).includes(nb)),
    ];
    const unique = [...new Set(candidates)];
    ids.sort((a, b) => a - b).forEach((id, i) => {
      const found = unique[i];
      if (found) variantNames.set(id, { name: found, label: /gigamax/i.test(found) ? 'Gigamax' : 'Mega evolución' });
    });
  }
}

const entries = [];
const stats = { total: 0, base: 0, mega: 0, forme: 0, unknownNames: 0, withStats: 0, withShiny: 0, withCry: 0 };

for (const id of [...allIds].sort((a, b) => a - b)) {
  const ex = pickExisting(id);
  const hasNormal = idSetHas(normalIds, id);
  const hasShiny = hasShinyFor(id);
  const hasCry = idSetHas(cryIds, id);

  // forma
  let form = 'base';
  let baseForm = null;
  if (id >= 100000) {
    // esquema Reloaded: +100000 mega, +150000 mega2 (X/Y), +200000 forma
    const offset = id >= 200000 ? 200000 : id >= 150000 ? 150000 : 100000;
    const candidateBase = id - offset;
    baseForm = baseIds.includes(candidateBase) ? candidateBase : null;
    form = baseForm != null && offset !== 200000 ? 'mega' : 'forme';
  } else if (id >= 2001 && id < 100000) {
    form = 'forme'; // registrados en el juego; naturaleza exacta sin verificar
  }

  // nombre: PRIMERO el nombre real del juego (txt_pkmn.dll descifrado)
  let name = null;
  let nameSource = 'unknown';
  let formLabel = null;
  const gname = gameNameForId(id);
  const variant = variantNames.get(id);
  if (gname) {
    name = gname;
    nameSource = 'reloaded-game-text';
  } else if (variant) {
    name = variant.name;
    formLabel = variant.label;
    nameSource = 'reloaded-game-text';
  } else if (ex && !isPlaceholderName(ex.name, id)) {
    name = ex.name;
    nameSource = 'official-base'; // datos heredados, solo cuando Reloaded no da nombre
  } else if (form === 'mega' && baseForm != null && baseNameById.get(baseForm)) {
    name = `Mega ${baseNameById.get(baseForm)}`;
    nameSource = 'inferred-mega';
  }
  const nameOverride = NAME_OVERRIDES_BY_ID.get(Number(id));
  if (nameOverride) {
    name = nameOverride.name;
    nameSource = nameOverride.source || 'reloaded-game-text';
  }
  // Mega Raichu Y y Mega Dark Mewtwo Y usan el offset +200000 (formas), pero
  // son megas: el juego los mega-evoluciona con su megapiedra.
  if (id >= 100000 && /^mega\b/i.test(name || '')) form = 'mega';
  if (!formLabel) {
    // Las formas regionales (Alola/Galar/Hisui/Paldea) conservan la etiqueta
    // que ya traía el dataset; el nombre del juego no la incluye.
    const priorLabel = ex && !isPlaceholderName(ex.name, id) && typeof ex.formLabel === 'string'
      ? ex.formLabel : null;
    formLabel = form === 'mega' ? 'Mega evolución'
      : id >= 200000 ? 'Forma'
        : id >= 100000 ? 'Mega evolución'
          : priorLabel;
  }
  if (!name) { nameSource = 'unknown'; stats.unknownNames++; }

  // dato real: solo si la entrada heredada NO es placeholder
  const exReal = ex && !isPlaceholderName(ex.name, id) ? ex : null;
  const baseReal = baseForm != null ? pickExisting(baseForm) : null;
  const baseRealOK = baseReal && !isPlaceholderName(baseReal.name, baseForm) ? baseReal : null;
  // Reloaded reutiliza los IDs oficiales con otros nombres (495 es Pikablue,
  // no Snivy). La ficha por ID solo vale cuando el NOMBRE coincide; si no,
  // se busca por nombre y se deja sin type cuando no existe esa ficha.
  const isCustomGameId = id >= 2001 && id < 100000;
  const nameMatchesLegacy = !!exReal && gameNameKey(exReal.name) === gameNameKey(name);
  const byName = existingByGameName.get(gameNameKey(name))
    || (isCustomGameId ? existingByName.get(normName(name)) : null) || null;
  const baseGameName = baseForm != null ? baseNameById.get(baseForm) : null;
  const baseTypeEntry = baseGameName ? (existingByGameName.get(gameNameKey(baseGameName)) || null) : null;

  // tipos (no están en los textos legibles del juego: se marcan como heredados)
  let types = null;
  let typesSource = 'unknown';
  // Prioridad por ID exacto: varias formas comparten nombre (Ogerpon, Terapagos,
  // Orphegasus de Galar...), así que buscar solo por nombre mezclaría sus tipos.
  const exactTypeEntry = nameMatchesLegacy && exReal
    && Array.isArray(exReal.types) && exReal.types.length ? exReal : null;
  const typeEntry = exactTypeEntry || byName || (nameMatchesLegacy ? exReal : null) || baseTypeEntry;
  if (Array.isArray(typeEntry?.types) && typeEntry.types.length) {
    types = typeEntry.types.map((t) => String(t).toLowerCase());
    typesSource = exactTypeEntry ? (exReal.typesSource || 'official-name-matched')
      : byName ? 'official-name-matched'
      : (nameMatchesLegacy && exReal ? 'official-base'
        : (baseTypeEntry ? 'inferred-base' : 'unknown'));
  }
  // Tipos verificados/inferidos de los propios textos del juego, solo cuando
  // no existe ficha oficial con ese nombre (no se heredan del hueco de ID).
  const curated = CURATED_GAME_TYPES.get(gameNameKey(name));
  if (curated && (!typeEntry || !Array.isArray(typeEntry.types) || !typeEntry.types.length)) {
    types = [...curated.types];
    typesSource = curated.source;
  }
  // No se inventa el tipo Normal para las criaturas exclusivas del juego.
  if (!types) types = [];

  // Correcciones por ID: TypeAPokemon.gml es la autoridad del tipo PRIMARIO y
  // la wiki oficial del juego documenta los secundarios de las formas. Tienen
  // prioridad sobre la herencia por nombre porque muchas formas (Arceus,
  // Silvally, Rotom, Castform, regionales) comparten nombre con su especie base
  // y no deben copiar sus tipos.
  const curatedById = CURATED_TYPES_BY_ID.get(Number(id));
  if (curatedById) {
    types = [...curatedById];
    typesSource = 'TypeAPokemon.gml+reloaded-wiki';
  }

  // El GML del juego es la autoridad; para estas megas sin tabla GML usamos
  // únicamente las seis stats publicadas en la wiki del juego.
  const sharedStatsId = SHARED_GML_STATS_BY_ID.get(id);
  const sharedStats = sharedStatsId != null ? (GAME_BASE_STATS[String(sharedStatsId)] || null) : null;
  const gameStats = GAME_BASE_STATS[String(id)] || GAME_BASE_STATS[id] || null;
  const wikiStats = WIKI_STATS_BY_ID.get(id) || null;
  const statEntry = sharedStats ? { stats: sharedStats }
    : gameStats || wikiStats || (UNEXTRACTED_193_MEGA_STATS.has(id) ? null
      : (byName?.stats ? byName : null) || (exReal?.stats ? exReal : null)
        || (baseTypeEntry?.stats ? baseTypeEntry : null)
        || (form !== 'base' && baseRealOK?.stats ? baseRealOK : null));
  const s = statEntry?.stats || statEntry || null;
  const statsObj = s ? {
    hp: num(s.hp, 0), attack: num(s.attack, 0), defense: num(s.defense, 0),
    spAttack: num(s.spAttack ?? s.specialAttack, 0), spDefense: num(s.spDefense ?? s.specialDefense, 0),
    speed: num(s.speed, 0),
  } : null;
  const statsSource = sharedStats ? 'game-gml-shared-form'
    : gameStats ? (id >= 100000 && GAME_BASE_STATS_FALLBACKS[id] ? 'game-gml-alias-base' : 'game-gml')
      : wikiStats ? 'reloaded-wiki'
        : (UNEXTRACTED_193_MEGA_STATS.has(id) ? 'unavailable-new-game-gml'
          : (statsObj
            ? (byName?.stats ? 'official-name-matched'
              : (nameMatchesLegacy && exReal?.stats ? 'official-base'
                : (exReal?.stats ? 'inferred-slot' : 'inferred-base')))
            : 'unknown'));

  const abilityEntry = byName || (nameMatchesLegacy ? exReal : null)
    || (NAME_OVERRIDES_BY_ID.has(Number(id)) ? exReal : null) || null;
  const resolvedAbilities = abilitiesForGameId(id, name, baseForm, abilityEntry?.abilities);
  const abilities = resolvedAbilities.abilities;

  // Línea evolutiva: los scripts GML del juego son la autoridad. El backup
  // heredado queda solo como fallback para lo que el GML no declara.
  const gameEvo = gameEvolutionById.get(id) || null;
  const hasGameEvo = !!gameEvo && (gameEvo.evolutions.length > 0 || gameEvo.prevEvolution.length > 0);
  const legacy = hasGameEvo ? null : (nameMatchesLegacy
    ? (legacyEvolutionById.get(id) || fullEvolutionById.get(id))
    : null)
    || fullEvolutionByGameName.get(gameNameKey(name))
    || (isCustomGameId ? fullEvolutionByName.get(normName(name)) : null)
    || null;
  const resolveLink = (x) => {
    const link = cleanLink(x);
    if (!link) return null;
    const currentName = baseNameById.get(link.id) || gameNames[textIndexForId(link.id)];
    if (!allIds.has(link.id) || normName(currentName) !== normName(link.name)) {
      const gameId = gameIdByName.get(normName(link.name));
      if (gameId != null) link.id = gameId;
    }
    link.name = baseNameById.get(link.id) || gameNames[textIndexForId(link.id)] || link.name;
    return link;
  };
  const sourcePrev = gameEvo?.prevEvolution?.[0] || legacy?.prevEvolution || null;
  let prevEvolution = sourcePrev ? resolveLink(sourcePrev) : null;
  if (!prevEvolution && form === 'mega' && baseForm != null) {
    prevEvolution = { id: baseForm, name: baseNameById.get(baseForm) || null, method: null };
  }
  const sourceEvolutions = hasGameEvo ? gameEvo.evolutions : (Array.isArray(legacy?.evolutions) ? legacy.evolutions : []);
  let evolutions = sourceEvolutions.map(resolveLink).filter(Boolean);

  // Eevee: 18 evoluciones por piedra, sin felicidad/amistad ni nivel.
  if (id === 133) {
    evolutions = EEVEE_STONE_EVOLUTIONS
      .map(([target, method]) => resolveLink({
        id: target,
        name: baseNameById.get(target) || gameNames[textIndexForId(target)] || null,
        method,
      }))
      .filter(Boolean);
  }
  const eeveeStone = EEVEE_STONE_EVOLUTIONS.find(([target]) => target === id);
  if (eeveeStone) {
    prevEvolution = resolveLink({ id: 133, name: 'Eevee', method: eeveeStone[1] });
  }

  const moves = Array.isArray(legacy?.moves) ? legacy.moves.slice() : [];

  // descripción / altura / peso / categoría: línea EXACTA que usa el juego.
  const dexText = dexTextForId(id);
  const description = dexText.description || null;
  const height = dexText.height;
  const weight = dexText.weight;
  const species = dexText.species || null;
  const cryRaw = cryFileById.get(id);
  // Los gritos se empaquetan como MP3 (mucho más livianos que el WAV del juego).
  const cryFile = cryRaw ? cryRaw.replace(/\.(wav|ogg)$/i, '.mp3') : null;

  const entry = {
    id,
    name: name || `Pokémon #${id}`,
    nameSource,
    displayName: name || `Pokémon #${id}`,
    types,
    typesSource,
    stats: statsObj,
    statsSource,
    abilities,
    abilitiesSource: resolvedAbilities.source,
    moves,
    prevEvolution,
    evolutions,
    evolutionKnown: hasGameEvo || !!legacy,
    height,
    weight,
    species,
    description,
    generation: (byName?.generation || (nameMatchesLegacy ? exReal?.generation : null)) || null,
    region: (byName?.region || (nameMatchesLegacy ? exReal?.region : null)) || null,
    form,
    baseForm,
    formLabel: form === 'base' ? null : formLabel,
    formName: form === 'mega' ? formLabel : null,
    sprite: {
      normal: hasNormal,
      shiny: hasShiny,
      shinyFile: shinyFileFor(id),
      cry: !!cryFile,
      cryFile,
    },
    source: nameSource === 'reloaded-game-text' ? 'reloaded-game-text' : (exReal ? 'merged' : 'reloaded-structure'),
  };

  // enlazar mega <-> base
  if (form === 'mega' && baseForm != null) entry.baseFormName = baseNameById.get(baseForm) || null;

  entries.push(entry);
  stats.total++;
  if (form === 'base') stats.base++; else if (form === 'mega') stats.mega++; else stats.forme++;
  if (statsObj) stats.withStats++;
  if (hasShiny) stats.withShiny++;
  if (cryFile) stats.withCry++;
}

// enlazar megas en la forma base (evolución/mega)
const megasByBase = new Map();
for (const e of entries) {
  if (e.form === 'mega' && e.baseForm != null) {
    if (!megasByBase.has(e.baseForm)) megasByBase.set(e.baseForm, []);
    megasByBase.get(e.baseForm).push(e.id);
  }
}
for (const e of entries) {
  const megas = megasByBase.get(e.id);
  if (megas && megas.length) e.megaEvolutions = megas;
}

// Variantes: base + todas sus formas reales (mega / Gigamax / forma).
// El método solo se muestra cuando viene del nombre del juego; nunca se inventa.
const entryById = new Map(entries.map((e) => [e.id, e]));
const variantsByBase = new Map();
for (const e of entries) {
  if (e.baseForm == null) continue;
  if (!variantsByBase.has(e.baseForm)) variantsByBase.set(e.baseForm, []);
  variantsByBase.get(e.baseForm).push(e);
}
for (const [baseId, forms] of variantsByBase) {
  const base = entryById.get(baseId);
  const all = [base, ...forms].filter(Boolean);
  const links = all.map((e) => ({
    id: e.id,
    name: e.name,
    form: e.form,
    label: e.form === 'base' ? 'Base' : (e.formLabel || (e.form === 'mega' ? 'Mega evolución' : 'Forma')),
    method: e.form === 'base' || e.nameSource !== 'reloaded-game-text' ? null : (e.formLabel || null),
  }));
  for (const e of all) e.variants = links;
}

// ---------- 3b. campos que antes se resolvían en tiempo de ejecución ----------
// pokemon.js rellenaba tipos/generación/región usando el backup oficial al
// arrancar. Haciéndolo aquí el índice ligero viene completo y la lista ya no
// necesita importar el backup (386 KB) ni el dataset completo (1,44 MB).
const GENERATION_RANGES = [
  { max: 151, generation: 'Gen I', region: 'Kanto' },
  { max: 251, generation: 'Gen II', region: 'Johto' },
  { max: 386, generation: 'Gen III', region: 'Hoenn' },
  { max: 493, generation: 'Gen IV', region: 'Sinnoh' },
  { max: 649, generation: 'Gen V', region: 'Teselia' },
  { max: 721, generation: 'Gen VI', region: 'Kalos' },
  { max: 809, generation: 'Gen VII', region: 'Alola' },
  { max: 905, generation: 'Gen VIII', region: 'Galar' },
  { max: 1000, generation: 'Gen IX', region: 'Paldea' },
];
const officialByName = new Map();
const officialById = new Map();
for (const e of existing) {
  const key = gameNameKey(e.name);
  if (key && !officialByName.has(key)) officialByName.set(key, e.types || []);
  officialById.set(num(e.id), e);
}
const baseIdFor = (p) => {
  if (p?.baseForm != null) return num(p.baseForm);
  const id = num(p?.id);
  if (!Number.isFinite(id) || id < 100000) return id;
  return id - (id >= 200000 ? 200000 : id >= 150000 ? 150000 : 100000);
};
const groupFor = (p) => {
  const id = baseIdFor(p);
  if (id >= 2001) return { generation: 'Gen Star', region: 'Región Star' };
  return GENERATION_RANGES.find((r) => id <= r.max) || { generation: null, region: null };
};

for (const e of entries) {
  e.id = num(e.id);
  if (!Array.isArray(e.types) || !e.types.length) {
    const key = gameNameKey(e.name);
    if (officialByName.has(key)) e.types = [...officialByName.get(key)];
    else {
      const official = officialById.get(baseIdFor(e));
      if (official && gameNameKey(official.name) === key) e.types = [...(official.types || [])];
    }
  }
  if (!e.generation || !e.region) {
    const group = groupFor(e);
    if (!e.generation) e.generation = group.generation;
    if (!e.region) e.region = group.region;
  }
}

// ---------- 3c. índice ligero para lista, equipo y árbol evolutivo ----------
const INDEX_FIELDS = [
  'id', 'name', 'displayName', 'baseFormName',
  'form', 'baseForm', 'formLabel', 'types', 'generation', 'region',
  'stats', 'evolutionKnown', 'prevEvolution', 'evolutions', 'variants',
];
const pokemonIndex = entries.map((p) => {
  const slim = {};
  for (const key of INDEX_FIELDS) if (p[key] !== undefined) slim[key] = p[key];
  if (p.sprite) {
    const sprite = {};
    if (p.sprite.shinyFile) sprite.shinyFile = p.sprite.shinyFile;
    if (p.sprite.cryFile) sprite.cryFile = p.sprite.cryFile;
    slim.sprite = sprite;
  }
  return slim;
});

const knownIds = new Set(entries.map((e) => e.id));
const orphanCryIds = [...cryIds].filter((id) => !knownIds.has(id)).sort((a, b) => a - b);

// ---------- 4. escribir ----------
fs.writeFileSync(OUT_JSON, JSON.stringify(entries, null, 2));
fs.writeFileSync(OUT_INDEX, JSON.stringify(pokemonIndex));
const provenance = {
  generatedAt: new Date().toISOString(),
  gameDataDir: GAME_DATA,
  criesSourceDir: CRIES_SOURCE,
  syncedCries,
  note:
    'IDs, sprites, shiny (nombre real <ID+1000>.gif), baseForm, nombres, descripciones, categoría, altura y peso son verificables en disco ' +
    '(textos del juego descifrados). Los gritos se toman de la carpeta de audio que mantiene el usuario y se sincronizan a public/cries. ' +
    'types/stats siguen siendo datos heredados; el juego no expone esa tabla en archivos legibles. ' +
    'Los tipos se resuelven por NOMBRE del juego: cuando Reloaded reutiliza un ID con otro nombre no se copia el tipo del hueco, y las criaturas exclusivas sin ficha oficial se dejan sin tipo. ' +
    'El enlace Primeape -> Annihilape se corrigió al ID real 2357 (979 es Tapu Fini en Reloaded). ' +
    'Los gritos huérfanos no se asignan a ningún Pokémon porque no tienen sprite/entrada en el juego.',
  counts: stats,
  sources: {
    gameNormalSprites: gameNormal.ids.size,
    gameShinySprites: gameShiny.ids.size,
    gameCries: gameCries.ids.size,
    appNormalSprites: appNormal.ids.size,
    appShinySprites: appShiny.ids.size,
    appCries: appCries.ids.size,
    existingEntries: existing.length,
    gameTextNames: gameNames.length,
    gameTextDescriptions: gameInfo.length,
    orphanCryIds,
  },
};
fs.writeFileSync(OUT_REPORT, JSON.stringify(provenance, null, 2));

console.log('[Reloadex] dataset generado:', OUT_JSON);
console.log(JSON.stringify(provenance.counts, null, 2));
console.log('fuentes:', JSON.stringify(provenance.sources, null, 2));
