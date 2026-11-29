// Los datasets ya se cargan desde la API en el arranque (ver src/api/store.js).
// Este módulo conserva la interfaz asíncrona que usan las vistas.

import { getDataset } from '../api/store';

/**
 * Devuelve un dataset hidratado. Mantiene la firma async por compatibilidad.
 * @param {string} name - Nombre del dataset sin extensión
 * @returns {Promise<any>}
 */
export async function loadData(name) {
  return getDataset(name);
}

/** Los datos ya están precargados: no hay trabajo pendiente. */
export function preloadData() {}

/** Mantiene la API pública por si algún test la utiliza. */
export function clearCache() {}
