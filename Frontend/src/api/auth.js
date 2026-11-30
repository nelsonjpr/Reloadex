// Sesión del panel de administración. El token se guarda en sessionStorage:
// se mantiene durante la pestaña pero no queda persistido en el dispositivo.

import { apiRequest, authHeaders } from './client';

const TOKEN_KEY = 'reloadex.admin.token';
const USER_KEY = 'reloadex.admin.user';
const EDIT_KEY = 'reloadex.admin.edit';

const EDIT_EVENT = 'reloadex:editmode';

/** El modo edición añade lápices a la UI normal; es solo durante la pestaña. */
export function isEditMode() {
  try {
    return sessionStorage.getItem(EDIT_KEY) === '1';
  } catch {
    return false;
  }
}

export function setEditMode(enabled) {
  try {
    if (enabled) sessionStorage.setItem(EDIT_KEY, '1');
    else sessionStorage.removeItem(EDIT_KEY);
  } catch {
    // Almacenamiento bloqueado: el estado sigue vivo en memoria del módulo.
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(EDIT_EVENT, { detail: Boolean(enabled) }));
  }
}

export function onEditModeChange(listener) {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(EDIT_EVENT, listener);
  return () => window.removeEventListener(EDIT_EVENT, listener);
}

export async function login(email, password) {
  const session = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  sessionStorage.setItem(TOKEN_KEY, session.access_token);
  sessionStorage.setItem(USER_KEY, JSON.stringify(session.user || {}));
  return session;
}

export function getToken() {
  try {
    return sessionStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function getStoredUser() {
  try {
    return JSON.parse(sessionStorage.getItem(USER_KEY) || '{}');
  } catch {
    return {};
  }
}

export function logout() {
  try {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
    sessionStorage.removeItem(EDIT_KEY);
  } catch {
    // Entornos con almacenamiento bloqueado: se ignora.
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(EDIT_EVENT, { detail: false }));
  }
}

export async function getAdminSession() {
  if (!getToken()) return null;
  return apiRequest('/admin/me', { headers: authHeaders(getToken()) });
}

export function adminFetch(path, options = {}) {
  return apiRequest(path, {
    ...options,
    headers: { ...authHeaders(getToken()), ...(options.headers || {}) },
  });
}

/** Guarda un campo desde el lápiz de la ficha y sincroniza la UI completa. */
export async function saveAdminEdit({ id, patch, datasets = [] }) {
  await adminFetch(`/admin/pokemon/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: patch,
  });
  await refreshDatasetsAfterEdit(datasets);
  // Informa al vigilante de versión de que este cambio ya está aplicado en esta
  // pestaña, para que no recargue los datasets una segunda vez.
  const { fetchContentVersion } = await import('./client');
  fetchContentVersion()
    .then((version) => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('reloadex:content-updated', { detail: { version } }),
        );
      }
    })
    .catch(() => {});
  return patch;
}

/** Los módulos de datos exponen arrays vivos: los reconstruimos sin recargar. */
export async function syncDataModules() {
  const [{ syncPokemonData }, { syncPokemonIndex }, { syncTeamData }, loader] =
    await Promise.all([
      import('../data/pokemon'),
      import('../data/pokemonIndex'),
      import('../data/teamData'),
      import('../utils/pokemonLoader'),
    ]);
  syncPokemonData();
  syncPokemonIndex();
  syncTeamData();
  loader.resetPokemonIndexCache();
}

/** Tras un PATCH, refresca datasets y mantiene vivos los módulos de datos. */
export async function refreshDatasetsAfterEdit(names) {
  const { refreshDatasets } = await import('./store');
  await refreshDatasets(names);
  await syncDataModules();
}
