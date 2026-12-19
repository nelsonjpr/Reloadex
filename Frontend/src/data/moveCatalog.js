// Puente entre el catálogo de movimientos de la UI y los datos reales del juego.
// Las IDs de DT son el ID interno del movimiento; las de MO/MT son IDs de objeto
// y se resuelven a través de las tablas Ataque_MT / Ataque_Nivel del GML.
import { getDataset } from '../api/store';
import { moves } from './moves';

const raw = getDataset('learnsets');
const gameCatalog = getDataset('moveCatalog');
const movePp = getDataset('movePp');
import { getLearnset, learnsetMethods, moveItemName, tutorName } from './learnsets';
import { objectLocations } from './objectLocations';
import { giftsByItemId } from './itemGifts';
import { getPokemonById, pokemonData } from './pokemonIndex';
import { typeTranslations } from './typeMeta';

export { learnsetMethods as moveMethods };
export { typeTranslations as TYPE_ES };

const clave = (value) => String(value || '')
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, '')
  .trim();

const itemIdByLabel = new Map();
for (const [id, name] of Object.entries(raw.items || {})) {
  const match = String(name || '').match(/^(MO|MT)(\d+)\b/);
  if (match) itemIdByLabel.set(`${match[1]}${match[2]}`, Number(id));
}

const moveIdByItemId = new Map();
const moveIdByClave = new Map();
raw.moves.forEach((name, index) => {
  const key = clave(name);
  if (key && !moveIdByClave.has(key)) moveIdByClave.set(key, index + 1);
});

for (const learnset of Object.values(raw.byPokemon || {})) {
  for (const entry of learnset.tm || []) {
    const moveId = Number(entry[0]);
    const itemId = Number(entry[1]);
    if (Number.isFinite(moveId) && Number.isFinite(itemId) && !moveIdByItemId.has(itemId)) {
      moveIdByItemId.set(itemId, moveId);
    }
  }
}

const tutorByClave = new Map();
for (const tutor of raw.tutors || []) {
  const key = clave(tutor.name);
  if (key && !tutorByClave.has(key)) tutorByClave.set(key, tutor);
}

const objectById = new Map(objectLocations.map((item) => [Number(item.id), item]));

const buildEntry = (move, forcedInternalId = null) => {
  const id = String(move.id || '');
  let internalMoveId = forcedInternalId != null ? Number(forcedInternalId) : null;
  let itemId = move.itemId ?? null;
  let tutorIndex = move.tutorIndex ?? null;
  let kind = move.kind ?? null;

  if (!internalMoveId && /^DT\d+$/.test(id)) {
    internalMoveId = Number(id.slice(2));
    kind = 'dt';
  } else if (!internalMoveId && /^(MO|MT)\d+$/.test(id)) {
    itemId = itemIdByLabel.get(id) ?? itemId;
    internalMoveId = itemId != null ? moveIdByItemId.get(itemId) ?? null : null;
    kind = id.startsWith('MO') ? 'mo' : 'mt';
  } else if (!internalMoveId && /^TM\d+$/.test(id)) {
    const tutor = tutorByClave.get(clave(move.name));
    internalMoveId = tutor?.moveId ?? null;
    tutorIndex = tutor?.index ?? tutorIndex;
    kind = 'tutor';
  }

  if (!internalMoveId) internalMoveId = moveIdByClave.get(clave(move.name)) ?? null;
  if (internalMoveId < 1 || internalMoveId > raw.moves.length) internalMoveId = null;

  return {
    ...move,
    kind,
    itemId,
    tutorIndex,
    internalMoveId,
    internalName: internalMoveId ? raw.moves[internalMoveId - 1] : '',
    gameDescription: internalMoveId ? raw.moveDesc[internalMoveId - 1] || '' : '',
    // Coste real de Reloaded (PP que gasta el movimiento), no los PP clásicos.
    ppCost: move.ppCost ?? (internalMoveId ? movePp.costs[String(internalMoveId)] ?? null : null),
  };
};

export const moveCategories = ['MO', 'MT', 'DT', 'TM_TUTOR', 'OTROS'];
export const moveCategoryNames = {
  MO: 'Máquinas Ocultas',
  MT: 'Máquinas Técnicas',
  DT: 'Discos Técnicos',
  TM_TUTOR: 'Tutores',
  OTROS: 'Otros movimientos',
};

// El catálogo generado cubre los 866 movimientos reales del juego. Los datos
// curados solo aportan precisión/categoría cuando existen; nunca se inventan.
const curatedByInternal = new Map();
for (const [category, list] of Object.entries(moves)) {
  for (const move of list || []) {
    const entry = buildEntry({ ...move, categoryKey: category });
    if (entry.internalMoveId) curatedByInternal.set(entry.internalMoveId, entry);
  }
}

const MOVE_INDEX = new Map();
export const moveEntries = [];
for (const gameMove of gameCatalog.moves || []) {
  const curated = curatedByInternal.get(gameMove.internalId);
  const entry = buildEntry({
    ...gameMove,
    id: curated?.id || gameMove.id,
    accuracy: curated?.accuracy ?? gameMove.accuracy,
    category: curated?.category || gameMove.category,
    description: curated?.description || gameMove.description,
  }, gameMove.internalId);
  MOVE_INDEX.set(entry.id, entry);
  moveEntries.push(entry);
}

export const movesByCategory = Object.fromEntries(
  moveCategories.map((category) => [category, moveEntries.filter((entry) => entry.categoryKey === category)]),
);

export const getMoveEntry = (moveOrId) => {
  const id = typeof moveOrId === 'string' ? moveOrId : moveOrId?.id;
  return id ? MOVE_INDEX.get(id) || null : null;
};

const emptyLearners = () => ({ level: [], tm: [], tutor: [], dt: [], egg: [], compat: [] });
const LEARNERS = new Map();

for (const [pokemonIdRaw, learnset] of Object.entries(raw.byPokemon || {})) {
  const pokemonId = Number(pokemonIdRaw);
  if (!Number.isFinite(pokemonId)) continue;
  for (const method of ['level', 'tm', 'tutor', 'dt', 'egg']) {
    for (const entry of learnset[method] || []) {
      const moveId = Number(entry[0]);
      if (!Number.isFinite(moveId)) continue;
      if (!LEARNERS.has(moveId)) LEARNERS.set(moveId, emptyLearners());
      const bucket = LEARNERS.get(moveId)[method];
      const hasExtra = method === 'level' || method === 'tm' || method === 'tutor';
      const extra = hasExtra ? Number(entry[1]) : null;
      if (bucket.some((item) => item.pokemonId === pokemonId && item.extra === extra)) continue;

      const pokemon = getPokemonById(pokemonId);
      bucket.push({
        pokemonId,
        name: pokemon?.name || `Pokémon ${pokemonId}`,
        sprite: `/sprites/normal/${pokemonId}.gif`,
        extra: Number.isFinite(extra) ? extra : null,
        detail: method === 'tm' && extra
          ? moveItemName(extra)
          : method === 'tutor' && extra
            ? tutorName(extra)
            : '',
      });
    }
  }
}

// La compatibilidad interna se calcula también para la consulta inversa.
// Se mantiene separada de los DT que existen en la lista de objetos del juego.
for (const pokemon of pokemonData) {
  const compat = getLearnset(pokemon)?.compat || [];
  for (const [moveId] of compat) {
    if (!LEARNERS.has(moveId)) LEARNERS.set(moveId, emptyLearners());
    LEARNERS.get(moveId).compat.push({
      pokemonId: pokemon.id,
      name: pokemon.name,
      sprite: `/sprites/normal/${pokemon.id}.gif`,
      extra: null,
      detail: '',
    });
  }
}

for (const groups of LEARNERS.values()) {
  groups.level.sort((a, b) => (a.extra ?? 0) - (b.extra ?? 0) || a.name.localeCompare(b.name, 'es'));
  groups.tm.sort((a, b) => a.detail.localeCompare(b.detail, 'es') || a.name.localeCompare(b.name, 'es'));
  groups.tutor.sort((a, b) => a.detail.localeCompare(b.detail, 'es') || a.name.localeCompare(b.name, 'es'));
  groups.dt.sort((a, b) => a.name.localeCompare(b.name, 'es'));
  groups.egg.sort((a, b) => a.name.localeCompare(b.name, 'es'));
  groups.compat.sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

export const getMoveLearners = (internalMoveId) =>
  LEARNERS.get(Number(internalMoveId)) || emptyLearners();

export const getMoveSources = (entry) => {
  const sources = [];
  if (entry?.itemId) {
    const item = objectById.get(Number(entry.itemId));
    sources.push({
      kind: 'objeto',
      title: moveItemName(entry.itemId),
      locations: item?.locations || [],
      gifts: giftsByItemId.get(Number(entry.itemId)) || [],
    });
  }
  if (entry?.tutorIndex) {
    sources.push({ kind: 'tutor', title: tutorName(entry.tutorIndex) });
  }
  return sources;
};

export const formatLevel = (level) => {
  if (level === 200) return 'Evo.';
  if (level === 201) return 'Huevo';
  if (level === 202) return 'Evento';
  return `Nv. ${level}`;
};
