// package.json es la fuente única para la versión visible del bundle.
import packageMetadata from '../../package.json';
const SOURCE_VERSION = packageMetadata.version;
const LATEST_VERSION_KEY = 'reloadex.latestVersion';
const VERSION_EVENT = 'reloadex:version';

function compareVersions(a, b) {
  const parse = (value) => String(value || '').trim().replace(/^v/i, '')
    .split(/[.+-]/).map(Number).filter(Number.isFinite);
  const pa = parse(a);
  const pb = parse(b);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff) return diff;
  }
  return 0;
}

/**Versión que debe mostrarse: la del código, o la del release ya visto si es mayor.*/
export function readDisplayVersion() {
  try {
    const stored = typeof localStorage === 'undefined' ? null : localStorage.getItem(LATEST_VERSION_KEY);
    return stored && compareVersions(stored, SOURCE_VERSION) > 0 ? stored : SOURCE_VERSION;
  } catch {
    return SOURCE_VERSION;
  }
}

/**
 * Guarda la versión publicada que ya detectó el actualizador y avisa a la UI.
 * Así el número de la página deja de quedarse atrapado en una versión antigua
 * del bundle aunque el WebView aún no haya aplicado el delta.
 */
export function rememberLatestVersion(version) {
  if (!version) return;
  try {
    if (typeof localStorage !== 'undefined') {
      const stored = localStorage.getItem(LATEST_VERSION_KEY);
      if (!stored || compareVersions(version, stored) >= 0) {
        localStorage.setItem(LATEST_VERSION_KEY, String(version));
      }
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(VERSION_EVENT, { detail: readDisplayVersion() }));
    }
  } catch {
    // almacenamiento o eventos no disponibles: seguimos con la versión del código
  }
}

export const APP_VERSION = readDisplayVersion();
