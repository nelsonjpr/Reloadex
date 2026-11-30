import React, { useEffect, useRef, useState } from 'react';
import { Search, Users, Zap, Sparkles, Crown, Map, MapPin, ScrollText, Smile, ChevronRight, Swords, Grid3x3, Trophy } from 'lucide-react';
import { readDisplayVersion } from '../data/appInfo';
import { safeTop } from '../utils/safeArea';
import UpdateButton from './UpdateButton';

// Corte diagonal de la esquina inferior derecha: da el aspecto de chapa tech
// sin perder el glow del contenedor (box-shadow se recortaría con clip-path).
const TILE_CUT = 'polygon(0 0, 100% 0, 100% calc(100% - 14px), calc(100% - 14px) 100%, 0 100%)';
const TILE_CUT_INNER = 'polygon(0 0, 100% 0, 100% calc(100% - 13px), calc(100% - 13px) 100%, 0 100%)';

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

  // Dashboard compacto: cada bloque tiene su propia cuadrícula para que el
  // menú completo quepa casi entero en una sola pantalla.
  const menuGroups = [
    {
      title: 'POKÉDEX',
      items: [
        { id: 'pokedex', title: 'POKÉDEX', description: 'BASE DE DATOS COMPLETA', icon: Search, color: '#DC143C' },
        { id: 'moves', title: 'MOVIMIENTOS', description: 'MTs · MOs · DTs · TUTORES', icon: Zap, color: '#DC143C' },
        { id: 'abilities', title: 'HABILIDADES', description: 'CATÁLOGO COMPLETO', icon: Sparkles, color: '#808080' },
        { id: 'objetos', title: 'OBJETOS', description: 'LOCALIZACIÓN Y RUTAS', icon: MapPin, color: '#DC143C' },
      ],
    },
    {
      title: 'HERRAMIENTAS',
      items: [
        { id: 'team', title: 'EQUIPO', description: 'CONSTRUYE TU EQUIPO', icon: Users, color: '#C0C0C0' },
        { id: 'comparador', title: 'COMPARADOR', description: 'DUELOS 1 VS 1', icon: Swords, color: '#DC143C' },
        { id: 'typechart', title: 'TABLA DE TIPOS', description: 'EFECTIVIDAD 18 TIPOS', icon: Grid3x3, color: '#A855F7' },
        { id: 'guia', title: 'GUÍA', description: 'RECORRIDO POR REGIONES', icon: Map, color: '#DC143C' },
        { id: 'misiones', title: 'MISIONES', description: '144 MISIONES ACTIVAS', icon: ScrollText, color: '#C0C0C0' },
      ],
    },
    {
      title: 'ENTRETENIMIENTO',
      items: [
        { id: 'caras', title: 'PERSONAJES', description: '361 SPRITES FACIALES', icon: Smile, color: '#DC143C' },
        { id: 'legendaries', title: 'LEGENDARIOS', description: 'CAPTURAS ESPECIALES', icon: Crown, color: '#808080' },
        { id: 'tops', title: 'TOPS', description: 'RANKING DE ESTADÍSTICAS', icon: Trophy, color: '#A855F7' },
      ],
    },
  ];

  return (
    <div className="min-h-screen app-screen">
      {/* Header Cyberpunk */}
      <div className="relative overflow-hidden border-b" style={{ borderColor: 'var(--crimson-dark)' }}>
        {/* Líneas de fondo decorativas */}
        <div className="absolute inset-0 opacity-5">
          <div className="absolute inset-0" style={{
            backgroundImage: 'repeating-linear-gradient(90deg, var(--crimson) 0px, transparent 1px, transparent 20px)',
          }} />
          <div className="absolute inset-0" style={{
            backgroundImage: 'repeating-linear-gradient(0deg, var(--crimson) 0px, transparent 1px, transparent 20px)',
          }} />
        </div>
        
        <div className="relative z-10 px-4 pb-8 sm:pb-12" style={safeTop(32)}>
          <div className="text-center">
            {/* Logo + Título */}
            <div className="flex items-center justify-center gap-4 mb-4 sm:mb-6">
              <div
                ref={logoRef}
                className="relative tech-corner"
                title="Mantén pulsado para abrir comandos"
                style={{
                  touchAction: 'none',
                  userSelect: 'none',
                  WebkitUserSelect: 'none',
                  WebkitTouchCallout: 'none',
                }}
              >
                <img
                  src="/logo-ui.png?v=2"
                  alt="Reloadex"
                  className="h-16 w-16 object-cover sm:h-24 sm:w-24"
                  style={{ 
                    clipPath: 'polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px)',
                    boxShadow: '0 0 30px var(--crimson-glow), 0 10px 40px rgba(0, 0, 0, 0.9)',
                    border: '2px solid var(--crimson)'
                  }}
                />
              </div>
              <div className="text-left">
                <h1 className="text-4xl sm:text-6xl font-bold tracking-[0.12em] text-white">
                  RELOADEX
                </h1>
                <div className="h-[2px] w-full mt-1 mb-1" style={{
                  background: 'linear-gradient(90deg, var(--crimson) 0%, transparent 100%)',
                  boxShadow: '0 0 10px var(--crimson-glow)'
                }} />
                <p className="eyebrow text-xs sm:text-sm">
                  SISTEMA POKÉDEX v{displayVersion}
                </p>
              </div>
            </div>
            
            <p className="text-xs sm:text-base font-medium tracking-[0.08em] uppercase" style={{ color: 'var(--silver)' }}>
              BASE DE DATOS · POKÉMON RELOADED
            </p>
          </div>
        </div>

        {/* Línea de escaneo animada */}
        <div className="scan-line absolute bottom-0 w-full h-[2px]" />
      </div>

      {/* Dashboard compacto por categorías */}
      <div className="mx-auto max-w-5xl px-4 py-6 sm:py-8">
        {menuGroups.map((group) => (
          <section key={group.title} className="mb-6 last:mb-0">
            <div className="mb-2.5 flex items-center gap-2">
              <span className="h-3 w-[3px] bg-[var(--crimson)]" />
              <h2 className="eyebrow text-[10px] tracking-[0.24em]">{group.title}</h2>
              <span className="font-mono text-[9px] text-white/25">
                {String(group.items.length).padStart(2, '0')}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.id} className="menu-tile-shell">
                    <button
                      type="button"
                      onClick={() => onNavigate(item.id)}
                      className="group relative flex min-h-[124px] w-full flex-col items-center justify-center gap-1.5 p-3 text-center sm:min-h-[132px]"
                      style={{
                        clipPath: TILE_CUT,
                        background: 'var(--crimson-dark)',
                      }}
                    >
                      {/* Volumen: degradado gris → negro + brillo interior */}
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-[1px]"
                        style={{
                          clipPath: TILE_CUT_INNER,
                          background: 'linear-gradient(180deg, #323a4c 0%, #1b2130 46%, #05070d 100%)',
                          boxShadow: 'inset 0 0 18px rgba(220, 20, 60, 0.14)',
                        }}
                      />

                      {/* Icono: cuadrado con borde rojo sutil y fondo semitransparente */}
                      <div
                        className="relative z-10 flex h-12 w-12 shrink-0 items-center justify-center transition-transform duration-200 group-hover:scale-110 sm:h-14 sm:w-14"
                        style={{
                          background: 'rgba(220, 20, 60, 0.12)',
                          border: '1px solid rgba(220, 20, 60, 0.55)',
                          clipPath: 'polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px)',
                          boxShadow: '0 0 16px rgba(220, 20, 60, 0.35), inset 0 0 14px rgba(220, 20, 60, 0.18)',
                        }}
                      >
                        <Icon
                          size={28}
                          style={{ color: item.color, filter: `drop-shadow(0 0 7px ${item.color}aa)` }}
                        />
                      </div>

                      <div className="relative z-10 min-w-0">
                        <h3
                          className="text-[10px] font-bold uppercase leading-tight tracking-[0.12em] text-white sm:text-[11px]"
                          style={{ textShadow: `0 0 8px ${item.color}70` }}
                        >
                          {item.title}
                        </h3>
                        <p className="mt-0.5 truncate text-[8px] font-semibold uppercase tracking-[0.1em] text-white/45 sm:text-[9px]">
                          {item.description}
                        </p>
                      </div>

                      <ChevronRight
                        size={13}
                        className="absolute bottom-3 right-4 z-10 opacity-50 transition-all duration-300 group-hover:translate-x-0.5 group-hover:opacity-100"
                        style={{ color: item.color }}
                      />

                      {/* Halo radial y línea inferior roja */}
                      <div
                        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                        style={{
                          background: `radial-gradient(circle at center, ${item.color}15 0%, transparent 70%)`,
                          boxShadow: `inset 0 0 40px ${item.color}20`,
                        }}
                      />
                      <div
                        className="absolute bottom-0 left-0 right-3 z-10 h-[2px] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                        style={{
                          background: `linear-gradient(90deg, transparent 0%, ${item.color} 50%, transparent 100%)`,
                          boxShadow: `0 0 10px ${item.color}80`,
                        }}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      {/* Footer Tech */}
      <div className="px-4 pb-8">
        <div className="cyber-panel relative mx-auto max-w-3xl p-6 text-center">
          <p className="eyebrow mb-3 text-sm">
            RELOADEX · POKÉDEX SYSTEM
          </p>
          <p className="mb-4 text-xs font-medium uppercase tracking-[0.08em] text-white/55">
            POKÉMON RELOADED DATABASE
          </p>
          
          <div className="flex flex-wrap items-center justify-center gap-3">
            <span className="pill version-badge">v{displayVersion}</span>
            <UpdateButton onVersion={setDisplayVersion} />
          </div>
          
          <div className="mt-4 h-[1px]" style={{
            background: 'linear-gradient(90deg, transparent 0%, var(--crimson) 50%, transparent 100%)',
            opacity: 0.3
          }} />
          
          <p className="mt-4 text-[10px] font-semibold tracking-[0.15em] uppercase" style={{ color: 'var(--silver-dark)' }}>
            {new Date().getFullYear()} · SISTEMA ACTIVO · ENTRENADORES CONECTADOS
          </p>
        </div>
      </div>
    </div>
  );
};

export default Home;
