// Tema visual de Reloadex. Solo preferencia local del dispositivo:
// no se sincroniza con la API ni con los datos de la Pokédex.

const THEME_KEY = 'reloadex.theme';
export const THEME_EVENT = 'reloadex:theme';

export function getTheme() {
  try {
    return localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function applyTheme(theme) {
  const next = theme === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  const color = document.querySelector('meta[name="theme-color"]');
  if (color) color.setAttribute('content', next === 'light' ? '#f4f5f7' : '#0b0b0d');
  const scheme = document.querySelector('meta[name="color-scheme"]');
  if (scheme) scheme.setAttribute('content', next);
  return next;
}

export function setTheme(theme) {
  const next = applyTheme(theme);
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    // Sin almacenamiento el tema sigue activo durante la sesión.
  }
  window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: next }));
  return next;
}

export function toggleTheme() {
  return setTheme(getTheme() === 'dark' ? 'light' : 'dark');
}
