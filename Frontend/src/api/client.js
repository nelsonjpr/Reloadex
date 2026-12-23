// Cliente HTTP único del frontend. La URL se configura con VITE_API_URL.
// La service role key de Supabase NUNCA llega aquí: el backend la guarda.

// La web usa el mismo origen y el rewrite de Vercel. En la APK, una ruta `/`
// apunta al servidor local de Capacitor (https://localhost), así que las
// peticiones deben ir al dominio público de la API.
const isNativeApp = typeof window !== 'undefined' && Boolean(
  window.Capacitor?.isNativePlatform?.() || window.Capacitor?.platform === 'android'
);
const API_URL = (
  isNativeApp
    ? (import.meta.env.VITE_NATIVE_API_URL ?? 'https://reloadex-2whk.vercel.app')
    : (import.meta.env.VITE_API_URL ?? 'http://localhost:8000')
).replace(/\/+$/, '');
const VERSION = '/api/v1';

export const apiBaseUrl = API_URL;

async function readJson(response, path) {
  const contentType = response.headers.get('content-type') || '';
  if (!/\bjson\b/i.test(contentType)) {
    throw new Error(
      `La ruta ${path} devolvió ${contentType || 'contenido no JSON'} en vez de JSON. ` +
      'Comprueba que VITE_API_URL apunte al backend FastAPI y que el proxy /api esté activo.'
    );
  }
  return response.json();
}

/**
 * Petición genérica a la API. Devuelve el JSON parseado o lanza un Error con
 * el detalle del backend (formato { detail: '...' } de FastAPI).
 */
export async function apiRequest(path, options = {}) {
  const { body, headers = {}, ...rest } = options;
  const response = await fetch(`${API_URL}${VERSION}${path}`, {
    ...rest,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  if (!response.ok) {
    let detail = `Error ${response.status} en ${path}`;
    try {
      const error = await readJson(response, path);
      if (error?.detail) detail = typeof error.detail === 'string' ? error.detail : JSON.stringify(error.detail);
    } catch {
      // Cuerpo no JSON: se conserva el mensaje genérico.
    }
    const failure = new Error(detail);
    failure.status = response.status;
    throw failure;
  }

  if (response.status === 204) return null;
  return readJson(response, path);
}

/** Descarga un dataset completo (la fuente de verdad pasa a ser la API). */
export function fetchDataset(name, options = {}) {
  const { draft = false, headers = {}, cacheVersion } = options;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeout = controller ? setTimeout(() => controller.abort(), 8000) : null;
  const versionQuery = !draft && cacheVersion
    ? `?v=${encodeURIComponent(cacheVersion)}`
    : '';
  return apiRequest(
    `${draft ? '/admin' : ''}/datasets/${encodeURIComponent(name)}${versionQuery}`,
    { ...(controller ? { signal: controller.signal } : {}), headers },
  ).finally(() => {
    if (timeout) clearTimeout(timeout);
  });
}

/** Última versión publicada, con descripción, para avisar en las apps. */
export function fetchLatestRelease() {
  return apiRequest('/meta/release');
}

/** Healthcheck público, útil para diagnosticar la conexión desde ajustes. */
export function fetchHealth() {
  return fetch(`${API_URL}/api/health`).then((response) => {
    if (!response.ok) throw new Error(`API no disponible (${response.status})`);
    return response.json();
  });
}

/** Versión del contenido publicada por el backend tras cada edición del admin. */
export async function fetchContentVersion() {
  const response = await fetch(`${API_URL}/api/v1/meta/version`);
  if (!response.ok) throw new Error(`No se pudo consultar la versión (${response.status})`);
  const payload = await response.json();
  return payload.version || '1.0.0';
}

/** Cabecera Bearer para los endpoints de administración. */
export function authHeaders(accessToken) {
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}
