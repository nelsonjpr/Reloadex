// Almacenamiento local por dispositivo.
// En la APK usa Capacitor Preferences (SharedPreferences nativo: sobrevive a
// actualizaciones de la WebView y no depende de la red). En navegador/PWA usa
// localStorage como fallback para que el desarrollo siga funcionando igual.

import { Capacitor } from '@capacitor/core';

const NATIVE_TIMEOUT_MS = 1200;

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

/**
 * El bridge nativo puede no responder si se le llama muy pronto tras una
 * actualización. Nunca debe bloquear el arranque: pasamos al fallback local.
 */
async function safeNative(work, fallback = null) {
  let timer = null;
  try {
    return await Promise.race([
      Promise.resolve().then(work),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('Native storage timeout')), NATIVE_TIMEOUT_MS);
      }),
    ]);
  } catch {
    return fallback;
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}

export async function getItem(key) {
  const prefs = await safeNative(() => getPreferences(), null);
  if (prefs) {
    const value = await safeNative(async () => {
      const result = await prefs.get({ key });
      return result?.value ?? null;
    }, null);
    if (value !== null && value !== undefined) return value;
  }
  try {
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

export async function setItem(key, value) {
  const prefs = await safeNative(() => getPreferences(), null);
  if (prefs) {
    const ok = await safeNative(async () => {
      await prefs.set({ key, value: String(value) });
      return true;
    }, false);
    if (ok) return true;
  }
  try {
    globalThis.localStorage?.setItem(key, String(value));
    return true;
  } catch {
    return false;
  }
}

export async function removeItem(key) {
  const prefs = await safeNative(() => getPreferences(), null);
  if (prefs) {
    await safeNative(() => prefs.remove({ key }), false);
  }
  try {
    globalThis.localStorage?.removeItem(key);
  } catch {
    // Nada que hacer.
  }
}
