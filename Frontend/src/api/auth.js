// Sesión del panel de administración. El token se guarda en sessionStorage:
// se mantiene durante la pestaña pero no queda persistido en el dispositivo.

import { apiRequest, authHeaders } from './client';

const TOKEN_KEY = 'reloadex.admin.token';
const REFRESH_KEY = 'reloadex.admin.refresh';
const USER_KEY = 'reloadex.admin.user';
const EDIT_KEY = 'reloadex.admin.edit';

const EDIT_EVENT = 'reloadex:editmode';

// Supabase emite access tokens de 1 h. Se renuevan un minuto antes para que
// una acción del admin nunca salga con un token a punto de caducar.
const EXPIRY_MARGIN_MS = 60_000;

const readStorage = (key) => {
  try {
    return sessionStorage.getItem(key) || '';
  } catch {
    return '';
  }
};

const writeStorage = (key, value) => {
  try {
    if (value) sessionStorage.setItem(key, value);
    else sessionStorage.removeItem(key);
  } catch {
    // Almacenamiento bloqueado: la sesión sigue viva en memoria del módulo.
  }
};

let memorySession = null;

function storeSession(session) {
  memorySession = {
    accessToken: String(session?.access_token || ''),
    refreshToken: String(session?.refresh_token || ''),
    user: session?.user || {},
  };
  writeStorage(TOKEN_KEY, memorySession.accessToken);
  writeStorage(REFRESH_KEY, memorySession.refreshToken);
  writeStorage(USER_KEY, memorySession.user ? JSON.stringify(memorySession.user) : '');
}

function clearSession() {
  memorySession = null;
  writeStorage(TOKEN_KEY, '');
  writeStorage(REFRESH_KEY, '');
  writeStorage(USER_KEY, '');
}

/** Momento de caducidad (ms) del access token, o null si no es un JWT legible. */
function tokenExpiresAt(token) {
  const payload = String(token || '').split('.')[1];
  if (!payload) return null;
  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const claims = JSON.parse(atob(base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=')));
    const exp = Number(claims.exp);
    return Number.isFinite(exp) ? exp * 1000 : null;
  } catch {
    return null;
  }
}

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
  storeSession(session);
  return session;
}

export function getToken() {
  return readStorage(TOKEN_KEY) || memorySession?.accessToken || '';
}

export function getRefreshToken() {
  return readStorage(REFRESH_KEY) || memorySession?.refreshToken || '';
}

export function getStoredUser() {
  try {
    return JSON.parse(readStorage(USER_KEY) || '{}');
  } catch {
    return memorySession?.user || {};
  }
}

export function logout() {
  clearSession();
  try {
    sessionStorage.removeItem(EDIT_KEY);
  } catch {
    // Entornos con almacenamiento bloqueado: se ignora.
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(EDIT_EVENT, { detail: false }));
  }
  // Restauramos la versión pública sin bloquear el cierre de sesión.
  refreshDatasetsAfterEdit().catch(() => {});
}

// Una sola renovación en vuelo: varias peticiones que caducan a la vez
// comparten el mismo refresh token (Supabase lo rota en cada uso).
let refreshInFlight = null;

async function requestRefresh() {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return '';
  const session = await apiRequest('/auth/refresh', {
    method: 'POST',
    body: { refresh_token: refreshToken },
  });
  if (!session?.access_token) {
    throw new Error('La sesión no devolvió un token nuevo');
  }
  storeSession(session);
  return session.access_token;
}

/** Renueva la sesión. Devuelve el token nuevo o '' si no hay refresh token. */
export function refreshSession() {
  if (!refreshInFlight) {
    refreshInFlight = requestRefresh()
      .catch((error) => {
        // Un refresh rechazado ya no sirve: se limpia para volver a entrar.
        if (error?.status === 401) clearSession();
        throw error;
      })
      .finally(() => { refreshInFlight = null; });
  }
  return refreshInFlight;
}

/** Token listo para usar; renueva de forma proactiva si está a punto de caducar. */
async function getFreshToken() {
  const token = getToken();
  if (!token) return '';
  const expiresAt = tokenExpiresAt(token);
  if (expiresAt == null || expiresAt - Date.now() > EXPIRY_MARGIN_MS) return token;
  const refreshed = await refreshSession().catch(() => '');
  return refreshed || token;
}

export async function getAdminSession() {
  if (!getToken()) return null;
  try {
    return await adminFetch('/admin/me');
  } catch (error) {
    // Sin token válido el panel debe mostrar el formulario de acceso, no un
    // error técnico. Cualquier otro fallo (red, permisos) sí se propaga.
    if (error?.status === 401 || error?.status === 403) return null;
    throw error;
  }
}

export async function adminFetch(path, options = {}) {
  const token = await getFreshToken();
  const run = (accessToken) => apiRequest(path, {
    ...options,
    headers: { ...authHeaders(accessToken), ...(options.headers || {}) },
  });

  try {
    return await run(token);
  } catch (error) {
    if (error?.status !== 401 || !getRefreshToken()) throw error;
    // El token caducó entre la comprobación y la petición: se renueva y se
    // reintenta una sola vez. Un 401 del endpoint de refresh no se reintenta.
    const refreshed = await refreshSession().catch(() => '');
    if (!refreshed) throw error;
    return run(refreshed);
  }
}

/** Guarda un campo como pendiente: no se publica hasta que el admin lo suba. */
export async function saveAdminEdit({ id, patch, datasets = [] }) {
  await adminFetch(`/admin/pokemon/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: patch,
  });
  await refreshDatasetsAfterEdit(datasets, { draft: true });
  return patch;
}

/** Entra al modo edición cargando los datasets con los cambios pendientes. */
export async function enterAdminMode() {
  setEditMode(true);
  await refreshDatasetsAfterEdit(undefined, { draft: true });
}

/** Sale del modo edición y restaura los datasets publicados. */
export async function exitAdminMode() {
  setEditMode(false);
  await refreshDatasetsAfterEdit();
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
export async function refreshDatasetsAfterEdit(names, options = {}) {
  const { refreshDatasets, DATASET_NAMES } = await import('./store');
  const headers = options.draft ? authHeaders(await getFreshToken()) : {};
  await refreshDatasets(names || DATASET_NAMES, { ...options, headers });
  await syncDataModules();
}
