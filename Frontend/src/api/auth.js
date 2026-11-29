// Sesión del panel de administración. El token se guarda en sessionStorage:
// se mantiene durante la pestaña pero no queda persistido en el dispositivo.

import { apiRequest, authHeaders } from './client';

const TOKEN_KEY = 'reloadex.admin.token';
const USER_KEY = 'reloadex.admin.user';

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
  } catch {
    // Entornos con almacenamiento bloqueado: se ignora.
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
