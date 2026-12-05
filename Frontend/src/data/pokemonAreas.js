// =============================================================
// Reloadex — zonas de captura e intercambios de Pokémon Reloaded
// =============================================================
// Los datos se generan desde los scripts GML y los textos del juego con:
//   npm run build:areas
// La app solo lee el JSON generado; nunca inventa ubicaciones.
import { getDataset } from '../api/store';
import { dedupeWildLocations } from './wildLocations';

const asArray = (value) => (Array.isArray(value) ? value : []);
const text = (value) => (value == null ? '' : String(value).trim());

const firstText = (item, keys) => {
  for (const key of keys) {
    const value = text(item?.[key]);
    if (value) return value;
  }
  return '';
};

const baseIdOf = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 100000) return n;
  const offset = n >= 200000 ? 200000 : n >= 150000 ? 150000 : 100000;
  return n - offset;
};

const normalizeWild = (entry) => dedupeWildLocations(asArray(entry.wild || entry.encounters || entry.capturas)
  .map((item) => {
    const zone = firstText(item, ['zone', 'place', 'area', 'lugar', 'zona', 'ruta']);
    const detail = firstText(item, ['detail', 'method', 'via', 'metodo', 'descripcion']);
    const when = firstText(item, ['when', 'moment', 'horario', 'diaNoche']);
    const method = firstText(item, ['method', 'via', 'metodo']);
    const level = firstText(item, ['level', 'nivel', 'levels']);
    if (!zone && !detail && !when && !level) return null;
    const rawWeight = item.weight;
    const weight = rawWeight == null || rawWeight === '' ? null : Number(rawWeight);
    return {
      zone,
      detail,
      when,
      method: method || detail,
      level,
      weight: Number.isFinite(weight) ? weight : null,
    };
  })
  .filter(Boolean));

const normalizeTrades = (entry) => asArray(entry.trades || entry.intercambios)
  .map((item) => {
    const npc = firstText(item, ['npc', 'who', 'person', 'nombre', 'personaje']);
    const place = firstText(item, ['place', 'zone', 'area', 'lugar', 'zona', 'ruta']);
    const wants = firstText(item, ['wants', 'request', 'pide', 'solicita', 'recibe']);
    const gives = firstText(item, ['gives', 'delivers', 'entrega', 'recibes', 'obtienes']);
    const when = firstText(item, ['when', 'moment', 'horario', 'condicion']);
    const detail = firstText(item, ['detail', 'nota', 'descripcion', 'text']);
    if (!npc && !place && !wants && !gives && !detail) return null;
    return { npc, place, wants, gives, when, detail };
  })
  .filter(Boolean);

const normalizeNotes = (entry) => asArray(entry.notes || entry.special || entry.guide)
  .map((item) => (typeof item === 'string' ? text(item) : firstText(item, ['text', 'detail', 'note', 'descripcion'])))
  .filter(Boolean);

const normalizeEntry = (entry, source) => ({
  wild: normalizeWild(entry),
  trades: normalizeTrades(entry),
  notes: normalizeNotes(entry),
  source: text(entry?.source) || text(source),
});

export const pokemonAreasSource = text(getDataset('pokemonAreas')?.source);
export const pokemonAreasStats = getDataset('pokemonAreas')?.stats || {};

/**
 * Devuelve las ubicaciones reales de un ID de sprite. Las formas megas y
 * gigamax comparten los datos de su forma base cuando el juego no define una
 * captura propia.
 */
/** Resuelve la clave real del dataset de áreas (la forma base si comparte area). */
export function resolvePokemonAreaKey(id, baseForm) {
  const rawNow = getDataset('pokemonAreas');
  const entries = rawNow?.ids || rawNow?.pokemon || {};
  const candidates = [id, baseForm, baseIdOf(id)]
    .filter((value) => value != null && Number.isFinite(Number(value)))
    .map(Number);

  for (const candidate of candidates) {
    if (entries[String(candidate)]) return String(candidate);
  }
  return null;
}

/** Entrada sin normalizar: la usa el editor para no perder campos al guardar. */
export function getPokemonAreaRaw(id, baseForm) {
  const rawNow = getDataset('pokemonAreas');
  const key = resolvePokemonAreaKey(id, baseForm);
  return key ? { key, entry: (rawNow?.ids || rawNow?.pokemon || {})[key] } : null;
}

export function getPokemonAreas(id, baseForm) {
  const rawNow = getDataset('pokemonAreas');
  const info = getPokemonAreaRaw(id, baseForm);
  if (!info) return null;
  return normalizeEntry(info.entry, rawNow?.source);
}
