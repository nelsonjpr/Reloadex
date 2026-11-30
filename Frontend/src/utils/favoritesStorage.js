// Favoritos por dispositivo. En la APK se guardan con Capacitor Preferences;
// en navegador/PWA se usa localStorage. La app los hidrata antes de montar
// React, así que las vistas pueden seguir leyéndolos de forma síncrona.

import { getItem, setItem } from './deviceStorage';

export const FAVORITES_KEY = 'reloadex:favorites';
export const FAVORITES_EVENT = 'reloadex:favorites-changed';

let favoriteIds = new Set();

const normalize = (values) => new Set(
  Array.isArray(values)
    ? values.map(Number).filter((id) => Number.isFinite(id) && id > 0)
    : [],
);

/** Copia de lectura: los componentes nunca mutan el Set interno. */
export const loadFavorites = () => new Set(favoriteIds);

export function saveFavorites(values) {
  favoriteIds = normalize(values);
  const ids = [...favoriteIds];
  void setItem(FAVORITES_KEY, JSON.stringify(ids));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(FAVORITES_EVENT, { detail: { ids } }));
  }
  return new Set(favoriteIds);
}

export function toggleFavoriteId(id) {
  const next = loadFavorites();
  const numeric = Number(id);
  if (!Number.isFinite(numeric) || numeric <= 0) return next;
  if (next.has(numeric)) next.delete(numeric);
  else next.add(numeric);
  return saveFavorites([...next]);
}

/** Se llama en el boot, antes de importar App.jsx. */
export async function hydrateFavorites() {
  const raw = await getItem(FAVORITES_KEY);
  if (raw) {
    try {
      favoriteIds = normalize(JSON.parse(raw));
    } catch {
      favoriteIds = new Set();
    }
  }
  return new Set(favoriteIds);
}
