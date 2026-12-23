// Store en memoria de los datasets servidos por la API.
// Se hidrata por completo antes de montar React (ver main.jsx) para que los
// módulos de src/data/ sigan exportando arrays/objetos síncronos exactamente
// igual que con los imports estáticos: la UI no cambia ni una línea.

import { fetchDataset } from './client';
import {
  readBundledDataset,
  readCachedDataset,
  writeCachedDataset,
} from './datasetCache';
import {
  completeCanonicalMoveData as reconcileCanonicalMoveData,
  completeMissingPokemonTypes,
} from './datasetCompletion';

/** Lista cerrada de datasets que la app necesita para arrancar. */
export const DATASET_NAMES = Object.freeze([
  'reloadex',
  'pokemonIndex',
  'teamData',
  'abilities',
  'legendaries',
  'moveCatalog',
  'movePp',
  'learnsets',
  'objectLocations',
  'itemGifts',
  'pokemonAreas',
  'quests',
  'puzzles',
  'guide',
  'faces',
  'formGroups',
  'equippableItems',
  'conquestRules',
]);

const datasets = new Map();

// Versión global de los datasets. Los componentes que leen `getDataset()` en
// memoria pueden suscribirse para recalcular cuando termina la hidratación
// inicial o cuando el fondo refresca los datos publicados.
let datasetsVersion = 0;
const datasetListeners = new Set();

function bumpDatasetsVersion() {
  datasetsVersion += 1;
  datasetListeners.forEach((listener) => listener());
}

export function getDatasetsVersion() {
  return datasetsVersion;
}

export function subscribeDatasets(listener) {
  datasetListeners.add(listener);
  return () => datasetListeners.delete(listener);
}

const GAME_LIFE_FIELDS = ['eggGroups', 'eggSteps', 'growthRate', 'captureRate'];

// Una copia remota/caché anterior puede no tener stats del juego o tipos.
// El snapshot incluido en la app completa solo esos campos si faltan.
async function completePokemonData(name, document, bundledDocuments) {
  if (!['reloadex', 'pokemonIndex'].includes(name) || !Array.isArray(document)) return document;
  try {
    const bundled = bundledDocuments?.get(name) || await readBundledDataset(name);
    const byId = new Map(bundled.map((row) => [String(row.id), row]));
    const withTypes = completeMissingPokemonTypes(document, bundled);
    if (name === 'pokemonIndex') return withTypes;
    return withTypes.map((row) => {
      const source = byId.get(String(row.id));
      if (!source) return row;
      const completed = { ...row };
      for (const field of GAME_LIFE_FIELDS) {
        if (source[field] !== undefined) completed[field] = source[field];
      }
      return completed;
    });
  } catch {
    return document;
  }
}

// Las caras son una tabla fija del juego. Una base remota/caché antigua puede
// traer índices desplazados (p. ej. 10·214 = Nova en vez de Rocío) o carecer de
// las entradas nuevas. El snapshot del paquete es la referencia canónica: se
// usa para las claves conocidas y se conservan únicamente filas extra propias.
async function completeFaces(document, bundledDocuments) {
  if (!Array.isArray(document)) return document;
  const faceKey = (face) => `${face.tipo}:${face.n}:${face.sub}`;
  try {
    const bundled = bundledDocuments?.get('faces') || await readBundledDataset('faces');
    if (!Array.isArray(bundled)) return document;
    const canonicalKeys = new Set(bundled.map(faceKey));
    const customRows = document.filter((face) => !canonicalKeys.has(faceKey(face)));
    return customRows.length ? [...bundled, ...customRows] : bundled;
  } catch {
    return document;
  }
}

// Los métodos de cambio de forma confirmados en los scripts del juego son
// catálogo estático. El snapshot del paquete prevalece frente a copias remotas
// anteriores; así se corrigen formas sin mutar Supabase y se preservan grupos
// adicionales que pudieran existir en el servidor.
async function completeFormGroups(document, bundledDocuments) {
  if (!document || typeof document !== 'object' || Array.isArray(document)) return document;
  try {
    const bundled = bundledDocuments?.get('formGroups') || await readBundledDataset('formGroups');
    if (!bundled || typeof bundled !== 'object' || Array.isArray(bundled)) return document;
    return { ...document, ...bundled };
  } catch {
    return document;
  }
}

// Las ubicaciones de MO4 Fuerza y MO7 Buceo se añadieron a la guía local,
// pero una respuesta antigua de la API puede seguir trayendo esos objetos sin
// ubicaciones. Conservamos cualquier dato remoto y completamos esas dos fichas
// con la información verificada que viaja en el paquete.
async function completeHmLocations(document, bundledDocuments) {
  if (!document || !Array.isArray(document.items)) return document;
  try {
    const bundled = bundledDocuments?.get('objectLocations') || await readBundledDataset('objectLocations');
    if (!Array.isArray(bundled?.items)) return document;
    const canonicalIds = new Set([197, 200]);
    const canonicalRows = new Map(
      bundled.items.filter((item) => canonicalIds.has(Number(item.id))).map((item) => [Number(item.id), item]),
    );
    const seen = new Set();
    const items = document.items.map((item) => {
      const id = Number(item?.id);
      if (!canonicalIds.has(id)) return item;
      seen.add(id);
      const canonical = canonicalRows.get(id);
      if (!canonical?.locations?.length) return item;
      const locations = [...(Array.isArray(item.locations) ? item.locations : [])];
      const keys = new Set(locations.map((loc) => `${loc.zone}|${loc.detail}|${loc.method}`));
      for (const location of canonical.locations) {
        const key = `${location.zone}|${location.detail}|${location.method}`;
        if (!keys.has(key)) locations.push(location);
      }
      return { ...item, name: item.name || canonical.name, category: item.category || canonical.category, locations };
    });
    for (const [id, canonical] of canonicalRows) {
      if (!seen.has(id)) items.push(canonical);
    }
    return { ...document, items };
  } catch {
    return document;
  }
}

// Algunos dispositivos o instalaciones de desarrollo conservan en IndexedDB
// una respuesta antigua de itemGifts (por ejemplo, "Un personaje del juego · Casa").
// Para estas ubicaciones verificadas prevalece el registro preciso del snapshot
// local; así se corrige también una caché vieja aunque la API no esté disponible.
async function completeItemGiftLocations(document, bundledDocuments) {
  if (!document || !Array.isArray(document.gifts)) return document;
  const canonicalIds = new Set([207, 208, 230, 244, 245, 248, 249, 250, 259, 261, 262, 268, 271, 274]);
  try {
    const bundled = bundledDocuments?.get('itemGifts') || await readBundledDataset('itemGifts');
    if (!Array.isArray(bundled?.gifts)) return document;
    const canonical = bundled.gifts.filter((gift) => canonicalIds.has(Number(gift.itemId)));
    const keyOf = (gift) => `${Number(gift.itemId)}|${String(gift.where || '').trim().toLocaleLowerCase('es')}`;
    const canonicalKeys = new Set(canonical.map(keyOf));
    const gifts = document.gifts.filter((gift) => {
      const id = Number(gift?.itemId);
      if (!canonicalIds.has(id)) return true;
      const generic = /^(un personaje del juego|un personaje)$/i.test(String(gift?.who || '').trim());
      return !generic && !canonicalKeys.has(keyOf(gift));
    });
    const indexes = new Map(gifts.map((gift, index) => [keyOf(gift), index]));
    for (const gift of canonical) {
      const key = keyOf(gift);
      const index = indexes.get(key);
      if (index === undefined) {
        indexes.set(key, gifts.length);
        gifts.push(gift);
      } else {
        gifts[index] = { ...gifts[index], ...gift };
      }
    }
    return { ...document, gifts };
  } catch {
    return document;
  }
}

async function completeDataset(name, document, bundledDocuments) {
  const completedPokemon = await completePokemonData(name, document, bundledDocuments);
  // Los learnsets se extraen de los GML del juego y no se editan desde el
  // administrador. Una respuesta remota o una IndexedDB antigua podía ocultar
  // compatibilidades presentes en el snapshot actual (por ejemplo, Charizard
  // aprende Día soleado por MT10). En este dataset el paquete versionado es la
  // fuente canónica; así el contenido no depende de una copia vieja en Supabase.
  if (name === 'learnsets') {
    try {
      return bundledDocuments?.get(name) || await readBundledDataset(name);
    } catch {
      return completedPokemon;
    }
  }
  if (name === 'moveCatalog') {
    try {
      const bundled = bundledDocuments?.get(name) || await readBundledDataset(name);
      return reconcileCanonicalMoveData(name, completedPokemon, bundled);
    } catch {
      return completedPokemon;
    }
  }
  if (name === 'faces') return completeFaces(completedPokemon, bundledDocuments);
  if (name === 'formGroups') return completeFormGroups(completedPokemon, bundledDocuments);
  if (name === 'objectLocations') return completeHmLocations(completedPokemon, bundledDocuments);
  if (name === 'itemGifts') return completeItemGiftLocations(completedPokemon, bundledDocuments);
  return completedPokemon;
}

/** Lectura síncrona. Lanza si el dataset aún no se ha cargado. */
export function getDataset(name) {
  if (!datasets.has(name)) {
    throw new Error(
      `Dataset '${name}' no cargado. La app debe arrancar con loadDatasets().`
    );
  }
  return datasets.get(name);
}

/** Solo uso interno / recarga selectiva tras una edición del admin. */
export function hydrateDataset(name, document) {
  datasets.set(name, document);
  bumpDatasetsVersion();
}

export function isDatasetLoaded(name) {
  return datasets.has(name);
}

/**
 * Un dataset se sirve fresco desde la API; si no hay red, se usa la última
 * copia guardada en el dispositivo y, como último recurso, el snapshot que
 * viaja dentro de la APK/PWA. Así la Pokédex abre también sin internet.
 */
async function loadDataset(name, options = {}) {
  try {
    const document = await completeDataset(name, await fetchDataset(name, options));
    // Los borradores del admin no deben ensuciar la caché offline de los usuarios.
    // La escritura es best-effort: si IndexedDB se queda colgada, el arranque
    // no debe esperar a que termine para mostrar la interfaz.
    if (!options.draft) {
      void writeCachedDataset(name, document).catch(() => { /* caché opcional */ });
    }
    return document;
  } catch (apiError) {
    if (options.draft) throw apiError;
    const cached = await readCachedDataset(name).catch(() => null);
    if (cached !== null) return completeDataset(name, cached);
    const bundled = await readBundledDataset(name).catch(() => null);
    if (bundled !== null) return completeDataset(name, bundled);
    throw apiError;
  }
}

/**
 * Carga todos los datasets en paralelo y los deja listos para getDataset().
 * `onProgress(loaded, total, name)` permite mostrar avance en el splash.
 */
export async function loadDatasets(onProgress, options = {}) {
  const total = DATASET_NAMES.length;
  let loaded = 0;
  const entries = await Promise.all(
    DATASET_NAMES.map(async (name) => {
      const document = await loadDataset(name, options);
      loaded += 1;
      onProgress?.(loaded, total, name);
      return [name, document];
    })
  );
  for (const [name, document] of entries) datasets.set(name, document);
  bumpDatasetsVersion();
  return datasets;
}

/**
 * Fallback de arranque: carga solo los snapshots incluidos en la APK/PWA.
 * No toca la API ni IndexedDB, así que nunca se queda esperando red o caché.
 */
export async function loadBundledDatasets(onProgress) {
  const total = DATASET_NAMES.length;
  let loaded = 0;
  const bundledDocuments = new Map();
  let nextIndex = 0;
  const worker = async () => {
    while (true) {
      const index = nextIndex++;
      if (index >= total) return;
      const name = DATASET_NAMES[index];
      try {
        bundledDocuments.set(name, await readBundledDataset(name));
      } catch (error) {
        throw new Error(`No se pudo leer el dataset local "${name}": ${error?.message || 'error de lectura'}`);
      }
      loaded += 1;
      onProgress?.(loaded, total, name);
    }
  };

  // Limita memoria simultánea en teléfonos modestos y evita volver a descargar
  // snapshots que ya se leyeron para completar campos canónicos.
  await Promise.all(Array.from({ length: Math.min(4, total) }, worker));
  const entries = await Promise.all(DATASET_NAMES.map(async (name) => [
    name,
    await completeDataset(name, bundledDocuments.get(name), bundledDocuments),
  ]));
  for (const [name, document] of entries) datasets.set(name, document);
  bumpDatasetsVersion();
  return datasets;
}

/** Tras guardar un cambio del admin: refresca los datasets afectados. */
export async function refreshDatasets(names, options = {}) {
  await Promise.all(
    names.map(async (name) => {
      if (datasets.has(name)) hydrateDataset(name, await loadDataset(name, options));
    })
  );
}
