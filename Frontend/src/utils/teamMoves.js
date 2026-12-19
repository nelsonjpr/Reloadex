// Movimientos aprendibles para el creador de equipos.
// La fuente de verdad es el learnset del juego; el catálogo solo aporta nombre,
// tipo, potencia y coste de PP. Se guarda el ID interno (estable), no el ID
// público de DT/MT/MO, que puede cambiar con los datos curados del admin.

import { getLearnset, learnsetMethods, moveDescription, moveItemName, moveName, tutorName } from '../data/learnsets';
import { formatLevel, moveEntries } from '../data/moveCatalog';
import { MAX_MOVES } from './teamStorage';

export { MAX_MOVES };

const METHOD_KEYS = ['level', 'tm', 'tutor', 'dt', 'egg', 'compat'];
const METHOD_LABELS = Object.fromEntries(learnsetMethods.map((method) => [method.key, method.short]));

const ENTRY_BY_INTERNAL_ID = new Map();
for (const entry of moveEntries) {
  if (entry.internalMoveId && !ENTRY_BY_INTERNAL_ID.has(entry.internalMoveId)) {
    ENTRY_BY_INTERNAL_ID.set(entry.internalMoveId, entry);
  }
}

export const getMoveEntryByInternalId = (id) => ENTRY_BY_INTERNAL_ID.get(Number(id)) || null;

export const moveLabel = (id) => {
  const entry = getMoveEntryByInternalId(id);
  return entry?.name || moveName(id);
};

export const moveType = (id) => getMoveEntryByInternalId(id)?.type || null;

export const movePpCost = (id) => getMoveEntryByInternalId(id)?.ppCost ?? null;

/**
 * Todos los movimientos que el Pokémon puede aprender, sin recortar por método
 * ni por nivel: nivel, MT/MO, tutor, discos técnicos, huevo y evento.
 * Un mismo movimiento aprendido por varias vías aparece una sola vez, con
 * todas sus vías indicadas.
 */
export function getLearnableMoves(pokemon) {
  const learnset = getLearnset(pokemon);
  if (!learnset) return [];

  const byId = new Map();
  for (const key of METHOD_KEYS) {
    for (const entry of learnset[key] || []) {
      const id = Number(entry?.[0]);
      if (!Number.isInteger(id) || id < 1) continue;
      const extra = Number(entry?.[1]);
      const detail = key === 'compat' ? 'Sin disco listado' : key === 'level'
        ? formatLevel(extra)
        : key === 'tm'
          ? moveItemName(extra)
          : key === 'tutor'
            ? tutorName(extra)
            : '';

      if (!byId.has(id)) {
        const catalog = getMoveEntryByInternalId(id);
        byId.set(id, {
          id,
          name: catalog?.name || moveName(id),
          internalName: catalog?.internalName || moveName(id),
          type: catalog?.type || null,
          power: catalog?.power ?? null,
          accuracy: catalog?.accuracy ?? null,
          ppCost: catalog?.ppCost ?? null,
          description: catalog?.description || moveDescription(id),
          methods: [],
        });
      }

      const move = byId.get(id);
      if (!move.methods.some((item) => item.key === key && item.detail === detail)) {
        move.methods.push({ key, label: METHOD_LABELS[key] || key, detail });
      }
    }
  }

  return [...byId.values()].sort(
    (a, b) => a.name.localeCompare(b.name, 'es') || a.id - b.id,
  );
}

/** Conserva solo IDs aprendibles, únicos y hasta MAX_MOVES. */
export function sanitizeMoves(pokemon, ids) {
  if (!Array.isArray(ids)) return [];
  const allowed = new Set(getLearnableMoves(pokemon).map((move) => move.id));
  const result = [];
  for (const raw of ids) {
    const id = Number(raw);
    if (!Number.isInteger(id) || !allowed.has(id) || result.includes(id)) continue;
    result.push(id);
    if (result.length === MAX_MOVES) break;
  }
  return result;
}
