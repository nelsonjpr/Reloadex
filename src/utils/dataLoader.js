// Caché en memoria para datos cargados
const cache = new Map();

// Los JSON viven en src/data y Vite los empaqueta; no se sirven desde /data/.
const DATA_MODULES = {
  pokemonIndex: () => import('../data/pokemonIndex.json'),
  guide: () => import('../data/guide.json'),
};

/**
 * Carga datos JSON bajo demanda con caché
 * @param {string} name - Nombre del archivo sin extensión
 * @returns {Promise<any>}
 */
export async function loadData(name) {
  if (cache.has(name)) {
    return cache.get(name);
  }

  const loader = DATA_MODULES[name];
  if (!loader) throw new Error(`Dato desconocido: ${name}`);

  try {
    const module = await loader();
    const data = module.default;
    cache.set(name, data);
    return data;
  } catch (error) {
    console.error(`Error loading ${name}:`, error);
    throw error;
  }
}

/**
 * Precarga datos en segundo plano
 * @param {string[]} names - Nombres de archivos a precargar
 */
export function preloadData(names) {
  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(() => {
      names.forEach(name => loadData(name).catch(() => {}));
    }, { timeout: 3000 });
  } else {
    setTimeout(() => {
      names.forEach(name => loadData(name).catch(() => {}));
    }, 2000);
  }
}

/**
 * Limpia la caché (útil para testing)
 */
export function clearCache() {
  cache.clear();
}
