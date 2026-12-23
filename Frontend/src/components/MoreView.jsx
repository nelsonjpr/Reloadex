import React from 'react';
import {
  ChevronRight, Crown, GraduationCap, Grid3x3, Map, MapPinned, ScrollText, ShieldAlert, Smile, Trophy,
} from 'lucide-react';
import ThemeToggle from './ThemeToggle';

const MORE_ITEMS = [
  { id: 'reglas', title: 'Reglas de Conquistas', description: 'Reglamento del formato', icon: ShieldAlert },
  { id: 'typechart', title: 'Tabla de tipos', description: 'Fortalezas y debilidades', icon: Grid3x3 },
  { id: 'guia', title: 'Guía', description: 'Recorrido por regiones', icon: Map },
  { id: 'zones', title: 'Zonas y rutas', description: 'Pokémon capturables por lugar', icon: MapPinned },
  { id: 'misiones', title: 'Misiones', description: 'Objetivos del juego', icon: ScrollText },
  { id: 'puzzles', title: 'Puzzles y exámenes', description: 'Preguntas y respuestas reales', icon: GraduationCap },
  { id: 'caras', title: 'Personajes', description: 'Sprites faciales', icon: Smile },
  { id: 'legendaries', title: 'Legendarios', description: 'Ubicaciones y capturas', icon: Crown },
  { id: 'tops', title: 'Tops', description: 'Rankings y consejos', icon: Trophy },
];

const MoreView = ({ onBack, onNavigate, onOpenPalette }) => (
  <div className="min-h-screen app-screen">
    <header className="rx-header">
      <div className="rx-header-inner">
        <button type="button" className="rx-back-button" onClick={onBack} aria-label="Volver">
          <ChevronRight size={20} className="rotate-180" />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="rx-title">Más</h1>
          <p className="rx-subtitle">Todas las herramientas de Reloadex</p>
        </div>
      </div>
    </header>

    <main className="rx-section">
      <div className="rx-section-head">
        <h2>Herramientas</h2>
        <span>9 secciones</span>
      </div>
      <div className="rx-grid">
        {MORE_ITEMS.map(({ id, title, description, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className="rx-tile"
            onClick={() => onNavigate(id)}
          >
            <span className="rx-tile-icon"><Icon size={22} /></span>
            <span className="rx-tile-label">{title}</span>
            <span className="rx-tile-hint">{description}</span>
          </button>
        ))}
      </div>

      {typeof onOpenPalette === 'function' && (
        <button type="button" className="rx-more-entry" onClick={onOpenPalette}>
          <span className="rx-tile-icon"><Grid3x3 size={19} /></span>
          <span className="min-w-0 flex-1">
            <span className="rx-more-entry-label">Paleta de comandos</span>
            <span className="rx-more-entry-hint">Busca cualquier sección escribiendo su nombre</span>
          </span>
          <ChevronRight size={18} className="text-[var(--text-subtle)]" />
        </button>
      )}

      <div className="rx-settings-row" style={{ marginTop: 12 }}>
        <span>
          <strong>Apariencia</strong>
          <small>El tema se guarda solo en este dispositivo</small>
        </span>
        <ThemeToggle />
      </div>

      <div className="rx-credit-card">
        <span className="rx-credit-label">Créditos</span>
        <p>
          <strong>Pokémon Reloaded</strong> es un fangame creado por <strong>F3R</strong>.
          Reloadex es una herramienta no oficial hecha por la comunidad.
        </p>
      </div>
    </main>
  </div>
);

export default MoreView;
