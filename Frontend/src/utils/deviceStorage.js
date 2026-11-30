// Almacenamiento local por dispositivo.
// En la APK usa Capacitor Preferences (SharedPreferences nativo: sobrevive a
// actualizaciones de la WebView y no depende de la red). En navegador/PWA usa
// localStorage como fallback para que el desarrollo siga funcionando igual.

import { Capacitor } from '@capacitor/core';

let preferencesPromise = null;

async function getPreferences() {
  if (!Capacitor.isNativePlatform()) return null;
  if (!preferencesPromise) {
    preferencesPromise = import('@capacitor/preferences')
      .then((module) => module.Preferences)
      .catch(() => null);
  }
  return preferencesPromise;
}

export async function getItem(key) {
  const prefs = await getPreferences();
  if (prefs) {
    try {
      const { value } = await prefs.get({ key });
      if (value !== null && value !== undefined) return value;
    } catch {
      // Si Preferences falla, se intenta el fallback de la WebView.
    }
  }
  try {
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

export async function setItem(key, value) {
  const prefs = await getPreferences();
  if (prefs) {
    try {
      await prefs.set({ key, value: String(value) });
      return true;
    } catch {
      // Fallback a localStorage dentro de la WebView.
    }
  }
  try {
    globalThis.localStorage?.setItem(key, String(value));
    return true;
  } catch {
    return false;
  }
}

export async function removeItem(key) {
  const prefs = await getPreferences();
  if (prefs) {
    try {
      await prefs.remove({ key });
    } catch {
      // Se continúa con el fallback.
    }
  }
  try {
    globalThis.localStorage?.removeItem(key);
  } catch {
    // Nada que hacer.
  }
}
