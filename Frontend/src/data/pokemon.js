// =============================================================
// Reloadex — datos de Pokémon Reloaded
// =============================================================
// Fuente de verdad: Pokémon Reloaded (D:\Juegos\Reloaded).
//   - IDs y sprites/shiny/gritos verificados en disco.
//   - Dataset COMPLETO generado por scripts/buildReloadexData.mjs -> reloadex.json
//   - Nombres, descripciones, categoría, altura y peso vienen de los textos reales
//     del juego (descifrados en scripts/decodeReloaded.mjs).
//   - Stats base: tablas reales del GML del EXE (`gameBaseStats.json`), aplicadas
//     por `scripts/patchGameStats.mjs` y por `buildReloadexData.mjs`. Incluyen
//     evoluciones, megas y formas; 66 IDs sin tabla propia usan la reducción
//     `NumeroPokemonEspecial` del propio juego.
//   - Types siguen siendo datos heredados; se marcan internamente, nunca se muestran.
//   Re-generar con:  node scripts/buildReloadexData.mjs
// =============================================================

import { getDataset } from '../api/store';
import gameLifeStats from './gameLifeStats.json';

let reloadexData = getDataset('reloadex');
// import { pokemonData as officialData } from './pokemon.original.backup.js';

// La numeración de Reloadex es la de los sprites del juego. Las generaciones se
// derivan de esa numeración para que TODAS las entradas (formas y IDs propios)
// puedan filtrarse, incluso cuando el dataset heredado no traía región.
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

export function generationForPokemon(p) {
  const id = Number(p?.baseForm ?? p?.id);
  if (id >= 2001) return 'Gen Star';
  const found = GENERATION_RANGES.find((r) => id <= r.max);
  return found ? found.generation : null;
}

export function regionForPokemon(p) {
  const id = Number(p?.baseForm ?? p?.id);
  if (id >= 2001) return 'Región Star';
  const found = GENERATION_RANGES.find((r) => id <= r.max);
  return found ? found.region : null;
}

// Los snapshots publicados pueden traer etiquetas con formatos distintos
// ("Gen 5", "Generación V", etc.). La Pokédex usa siempre las etiquetas
// canónicas para que el filtro coincida también con datos remotos antiguos.
export function normalizeGeneration(value) {
  const label = String(value ?? '').trim().toLowerCase();
  if (!label) return null;
  if (label.includes('star')) return 'Gen Star';
  const match = label.match(/(?:gen(?:eraci[oó]n)?\s*)?(\d+|i{1,3}|iv|v|vi{0,3}|ix)\b/i);
  if (!match) return value;
  const token = match[1].toUpperCase();
  const roman = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9 };
  const number = /^\d+$/.test(token) ? Number(token) : roman[token];
  return number >= 1 && number <= 9 ? `Gen ${['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'][number - 1]}` : value;
}

const isMissingNo = (pokemon) => /missing\s*no|missigno/i.test(String(pokemon?.name ?? pokemon?.displayName ?? ''));

// El juego reutiliza IDs de la Pokédex oficial con otros nombres (Pikablue
// ocupa el hueco 495, que en la lista oficial es Snivy). Copiar tipos por ID
// asignaba Planta a Pikablue. Aquí los tipos se resuelven por NOMBRE del juego.
const NAME_ALIASES = {
  'nidoran h.': 'nidoran♀',
  'nidoran m.': 'nidoran♂',
  'farfetch,d': "farfetch'd",
  'sirfetch,d': "sirfetch'd",
  'porygon-c': 'porygon-z',
  capdos: 'zapdos',
  cebstrika: 'zebstrika',
  cigzagoon: 'zigzagoon',
  cangoose: 'zangoose',
  cubat: 'zubat',
  cygarde: 'zygarde',
  cacian: 'zacian',
  camazenta: 'zamazenta',
  cweilous: 'zweilous',
};

const normalizeName = (value) =>
  String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’,]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const gameNameKey = (value) => {
  let key = normalizeName(value);
  if (NAME_ALIASES[key]) key = normalizeName(NAME_ALIASES[key]);
  return key.replace(/^\?u/, 'qu').replace(/^\?w/, 'qw');
};

// officialData ya no es necesario porque reloadex.json tiene tipos completos
const officialByName = new Map();
const officialById = new Map();
// for (const entry of officialData) {
//   const key = gameNameKey(entry.name);
//   if (key && !officialByName.has(key)) officialByName.set(key, entry.types || []);
//   officialById.set(Number(entry.id), entry);
// }

const baseIdOf = (p) => {
  if (p?.baseForm != null) return Number(p.baseForm);
  const id = Number(p?.id);
  if (!Number.isFinite(id) || id < 100000) return id;
  return id - (id >= 200000 ? 200000 : id >= 150000 ? 150000 : 100000);
};

// El dataset ya trae los tipos resueltos por NOMBRE (y los pocos tipos
// confirmados por los textos del juego). Solo se calculan aquí si faltan.
// Nunca se cae al tipo del Pokémon oficial que ocupa el mismo ID.
const typesFor = (p) => {
  if (Array.isArray(p?.types) && p.types.length) return [...p.types];
  const key = gameNameKey(p.name);
  if (officialByName.has(key)) return [...officialByName.get(key)];
  const officialAtId = officialById.get(baseIdOf(p));
  if (officialAtId && gameNameKey(officialAtId.name) === key) return [...(officialAtId.types || [])];
  return [];
};

// IDs SIEMPRE numéricos. La generación/región se calcula para cada entrada.
export const pokemonData = [];

function rebuildPokemonData() {
  reloadexData = getDataset('reloadex');
  // Se sustituye el contenido del mismo array: quienes lo importaron siguen
  // viendo los cambios del admin sin recargar la página.
  pokemonData.splice(
    0,
    pokemonData.length,
    ...reloadexData.map((p) => ({
      ...p,
      ...gameLifeStats[String(p.id)],
      id: Number(p.id),
      types: typesFor(p),
      // MissingNo ocupa el ID 1000 como entrada especial; no pertenece a
      // ninguna generación y no debe aparecer dentro del filtro Gen IX.
      generation: isMissingNo(p) ? null : normalizeGeneration(p.generation || generationForPokemon(p)),
      region: p.region || regionForPokemon(p),
    })),
  );
}

rebuildPokemonData();

/** Tras guardar una edición del admin, recoge el dataset ya refrescado. */
export function syncPokemonData() {
  rebuildPokemonData();
}

// Las constantes viven en typeMeta.js (sin datos) para no arrastrar este
// módulo a la lista. Se re-exportan por compatibilidad con código antiguo.
export { typeColors, typeTranslations } from './typeMeta.js';

// Compatibilidad con código antiguo
export const getPokemonById = (id) =>
  pokemonData.find((p) => Number(p.id) === Number(id)) || null;
