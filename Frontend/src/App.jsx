import React, { lazy, Suspense, useState, useEffect, useCallback, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, LogOut, Pencil, ShieldCheck } from 'lucide-react';
import { preloadData } from './utils/dataLoader';
import { getFullApkDownloadStatus, getNativeInfo, isNative } from './utils/updater';
import {
  enterAdminMode,
  exitAdminMode,
  isEditMode,
  onEditModeChange,
  logout as adminLogout,
} from './api/auth';
import Home from './components/Home';
import MoreView from './components/MoreView';
import BottomNav from './components/BottomNav';
import UpdateNotice from './components/UpdateNotice';

// Las vistas pesadas se cargan solo cuando se abren. Así el arranque no debe
// parsear los ~2,8 MB de datos (reloadex.json, guía, habilidades, movimientos).
const PokemonDetail = lazy(() => import('./components/PokemonDetail'));
const MoveDetail = lazy(() => import('./components/MoveDetail'));
const MovesView = lazy(() => import('./components/MovesView'));
const AbilitiesView = lazy(() => import('./components/AbilitiesView'));
const LegendariesView = lazy(() => import('./components/LegendariesView'));
const ObjectLocationsView = lazy(() => import('./components/ObjectLocationsView'));
const ZygardeCellsView = lazy(() => import('./components/ZygardeCellsView'));
const QuestsView = lazy(() => import('./components/QuestsView'));
const GuiaView = lazy(() => import('./components/GuiaView'));
const TeamBuilder = lazy(() => import('./components/TeamBuilder')
  .then((m) => ({ default: m.TeamBuilder })));
const Pokedex = lazy(() => import('./components/Pokedex'));
const CarasView = lazy(() => import('./components/CarasView'));
const ComparatorView = lazy(() => import('./components/ComparatorView'));
const TypeChartView = lazy(() => import('./components/TypeChartView'));
const TopsView = lazy(() => import('./components/TopsView'));
const ZonesView = lazy(() => import('./components/ZonesView'));
const PuzzlesView = lazy(() => import('./components/PuzzlesView'));
const ConquestRulesView = lazy(() => import('./components/ConquestRulesView'));
const CommandPalette = lazy(() => import('./components/CommandPalette'));
const AdminView = lazy(() => import('./components/AdminView'));

const VIEWS = ['home', 'more', 'pokedex', 'team', 'moves', 'abilities', 'guia', 'zones', 'legendaries', 'objetos', 'zygarde', 'misiones', 'puzzles', 'reglas', 'caras', 'comparador', 'typechart', 'tops', 'admin'];

// Paleta de comandos: atajo para abrir cualquier vista escribiendo su nombre.
const COMMANDS = [
  {
    id: 'caras', text: 'cambio cara', label: 'Caras',
    description: 'Los 372 personajes del truco CARA',
    aliases: ['cambio cara', 'cambiar cara', 'cambio de cara', 'cara', 'caras'],
  },
  { id: 'pokedex', text: 'pokedex', label: 'Pokédex', description: 'Explora todos los Pokémon', aliases: ['pokedex', 'pokemon'] },
  { id: 'abilities', text: 'habilidades', label: 'Habilidades', description: 'Todas las habilidades', aliases: ['habilidades', 'abilities'] },
  { id: 'moves', text: 'movimientos', label: 'Movimientos', description: 'MTs, MOs, DTs y tutores', aliases: ['movimientos', 'moves'] },
  { id: 'misiones', text: 'misiones', label: 'Misiones', description: 'Las misiones del juego', aliases: ['misiones', 'quests'] },
  {
    id: 'puzzles', text: 'puzzles', label: 'Puzzles y exámenes',
    description: 'Preguntas y respuestas reales del juego',
    aliases: ['puzzles', 'puzzle', 'examenes', 'exámenes', 'examen', 'universidad', 'respuestas', 'cuestionario'],
  },
  {
    id: 'reglas', text: 'reglas de conquistas', label: 'Reglas de Conquistas',
    description: 'Reglamento y normas del formato Conquistas',
    aliases: ['reglas', 'reglas de conquistas', 'conquistas', 'normas', 'reglamento', 'rules'],
  },
  { id: 'objetos', text: 'objetos', label: 'Localización de objetos', description: 'Objetos y sus rutas', aliases: ['objetos', 'items'] },
  { id: 'zygarde', text: 'células zygarde', label: 'Células de Zygarde', description: 'Ubicaciones de las 166 células', aliases: ['zygarde', 'celulas de zygarde', 'células de zygarde'] },
  {
    id: 'zones', text: 'zonas', label: 'Zonas y rutas',
    description: 'Pokémon capturables por lugar',
    aliases: ['zonas', 'zona', 'rutas', 'ruta', 'lugares', 'zonas y rutas'],
  },
  { id: 'legendaries', text: 'legendarios', label: 'Legendarios', description: 'Ubicaciones y capturas', aliases: ['legendarios', 'legendaries'] },
  { id: 'guia', text: 'guia', label: 'Guía', description: 'Recorrido por regiones', aliases: ['guia', 'guía', 'guide'] },
  { id: 'team', text: 'equipo', label: 'Equipo', description: 'Crea tu equipo perfecto', aliases: ['equipo', 'team'] },
  {
    id: 'comparador', text: 'comparador', label: 'Comparador',
    description: 'Enfrenta dos Pokémon', aliases: ['comparador', 'comparar', 'compare', 'vs'],
  },
  {
    id: 'typechart', text: 'tabla de tipos', label: 'Tabla de Tipos',
    description: 'Efectividad de los 18 tipos',
    aliases: ['tabla de tipos', 'tipos', 'tipo', 'efectividad', 'type chart', 'typechart'],
  },
  {
    id: 'tops', text: 'tops', label: 'Tops',
    description: 'Ranking de estadísticas base',
    aliases: ['tops', 'top', 'ranking', 'mejores', 'estadisticas'],
  },
  {
    id: 'more', text: 'más', label: 'Más',
    description: 'Todas las herramientas',
    aliases: ['mas', 'más', 'herramientas', 'utilidades'],
  },
  {
    id: 'admin', text: 'administracion', label: 'Administración',
    description: 'Panel protegido para editar el contenido',
    aliases: ['administracion', 'admin', 'panel admin', 'editar contenido'],
  },
];

const normalizeCommand = (text) => String(text || '')
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .trim();

const resolveCommand = (text) => {
  const q = normalizeCommand(text);
  if (!q) return null;
  return COMMANDS.find((command) => command.aliases.some((alias) => {
    const a = normalizeCommand(alias);
    return q === a || q.startsWith(`${a} `);
  })) || null;
};

let navigationEntryId = 0;
const createEntry = (view, selectedPokemon = null, extra = {}) => ({ id: ++navigationEntryId, view, selectedPokemon, viewState: {}, ...extra });

function Loading() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="app-screen relative flex min-h-screen items-center justify-center overflow-hidden"
    >
      <div className="relative flex flex-col items-center gap-5">
        <motion.div
          initial={{ scale: 0.65, rotate: -12, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 170, damping: 14 }}
          className="relative"
        >
          <motion.img
            src="/logo-ui.png?v=2"
            alt=""
            className="relative h-24 w-24 rounded-[26px] object-cover ring-1 ring-[var(--border)] sm:h-32 sm:w-32"
            animate={{ y: [0, -6, 0] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
          />
        </motion.div>
        <p className="text-[11px] font-medium tracking-[0.12em] text-[var(--text-muted)]">Cargando…</p>
        <div className="h-1 w-28 overflow-hidden rounded-full bg-[var(--surface-2)]">
          <motion.div
            className="h-full w-full origin-left rounded-full bg-[var(--crimson)]"
            initial={{ scaleX: 0.1 }}
            animate={{ scaleX: [0.1, 0.85, 1] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
          />
        </div>
      </div>
    </motion.div>
  );
}

function ApkDownloadBanner({ onOpen }) {
  const [download, setDownload] = useState(null);

  useEffect(() => {
    if (!isNative) return undefined;
    let alive = true;
    const refresh = async () => {
      const [status, nativeInfo] = await Promise.all([
        getFullApkDownloadStatus().catch(() => null),
        getNativeInfo().catch(() => null),
      ]);
      if (!alive || !status) return;
      const targetIsNewer = Number(status.targetVersion) > Number(nativeInfo?.versionCode || 0);
      const visibleStatuses = ['pending', 'running', 'paused', 'retrying', 'complete', 'failed', 'missing'];
      setDownload(targetIsNewer && visibleStatuses.includes(status.status) ? status : null);
    };
    void refresh();
    const timer = window.setInterval(refresh, 2200);
    return () => { alive = false; window.clearInterval(timer); };
  }, []);

  if (!download) return null;
  const complete = download.status === 'complete';
  const failed = download.status === 'failed' || download.status === 'missing';
  const total = Number(download.total) || 0;
  const received = Number(download.downloaded) || 0;
  const percent = total > 0 ? Math.min(100, Math.round((received / total) * 100)) : 0;
  const stateLabel = complete
    ? 'APK lista para instalar'
    : failed
      ? 'Descarga interrumpida'
      : download.status === 'paused'
        ? 'Descarga en pausa'
        : download.status === 'retrying'
          ? 'Reconectando descarga'
          : 'Descarga en segundo plano';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-3 z-[85] mx-auto max-w-md overflow-hidden rounded-2xl border border-sky-300/20 bg-[#11151d] shadow-[0_12px_36px_rgba(0,0,0,0.38)]"
      style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 82px)' }}
    >
      <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 p-3 text-left">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-400/10 text-sky-300">
          <Download size={17} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-white">{stateLabel}</span>
          <span className="block text-xs text-white/55">
            {complete ? 'Toca para continuar con la instalación' : failed ? 'Toca para reanudar sin buscar el archivo' : `${percent}% · puedes seguir usando Reloadex`}
          </span>
        </span>
        <span className="shrink-0 text-xs font-semibold text-sky-300">{complete ? 'Instalar' : failed ? 'Reintentar' : 'Ver'}</span>
      </button>
      {!complete && !failed && total > 0 && (
        <div className="h-1 bg-white/5" aria-hidden="true">
          <div className="h-full bg-sky-400 transition-[width] duration-300" style={{ width: `${percent}%` }} />
        </div>
      )}
    </div>
  );
}

// =============================================================
// Reloadex — Pokédex profesional de Pokémon Reloaded
// =============================================================
function App() {
  // Pila de UI: cada entrada guarda la vista y el Pokémon abierto. Así el back
  // físico de Android puede volver exactamente a la pantalla anterior.
  // Siempre arrancamos en Inicio. Antes se restauraba la última vista desde
  // localStorage y, si era Objetos, la pila quedaba sin raíz: no había forma de
  // volver a las demás pestañas.
  const [entries, setEntries] = useState(() => [createEntry('home')]);
  const currentEntry = entries[entries.length - 1];
  const currentView = currentEntry.view;
  const selectedPokemon = currentEntry.selectedPokemon;
  const selectedMove = currentEntry.selectedMove || null;
  const guideTarget = currentEntry.guideTarget || null;
  const questTarget = currentEntry.questId || null;
  const puzzleTarget = currentEntry.puzzleId || null;
  const zoneTarget = currentEntry.zoneTarget || null;
  const overlayBackRef = useRef(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [editMode, setEditModeState] = useState(() => isEditMode());

  useEffect(() => onEditModeChange((event) => {
    setEditModeState(Boolean(event.detail));
  }), []);

  // Si la pestaña se recarga con el modo edición activo, los datasets deben
  // volver a cargarse con los borradores pendientes (no con lo publicado).
  useEffect(() => {
    if (isEditMode()) enterAdminMode().catch(() => exitAdminMode());
  }, []);

  useEffect(() => {
    try { localStorage.removeItem('reloadex.view'); } catch { /* noop */ }
  }, []);

  // Precalienta la Pokédex en idle: solo carga el índice ligero (~625 KB),
  // no el dataset completo que necesita la ficha.
  useEffect(() => {
    const warm = () => { 
      import('./components/Pokedex');
      // Precargar datos más comunes mientras está en Home
      if (currentView === 'home') {
        preloadData(['pokemonIndex']);
      }
    };
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(warm, { timeout: 2500 });
      return () => window.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(warm, 1200);
    return () => window.clearTimeout(timer);
  }, [currentView]);

  // Precarga inteligente por vista
  useEffect(() => {
    const viewPreloads = {
      'pokedex': ['pokemonIndex'],
      'guia': ['guide'],
    };
    
    const toPreload = viewPreloads[currentView];
    if (toPreload) {
      preloadData(toPreload);
    }
  }, [currentView]);

  const pushEntry = useCallback((entry) => {
    setEntries((prev) => [...prev, entry]);
  }, []);

  const saveEntryViewState = useCallback((entryId, viewState) => {
    setEntries((prev) => prev.map((entry) => entry.id === entryId
      ? { ...entry, viewState: { ...entry.viewState, ...viewState } }
      : entry));
  }, []);
  const onCurrentEntryViewState = useCallback((state) => saveEntryViewState(currentEntry.id, state), [currentEntry.id, saveEntryViewState]);

  // Todas las flechas internas y el back del sistema pasan por aquí. En la raíz
  // no se sale de la app: se consume el evento y se permanece en Inicio.
  const handleBack = useCallback(() => {
    setEntries((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
    return true;
  }, []);

  const registerOverlayBack = useCallback((handler) => {
    overlayBackRef.current = typeof handler === 'function' ? handler : null;
  }, []);

  // El back físico debe cerrar primero un panel desplegable (p. ej. Movimientos)
  // antes de cambiar de pantalla.
  const handleSystemBack = useCallback(() => {
    const closeOverlay = overlayBackRef.current;
    if (typeof closeOverlay === 'function' && closeOverlay()) return true;
    return handleBack();
  }, [handleBack]);

  // MainActivity.java llama a esta función desde onBackPressed() mediante
  // WebView.evaluateJavascript. Devolver true evita que Android cierre/minimice.
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    window.__reloadexOnAndroidBack = handleSystemBack;
    return () => {
      if (window.__reloadexOnAndroidBack === handleSystemBack) {
        delete window.__reloadexOnAndroidBack;
      }
    };
  }, [handleSystemBack]);

  // Paleta de comandos: Ctrl/Cmd+K o "/" cuando no se está escribiendo.
  useEffect(() => {
    const onKey = (event) => {
      const tag = document.activeElement?.tagName || '';
      const typing = /INPUT|TEXTAREA|SELECT/.test(tag);
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      } else if (event.key === '/' && !typing && !paletteOpen) {
        event.preventDefault();
        setPaletteOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [paletteOpen]);

  // Mientras la paleta está abierta, el back físico la cierra primero.
  useEffect(() => {
    if (!paletteOpen) return undefined;
    const previous = overlayBackRef.current;
    registerOverlayBack(() => {
      setPaletteOpen(false);
      return true;
    });
    return () => registerOverlayBack(previous);
  }, [paletteOpen, registerOverlayBack]);

  const navigate = useCallback((view) => {
    pushEntry(createEntry(view));
  }, [pushEntry]);

  // Las pestañas inferiores son raíces de navegación: cambiar de pestaña
  // reinicia la pila, pero el back físico sigue funcionando dentro de cada una.
  const switchTab = useCallback((view) => {
    setEntries((prev) => {
      const last = prev[prev.length - 1];
      if (prev.length === 1 && last?.view === view) return prev;
      return [createEntry(view)];
    });
  }, []);

  const openSavedDownload = useCallback(() => {
    try { localStorage.setItem('reloadex.openSavedApkDownload', '1'); } catch { /* noop */ }
    window.dispatchEvent(new Event('reloadex:openSavedApkDownload'));
    switchTab('home');
  }, [switchTab]);

  const runCommand = useCallback((text) => {
    const command = resolveCommand(text);
    if (!command) return false;
    setPaletteOpen(false);
    navigate(command.id);
    return true;
  }, [navigate]);

  const openPalette = useCallback(() => setPaletteOpen(true), []);
  const closePalette = useCallback(() => setPaletteOpen(false), []);

  // La lista usa el índice ligero; al abrir una ficha se hidrata con el
  // objeto completo (descripción, habilidades, altura, peso, etc.).
  const openFromList = async (p) => {
    const { pokemonData: fullData } = await import('./data/pokemon');
    const full = fullData.find((x) => Number(x.id) === Number(p.id));
    setEntries((prev) => [...prev, createEntry(prev[prev.length - 1].view, full || p)]);
  };

  // Navegación de evolución / mega: IDs NUMÉRICOS. El dataset se importa aquí
  // bajo demanda para no incluirlo en el chunk inicial.
  const handleEvolutionNavigate = async (pokemonId) => {
    const { pokemonData } = await import('./data/pokemon');
    const target = pokemonData.find((p) => Number(p.id) === Number(pokemonId));
    if (target) {
      setEntries((prev) => [...prev, createEntry(prev[prev.length - 1].view, target)]);
    }
  };

  const openFromTeam = (p) => {
    pushEntry(createEntry('team', p));
  };

  // Las misiones enlazan con un apartado concreto de la guía offline.
  const openGuide = useCallback((target) => {
    pushEntry(createEntry('guia', null, { guideTarget: target }));
  }, [pushEntry]);

  // Los puzzles enlazan con su misión o con el apartado de la guía donde ya se
  // explica cómo se resuelven.
  const openQuest = useCallback((questId) => {
    pushEntry(createEntry('misiones', null, { questId }));
  }, [pushEntry]);

  const openPuzzle = useCallback((puzzleId) => {
    pushEntry(createEntry('puzzles', null, { puzzleId }));
  }, [pushEntry]);

  // Cada movimiento abre su propia ficha (descripción real, fuentes y aprendices).
  const openMove = useCallback((move) => {
    pushEntry(createEntry('moves', null, { selectedMove: move }));
  }, [pushEntry]);

  // Desde la ficha de un movimiento se puede abrir la ficha de un Pokémon.
  const openPokemonFromMove = async (pokemon) => {
    const id = Number(typeof pokemon === 'object' ? pokemon?.id : pokemon);
    if (!Number.isFinite(id)) return;
    const { pokemonData: fullData } = await import('./data/pokemon');
    const full = fullData.find((item) => Number(item.id) === id);
    if (full) pushEntry(createEntry('pokedex', full));
  };

  let content;
  if (selectedMove) {
    content = (
      <MoveDetail
        key={selectedMove.id}
        move={selectedMove}
        onBack={handleBack}
        onOpenPokemon={openPokemonFromMove}
      />
    );
  } else if (selectedPokemon && (currentView === 'pokedex' || currentView === 'team' || currentView === 'zones')) {
    content = (
      <AnimatePresence mode="wait">
        <PokemonDetail
          key={selectedPokemon.id}
          pokemon={selectedPokemon}
          onClose={handleBack}
          onNavigate={handleEvolutionNavigate}
          onRegisterOverlayBack={registerOverlayBack}
        />
      </AnimatePresence>
    );
  } else if (currentView === 'home') {
    content = <Home onNavigate={navigate} onOpenPalette={openPalette} />;
  } else if (currentView === 'team') {
    content = (
      <TeamBuilder
        onBack={handleBack}
        onOpen={openFromTeam}
        onRegisterOverlayBack={registerOverlayBack}
      />
    );
  } else if (currentView === 'moves') {
    content = <MovesView key={currentEntry.id} onBack={handleBack} onOpenMove={openMove} viewState={currentEntry.viewState} onViewStateChange={onCurrentEntryViewState} />;
  } else if (currentView === 'abilities') {
    content = <AbilitiesView key={currentEntry.id} onBack={handleBack} onOpenPokemon={openPokemonFromMove} viewState={currentEntry.viewState} onViewStateChange={onCurrentEntryViewState} />;
  } else if (currentView === 'guia') {
    content = <GuiaView onBack={handleBack} target={guideTarget} />;
  } else if (currentView === 'zones') {
    content = <ZonesView onBack={handleBack} onOpenPokemon={handleEvolutionNavigate} target={zoneTarget} />;
  } else if (currentView === 'legendaries') {
    content = <LegendariesView onBack={handleBack} />;
  } else if (currentView === 'objetos') {
    content = <ObjectLocationsView key={currentEntry.id} onBack={handleBack} onOpenPokemon={openPokemonFromMove} onNavigate={navigate} viewState={currentEntry.viewState} onViewStateChange={onCurrentEntryViewState} />;
  } else if (currentView === 'zygarde') {
    content = <ZygardeCellsView onBack={handleBack} />;
  } else if (currentView === 'misiones') {
    content = (
      <QuestsView
        onBack={handleBack}
        onOpenGuide={openGuide}
        onOpenPuzzle={openPuzzle}
        target={questTarget}
      />
    );
  } else if (currentView === 'puzzles') {
    content = (
      <PuzzlesView
        onBack={handleBack}
        onOpenGuide={openGuide}
        onOpenQuest={openQuest}
        target={puzzleTarget}
      />
    );
  } else if (currentView === 'reglas') {
    content = <ConquestRulesView onBack={handleBack} />;
  } else if (currentView === 'caras') {
    content = <CarasView onBack={handleBack} />;
  } else if (currentView === 'comparador') {
    content = (
      <ComparatorView
        onBack={handleBack}
        onRegisterOverlayBack={registerOverlayBack}
      />
    );
  } else if (currentView === 'typechart') {
    content = <TypeChartView onBack={handleBack} />;
  } else if (currentView === 'tops') {
    content = <TopsView onBack={handleBack} />;
  } else if (currentView === 'more') {
    content = <MoreView onBack={handleBack} onNavigate={navigate} onOpenPalette={openPalette} />;
  } else if (currentView === 'admin') {
    content = <AdminView onBack={handleBack} onNavigate={navigate} />;
  } else {
    content = <Pokedex onBack={handleBack} onSelect={openFromList} />;
  }

  return (
    <>
      <UpdateNotice />
      <Suspense fallback={<Loading />}>{content}</Suspense>
      {currentView !== 'admin' && <BottomNav currentView={currentView} onTab={switchTab} />}
      {currentView !== 'admin' && <ApkDownloadBanner onOpen={openSavedDownload} />}
      {editMode && currentView !== 'admin' && (
        <div className="rx-edit-bar fixed bottom-4 left-1/2 z-[90] flex -translate-x-1/2 items-center gap-2 rounded-full border px-3 py-2 text-xs shadow-xl backdrop-blur">
          <ShieldCheck size={15} className="text-[#d8b4fe]" />
          <span className="flex items-center gap-1 font-semibold"><Pencil size={12} /> Modo edición</span>
          <button type="button" onClick={() => navigate('admin')}
            className="rounded-full bg-white/10 px-2.5 py-1 text-white/80 transition hover:bg-white/20">
            Panel
          </button>
          <button type="button" onClick={adminLogout}
            className="flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-white/80 transition hover:bg-white/20">
            <LogOut size={12} /> Salir
          </button>
        </div>
      )}
      <Suspense fallback={null}>
        {paletteOpen && (
          <CommandPalette
            commands={COMMANDS}
            onRun={runCommand}
            onClose={closePalette}
          />
        )}
      </Suspense>
    </>
  );
}

export default App;
