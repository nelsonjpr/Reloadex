import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronRight, Crown, Grid3x3, LayoutGrid, Map, MapPin, ScrollText,
  Search, Smile, Sparkles, Swords, Trophy, Users, Zap,
} from 'lucide-react';
import { readDisplayVersion } from '../data/appInfo';
import UpdateButton from './UpdateButton';
import ThemeToggle from './ThemeToggle';

const MAIN_ITEMS = [
  { id: 'pokedex', title: 'Pokédex', icon: Search },
  { id: 'moves', title: 'Movimientos', icon: Zap },
  { id: 'abilities', title: 'Habilidades', icon: Sparkles },
  { id: 'objetos', title: 'Objetos', icon: MapPin },
  { id: 'team', title: 'Equipo', icon: Users },
  { id: 'comparador', title: 'Comparador', icon: Swords },
];

const Home = ({ onNavigate, onOpenPalette }) => {
  // El número de versión se toma del último release detectado por el
  // actualizador, no solo del bundle con el que se compiló la pantalla.
  const [displayVersion, setDisplayVersion] = useState(readDisplayVersion);
  const logoRef = useRef(null);
  const longPressRef = useRef(null);
  const startPointRef = useRef(null);
  useEffect(() => {
    const syncVersion = (event) => setDisplayVersion(event.detail || readDisplayVersion());
    window.addEventListener('reloadex:version', syncVersion);
    return () => window.removeEventListener('reloadex:version', syncVersion);
  }, []);

  // En móvil no hay tecla "/": mantener pulsado el logo abre la paleta.
  // Usamos listeners nativos no pasivos porque el WebView de Android cancela
  // los pointer events al detectar su propio menú contextual de imagen.
  useEffect(() => {
    const element = logoRef.current;
    if (!element || typeof onOpenPalette !== 'function') return undefined;

    const cancel = () => {
      if (longPressRef.current) {
        clearTimeout(longPressRef.current);
        longPressRef.current = null;
      }
      startPointRef.current = null;
    };

    const pointOf = (event) => event.touches?.[0] || event;

    const begin = (event) => {
      if (event.cancelable) event.preventDefault();
      const point = pointOf(event);
      startPointRef.current = { x: point.clientX, y: point.clientY };
      if (longPressRef.current) clearTimeout(longPressRef.current);
      longPressRef.current = setTimeout(() => {
        longPressRef.current = null;
        startPointRef.current = null;
        onOpenPalette();
      }, 900);
    };

    const move = (event) => {
      const start = startPointRef.current;
      if (!start) return;
      const point = pointOf(event);
      if (Math.hypot(point.clientX - start.x, point.clientY - start.y) > 12) cancel();
    };

    const preventContext = (event) => event.preventDefault();

    element.addEventListener('touchstart', begin, { passive: false });
    element.addEventListener('touchmove', move, { passive: false });
    element.addEventListener('touchend', cancel);
    element.addEventListener('touchcancel', cancel);
    element.addEventListener('mousedown', begin);
    element.addEventListener('mouseup', cancel);
    element.addEventListener('mouseleave', cancel);
    element.addEventListener('contextmenu', preventContext);

    return () => {
      cancel();
      element.removeEventListener('touchstart', begin);
      element.removeEventListener('touchmove', move);
      element.removeEventListener('touchend', cancel);
      element.removeEventListener('touchcancel', cancel);
      element.removeEventListener('mousedown', begin);
      element.removeEventListener('mouseup', cancel);
      element.removeEventListener('mouseleave', cancel);
      element.removeEventListener('contextmenu', preventContext);
    };
  }, [onOpenPalette]);

  return (
    <div className="min-h-screen app-screen">
      <header className="rx-header">
        <div className="rx-header-inner">
          <div
            ref={logoRef}
            className="rx-logo"
            title="Mantén pulsado para abrir comandos"
            style={{
              touchAction: 'none',
              userSelect: 'none',
              WebkitUserSelect: 'none',
              WebkitTouchCallout: 'none',
            }}
          >
            <img src="/logo-ui.png?v=2" alt="Reloadex" className="rx-logo-img" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <h1 className="rx-title">RELOADEX</h1>
              <ThemeToggle />
            </div>
            <p className="rx-subtitle">Pokédex · Pokémon Reloaded</p>
            <span className="rx-version-line">v{displayVersion}</span>
          </div>
        </div>
      </header>

      <main>
        <section className="rx-section">
          <button
            type="button"
            className="rx-search-button"
            onClick={onOpenPalette}
            aria-label="Abrir paleta de comandos"
          >
            <Search size={18} />
            <span>Buscar una sección o escribir un comando</span>
            <kbd>/</kbd>
          </button>
        </section>

        <section className="rx-section">
          <div className="rx-section-head">
            <h2>Explorar</h2>
            <span>6 herramientas</span>
          </div>
          <div className="rx-grid">
            {MAIN_ITEMS.map(({ id, title, icon: Icon }) => (
              <button
                key={id}
                type="button"
                className="rx-tile"
                onClick={() => onNavigate(id)}
              >
                <span className="rx-tile-icon"><Icon size={22} /></span>
                <span className="rx-tile-label">{title}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            className="rx-more-entry"
            onClick={() => onNavigate('more')}
          >
            <span className="rx-tile-icon"><LayoutGrid size={19} /></span>
            <span className="min-w-0 flex-1 text-left">
              <span className="rx-more-entry-label">Más</span>
              <span className="rx-more-entry-hint">Tabla de tipos, guía, misiones y más</span>
            </span>
            <ChevronRight size={18} className="text-[var(--text-subtle)]" />
          </button>
        </section>
      </main>

      <footer className="rx-footer">
        <p>RELOADEX · Versión {displayVersion}</p>
        <div className="rx-footer-actions">
          <UpdateButton onVersion={setDisplayVersion} />
        </div>
      </footer>
    </div>
  );
};

export default Home;
