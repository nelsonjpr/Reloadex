import React, { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { getTheme, setTheme, THEME_EVENT } from '../utils/theme';

const ThemeToggle = () => {
  const [theme, setThemeState] = useState(getTheme);

  useEffect(() => {
    const sync = (event) => setThemeState(event.detail === 'light' ? 'light' : 'dark');
    window.addEventListener(THEME_EVENT, sync);
    return () => window.removeEventListener(THEME_EVENT, sync);
  }, []);

  const isDark = theme === 'dark';
  return (
    <button
      type="button"
      className="rx-icon-button"
      onClick={() => setThemeState(setTheme(isDark ? 'light' : 'dark'))}
      aria-label={isDark ? 'Activar modo claro' : 'Activar modo oscuro'}
      title={isDark ? 'Modo claro' : 'Modo oscuro'}
    >
      {isDark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
};

export default ThemeToggle;
