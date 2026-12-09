import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search, Filter, X, ChevronUp, ChevronLeft, ChevronRight as ChevronRightIcon,
  Sparkles, Heart, Volume2, Pencil,
} from 'lucide-react';
import { isEditMode } from '../api/auth';
import { loadFavorites, toggleFavoriteId, FAVORITES_EVENT } from '../utils/favoritesStorage';
import { loadPokemonIndex } from '../utils/pokemonLoader';
import { normalizeGeneration } from '../data/pokemon';
import LoadingSpinner from './LoadingSpinner';
import {
  spriteUrl, spriteFallbacks, cryUrl, cryFallbacks,
  typeColor, typeName, typeIcon,
} from '../utils/sprites';
import TypeFilter from './TypeFilter';
import GenerationFilter, { generations } from './GenerationFilter';
import { safeBottom, safeTop } from '../utils/safeArea';

// =============================================================
// Reloadex — Pokédex profesional (Pokémon Reloaded)
// =============================================================
const PAGE_SIZES = [30, 60, 120, 1000000];
const STARTER_ORDER_BY_GENERATION = new Map(
  generations.map(({ id, starters }) => [id, new Map(starters.map((pokemonId, index) => [pokemonId, index]))]),
);

// Lista virtual: la tarjeta mide 124 px y hay 12 px de separación. Solo se
// montan las filas visibles (±4 de margen), aunque «Todos» tenga 1.561 Pokémon.
const ROW_HEIGHT = 124;
const ROW_GAP = 12;
const ROW_STRIDE = ROW_HEIGHT + ROW_GAP;
const OVERSCAN = 4;

function PaginationControls({ safePage, totalPages, onPrev, onNext, pageSize, onPageSize, showSize }) {
  return (
    <div className="flex items-center justify-center gap-2">
      <button
        type="button"
        disabled={safePage <= 1}
        onClick={onPrev}
        aria-label="Página anterior"
        className="h-8 w-8 rounded-xl glass-effect flex items-center justify-center disabled:opacity-30 active:scale-95 transition"
      >
        <ChevronLeft size={16} />
      </button>
      <span className="text-[11px] tabular-nums text-white/70">Pág. {safePage}/{totalPages}</span>
      <button
        type="button"
        disabled={safePage >= totalPages}
        onClick={onNext}
        aria-label="Página siguiente"
        className="h-8 w-8 rounded-xl glass-effect flex items-center justify-center disabled:opacity-30 active:scale-95 transition"
      >
        <ChevronRightIcon size={16} />
      </button>
      {showSize && (
        <select
          value={String(pageSize)}
          onChange={(e) => onPageSize(Number(e.target.value))}
          aria-label="Pokémon por página"
          className="h-8 px-2 rounded-xl text-[10px] glass-effect text-white focus:outline-none ml-2"
        >
          {PAGE_SIZES.map((n) => (
            <option key={n} value={n} className="bg-[var(--surface)] text-white">
              {n >= 1000000 ? 'Todos' : `${n}`}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

// Índice precalculado una sola vez: evita ~6.000 toLowerCase() por pulsación
// y hace que ordenar por nombre no use Intl.Collator en cada comparación.
const buildSearchIndex = (data) => data.map((p) => {
  const name = (p.name || '').toLowerCase();
  return {
    id: String(p.id),
    idNum: Number(p.id),
    name,
    displayName: (p.displayName || '').toLowerCase(),
    baseFormName: (p.baseFormName || '').toLowerCase(),
    bst: bst(p),
  };
});

// Almacenar scroll y estado de Pokédex para restaurar al volver
const POKEDEX_STATE_KEY = 'reloadex.pokedex.state';

const savePokedexState = (scrollY, state) => {
  try {
    sessionStorage.setItem(POKEDEX_STATE_KEY, JSON.stringify({ scrollY, ...state }));
  } catch { /* noop */ }
};

const loadPokedexState = () => {
  try {
    const saved = sessionStorage.getItem(POKEDEX_STATE_KEY);
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
};

const clearPokedexState = () => {
  try {
    sessionStorage.removeItem(POKEDEX_STATE_KEY);
  } catch { /* noop */ }
};

export default function Pokedex({ onBack, onSelect }) {
  const [pokemonData, setPokemonData] = useState([]);
  const SEARCH_INDEX = useMemo(() => buildSearchIndex(pokemonData), [pokemonData]);
  const [loading, setLoading] = useState(true);
  const shouldRestoreScroll = React.useRef(false);
  const preserveStateOnUnmount = React.useRef(false);

  useEffect(() => {
    loadPokemonIndex().then(data => {
      setPokemonData(data);
      setLoading(false);
    }).catch(error => {
      console.error('Error loading pokemon:', error);
      setLoading(false);
    });
  }, []);

  // Intentar restaurar estado guardado al montar
  const savedState = React.useMemo(() => loadPokedexState(), []);
  
  const [searchTerm, setSearchTerm] = useState(savedState?.searchTerm || '');
  // La respuesta del input va primero; el filtrado pesado se aplaza.
  const deferredSearch = useDeferredValue(searchTerm);
  const [selectedTypes, setSelectedTypes] = useState(savedState?.selectedTypes || []);
  const [selectedGeneration, setSelectedGeneration] = useState(savedState?.selectedGeneration || null);
  const [showTypeFilter, setShowTypeFilter] = useState(false);
  const [showGenFilter, setShowGenFilter] = useState(false);
  const [sort, setSort] = useState(savedState?.sort || 'id-asc');
  const [formFilter, setFormFilter] = useState(savedState?.formFilter || 'all'); // all | base | mega | forme
  const [pageSize, setPageSize] = useState(savedState?.pageSize || 30);
  const [page, setPage] = useState(savedState?.page || 1);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [favorites, setFavorites] = useState(loadFavorites);
  const [favoritesOnly, setFavoritesOnly] = useState(savedState?.favoritesOnly || false);
  const listRef = React.useRef(null);
  const scrollFrame = React.useRef(0);
  const firstPageRender = React.useRef(true);
  const [range, setRange] = useState({ start: 0, end: 24 });

  // Marcar que debemos restaurar scroll después de que se renderice el contenido
  useEffect(() => {
    if (savedState?.scrollY != null && !loading) {
      shouldRestoreScroll.current = true;
    }
  }, [savedState, loading]);

  const toggleType = (type) => {
    setSelectedTypes((prev) => {
      if (prev.includes(type)) return prev.filter((t) => t !== type);
      if (prev.length >= 2) return [prev[1], type];
      return [...prev, type];
    });
  };

  React.useEffect(() => {
    const syncFavorites = (event) => {
      if (Array.isArray(event.detail?.ids)) setFavorites(new Set(event.detail.ids));
    };
    window.addEventListener(FAVORITES_EVENT, syncFavorites);
    return () => window.removeEventListener(FAVORITES_EVENT, syncFavorites);
  }, []);

  const previousPageFilters = React.useRef({
    search: deferredSearch,
    types: selectedTypes,
    generation: selectedGeneration,
    sort,
    form: formFilter,
    pageSize,
    favoritesOnly,
  });
  React.useEffect(() => {
    const previous = previousPageFilters.current;
    const changed = previous.search !== deferredSearch
      || previous.types !== selectedTypes
      || previous.generation !== selectedGeneration
      || previous.sort !== sort
      || previous.form !== formFilter
      || previous.pageSize !== pageSize
      || previous.favoritesOnly !== favoritesOnly;
    previousPageFilters.current = {
      search: deferredSearch,
      types: selectedTypes,
      generation: selectedGeneration,
      sort,
      form: formFilter,
      pageSize,
      favoritesOnly,
    };
    if (changed) setPage(1);
  }, [deferredSearch, selectedTypes, selectedGeneration, sort, formFilter, pageSize, favoritesOnly]);

  const filtered = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    const indices = [];
    for (let i = 0; i < pokemonData.length; i += 1) {
      const p = pokemonData[i];
      if (selectedTypes.length && !selectedTypes.every((type) => p.types.includes(type))) continue;
      if (selectedGeneration && normalizeGeneration(p.generation) !== selectedGeneration) continue;
      if (formFilter !== 'all' && (p.form || 'base') !== formFilter) continue;
      if (favoritesOnly && !favorites.has(Number(p.id))) continue;
      if (q) {
        const s = SEARCH_INDEX[i];
        if (!s.name.includes(q) && !s.displayName.includes(q) && !s.baseFormName.includes(q)) continue;
      }
      indices.push(i);
    }
    const byName = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
    indices.sort((ia, ib) => {
      const a = SEARCH_INDEX[ia];
      const b = SEARCH_INDEX[ib];
      // En el orden predeterminado, cada generación comienza con sus tres
      // iniciales (planta, fuego y agua), aunque Reloaded use IDs distintos
      // al orden de la Pokédex nacional.
      if (selectedGeneration && sort === 'id-asc') {
        const starterOrder = STARTER_ORDER_BY_GENERATION.get(selectedGeneration);
        const rankA = starterOrder?.get(a.idNum) ?? Number.POSITIVE_INFINITY;
        const rankB = starterOrder?.get(b.idNum) ?? Number.POSITIVE_INFINITY;
        if (rankA !== rankB) return rankA - rankB;
      }
      switch (sort) {
        case 'id-desc': return b.idNum - a.idNum;
        case 'name-asc': return byName(a.name, b.name);
        case 'name-desc': return byName(b.name, a.name);
        case 'bst-desc': return b.bst - a.bst;
        case 'id-asc':
        default: return a.idNum - b.idNum;
      }
    });
    return indices.map((i) => pokemonData[i]);
  }, [pokemonData, SEARCH_INDEX, deferredSearch, selectedTypes, selectedGeneration, sort, formFilter, favoritesOnly, favorites]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  // Con 30 o 60 tarjetas el DOM es pequeño: se pintan todas en flujo normal y
  // la paginación queda justo debajo de la última. La virtualización solo se
  // usa en páginas grandes (120 o «Todos») para no montar 1.561 tarjetas.
  const virtualized = pageItems.length > 60;

  // Restaurar scroll después del render, solo cuando volvemos desde detalle
  useEffect(() => {
    if (shouldRestoreScroll.current && savedState?.scrollY != null && !loading && pageItems.length > 0) {
      // Usar setTimeout para asegurar que el DOM está completamente renderizado
      const timer = setTimeout(() => {
        window.scrollTo({ top: savedState.scrollY, behavior: 'instant' });
        shouldRestoreScroll.current = false;
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [savedState, loading, pageItems.length]);

  // Recalcula qué filas tocan la pantalla. Se llama al hacer scroll, al rotar
  // el móvil y al cambiar de filtro/página; el DOM nunca pasa de ~20 tarjetas.
  const updateRange = React.useCallback(() => {
    const el = listRef.current;
    if (!el || !virtualized) return;
    const listTop = el.getBoundingClientRect().top + window.scrollY;
    const first = Math.max(0, Math.floor((window.scrollY - listTop) / ROW_STRIDE));
    const count = Math.ceil(window.innerHeight / ROW_STRIDE) + OVERSCAN * 2;
    const start = Math.max(0, first - OVERSCAN);
    const end = Math.min(pageItems.length, start + count);
    setRange((prev) => (prev.start === start && prev.end === end ? prev : { start, end }));
  }, [pageItems.length, virtualized]);

  React.useEffect(() => {
    const onScroll = () => {
      if (scrollFrame.current) return;
      scrollFrame.current = window.requestAnimationFrame(() => {
        scrollFrame.current = 0;
        // Primero se lee el layout (updateRange) y después se programa React;
        // hacerlo al revés puede forzar un reflow dentro del propio frame.
        updateRange();
        setShowScrollTop((visible) => {
          const next = window.scrollY > 400;
          return visible === next ? visible : next;
        });
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (scrollFrame.current) window.cancelAnimationFrame(scrollFrame.current);
    };
  }, [updateRange]);

  // Al cambiar de página se vuelve al principio de la lista: así el control
  // superior es útil y no aparece uno en mitad de un scroll largo.
  React.useEffect(() => {
    if (loading) return;
    if (firstPageRender.current) {
      firstPageRender.current = false;
      return;
    }
    // Ir al inicio de la página para ver el primer Pokémon
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [safePage, loading]);

  const activeFilters = selectedTypes.length + (selectedGeneration ? 1 : 0) + (formFilter !== 'all' ? 1 : 0) + (favoritesOnly ? 1 : 0);
  const startIndex = Math.min(range.start, Math.max(0, pageItems.length - 1));
  const rendered = virtualized ? pageItems.slice(startIndex, Math.max(range.end, startIndex)) : pageItems;

  const toggleFavorite = (id) => {
    toggleFavoriteId(id);
  };

  // Guardar estado actual antes de abrir un Pokémon
  const handleSelectPokemon = (pokemon) => {
    const currentState = {
      scrollY: window.scrollY,
      searchTerm,
      selectedTypes,
      selectedGeneration,
      sort,
      formFilter,
      pageSize,
      page,
      favoritesOnly,
    };
    savePokedexState(currentState.scrollY, currentState);
    preserveStateOnUnmount.current = Boolean(onSelect);
    if (onSelect) onSelect(pokemon);
  };

  // Limpiar estado guardado cuando se cierra la Pokédex completamente
  useEffect(() => {
    return () => {
      // Al abrir una ficha se desmonta la lista, pero su estado debe sobrevivir
      // para restaurarse al volver.
      if (!preserveStateOnUnmount.current) {
        clearPokedexState();
      }
    };
  }, []);

  if (loading) {
    return <LoadingSpinner message="Cargando Pokédex..." />;
  }

  return (
    <div className="min-h-screen app-screen safe-bottom">
      {/* Header sticky: MÁS COMPACTO */}
      <header className="sticky top-0 z-50 border-b border-white/[0.06] bg-[var(--app-bg)] shadow-[0_16px_36px_-24px_rgba(3,10,26,0.95)]" style={safeTop(12)}>
        <div className="mx-auto max-w-3xl px-3 pb-2">
          {/* Logo y back más pequeños */}
          <div className="flex items-center gap-2 mb-2">
            {onBack && (
              <button onClick={onBack} aria-label="Volver"
                className="h-9 w-9 rounded-xl glass-effect flex items-center justify-center hover:bg-white/10 active:scale-95 transition">
                <ChevronLeft size={18} />
              </button>
            )}
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <img src="/logo-ui.png?v=2" alt="Reloadex" className="h-7 w-7 rounded-lg object-cover ring-1 ring-white/15" />
              <div className="min-w-0">
                <h1 className="truncate text-base font-semibold tracking-[-0.035em]">Pokédex</h1>
              </div>
            </div>
            <span className="text-[10px] text-white/50 tabular-nums hidden sm:inline">{filtered.length}</span>
          </div>

          {/* Buscador más pequeño */}
          <div className="relative mb-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-white/50" size={16} />
            <input
              type="search"
              inputMode="search"
              autoCapitalize="none"
              autoCorrect="off"
              placeholder="Nombre o número…"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full h-10 pl-10 pr-10 rounded-xl bg-[var(--surface)] border border-white/10 text-sm text-white placeholder-white/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] focus:outline-none focus:ring-2 focus:ring-sky-400/60 focus:border-sky-400/40 transition"
            />
            {searchTerm && (
              <button onClick={() => setSearchTerm('')} aria-label="Limpiar búsqueda"
                className="absolute right-2 top-1/2 -translate-y-1/2 h-7 w-7 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20">
                <X size={14} />
              </button>
            )}
          </div>

          {/* Barra de filtros más compacta */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              onClick={() => setFavoritesOnly((v) => !v)}
              aria-pressed={favoritesOnly}
              className={`shrink-0 h-8 px-2.5 rounded-xl border text-[10px] font-semibold flex items-center gap-1 transition ${favoritesOnly ? 'bg-rose-500/90 border-rose-300/40 text-white shadow-[0_6px_18px_rgba(244,63,94,0.30)]' : 'bg-[var(--surface)] border-white/10 text-white/80 hover:bg-white/10'}`}
            >
              <Heart size={12} fill={favoritesOnly ? 'currentColor' : 'none'} />
              <span className="hidden sm:inline">Favoritos</span>
              {favorites.size > 0 && <span className="sm:hidden">{favorites.size}</span>}
            </button>
            <button onClick={() => setShowTypeFilter(true)}
              className={`shrink-0 h-8 px-2.5 rounded-xl border text-[10px] font-semibold flex items-center gap-1 transition ${selectedTypes.length ? 'bg-sky-500/90 border-sky-300/40 text-white shadow-[0_6px_18px_rgba(56,189,248,0.28)]' : 'bg-[var(--surface)] border-white/10 text-white/80 hover:bg-white/10'}`}>
              <Filter size={12} /> {selectedTypes.length ? selectedTypes.map(typeName).join('+') : 'Tipo'}
            </button>
            <button onClick={() => setShowGenFilter(true)}
              className={`shrink-0 h-8 px-2.5 rounded-xl border text-[10px] font-semibold flex items-center gap-1 transition ${selectedGeneration ? 'bg-sky-500/90 border-sky-300/40 text-white shadow-[0_6px_18px_rgba(56,189,248,0.28)]' : 'bg-[var(--surface)] border-white/10 text-white/80 hover:bg-white/10'}`}>
              Gen {selectedGeneration || 'Todas'}
            </button>
            <select value={formFilter} onChange={(e) => setFormFilter(e.target.value)} aria-label="Forma"
              className="shrink-0 h-8 px-2 rounded-xl border border-white/10 bg-[var(--surface)] text-[10px] font-semibold text-white [color-scheme:dark] focus:outline-none focus:ring-2 focus:ring-sky-400/50">
              <option value="all">Todas</option>
              <option value="base">Base</option>
              <option value="mega">Mega</option>
              <option value="forme">Formas</option>
            </select>
            <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Ordenar"
              className="shrink-0 h-8 px-2 rounded-xl border border-white/10 bg-[var(--surface)] text-[10px] font-semibold text-white [color-scheme:dark] focus:outline-none focus:ring-2 focus:ring-sky-400/50">
              <option value="id-asc">ID ↑</option>
              <option value="id-desc">ID ↓</option>
              <option value="name-asc">A-Z</option>
              <option value="name-desc">Z-A</option>
              <option value="bst-desc">Stats ↓</option>
            </select>
          </div>

          {activeFilters > 0 && (
            <button onClick={() => { setSelectedTypes([]); setSelectedGeneration(null); setFormFilter('all'); setFavoritesOnly(false); }}
              className="mt-1.5 text-[10px] text-sky-300 hover:text-sky-200 underline">Limpiar {activeFilters} filtros</button>
          )}
        </div>
      </header>

      {/* Paginación superior MÁS PEQUEÑA */}
      {filtered.length > pageSize && (
        <div className="mx-auto max-w-3xl px-3 pt-2">
          <PaginationControls
            safePage={safePage}
            totalPages={totalPages}
            onPrev={() => setPage((p) => Math.max(1, p - 1))}
            onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
            pageSize={pageSize}
            onPageSize={setPageSize}
            showSize={false}
          />
        </div>
      )}

      {/* Lista: se separa del header sticky para que la primera tarjeta quede visible */}
      <main className="mx-auto max-w-3xl px-3 pt-3 pb-5">
        <div
          ref={listRef}
          className="relative w-full pt-1"
          style={virtualized ? { height: pageItems.length * ROW_STRIDE + 4 } : undefined}
        >
          {rendered.map((pokemon, i) => {
            const index = virtualized ? startIndex + i : i;
            return (
              <div
                key={pokemon.id}
                className={virtualized ? 'absolute inset-x-0' : 'w-full'}
                style={virtualized
                  ? { top: index * ROW_STRIDE + 4, height: ROW_HEIGHT }
                  : { height: ROW_HEIGHT, marginBottom: index === pageItems.length - 1 ? 0 : ROW_GAP }}
              >
                <PokemonRow
                  pokemon={pokemon}
                  isFavorite={favorites.has(Number(pokemon.id))}
                  onToggleFavorite={() => toggleFavorite(Number(pokemon.id))}
                  onClick={() => handleSelectPokemon(pokemon)}
                />
              </div>
            );
          })}
        </div>

        {filtered.length === 0 && (
          <div className="text-center py-20">
            <div className="text-6xl mb-4">🔍</div>
            <div className="text-white/60">No se encontraron Pokémon</div>
          </div>
        )}

        {/* Paginación inferior: queda pegada a la última tarjeta */}
        {filtered.length > pageSize && (
          <div className="mt-6">
            <PaginationControls
              safePage={safePage}
              totalPages={totalPages}
              onPrev={() => setPage((p) => Math.max(1, p - 1))}
              onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
              pageSize={pageSize}
              onPageSize={setPageSize}
              showSize
            />
          </div>
        )}

        {/* Filtros (hojas) */}
        <AnimatePresence>
          {showTypeFilter && (
            <Sheet title="Filtrar por tipo" onClose={() => setShowTypeFilter(false)} compact wide>
              <TypeFilter
                selectedTypes={selectedTypes}
                onToggleType={toggleType}
                onClear={() => setSelectedTypes([])}
                onDone={() => setShowTypeFilter(false)}
              />
            </Sheet>
          )}
          {showGenFilter && (
            <Sheet title="Filtrar por generación" onClose={() => setShowGenFilter(false)} wide>
              <GenerationFilter selectedGeneration={selectedGeneration} onSelectGeneration={(g) => { setSelectedGeneration(g); setShowGenFilter(false); }} />
            </Sheet>
          )}
        </AnimatePresence>
      </main>

      {/* Scroll top */}
      <AnimatePresence>
        {showScrollTop && (
          <motion.button initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }}
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="fixed bottom-6 right-6 z-[60] h-[52px] w-[52px] rounded-2xl bg-gradient-to-br from-sky-400 to-indigo-500 flex items-center justify-center active:scale-90 text-white"
            style={{
              bottom: 'calc(max(env(safe-area-inset-bottom, 0px), var(--safe-area-inset-bottom, 0px)) + 24px)',
              boxShadow: '0 14px 34px -12px rgba(56,189,248,0.75), inset 0 1px 0 rgba(255,255,255,0.25)',
            }}
            aria-label="Subir">
            <ChevronUp size={26} />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}

function bst(p) {
  const s = p.stats || {};
  return (s.hp || 0) + (s.attack || 0) + (s.defense || 0) + (s.spAttack || 0) + (s.spDefense || 0) + (s.speed || 0);
}

const PokemonRow = React.memo(function PokemonRow({ pokemon, isFavorite, onToggleFavorite, onClick }) {
  const editMode = isEditMode();
  const [shiny, setShiny] = useState(false);
  const [playing, setPlaying] = useState(false);
  const fallbackIndex = React.useRef(0);

  const imgSrc = spriteUrl(pokemon.id, shiny, pokemon.sprite?.shinyFile);
  const fallbacks = spriteFallbacks(pokemon.id, shiny, pokemon.sprite?.shinyFile);
  const hasCry = !!(pokemon.sprite?.cry || pokemon.sprite?.cryFile);

  React.useEffect(() => { fallbackIndex.current = 0; }, [pokemon.id, shiny]);

  const onImgError = (e) => {
    const next = fallbacks[fallbackIndex.current++];
    if (next) e.target.src = next;
    else e.target.style.visibility = 'hidden';
  };

  const playCry = async (e) => {
    e.stopPropagation();
    const urls = [...new Set([
      ...(pokemon.sprite?.cryFile ? [`/cries/${pokemon.sprite.cryFile}`] : []),
      cryUrl(pokemon.id),
      ...cryFallbacks(pokemon.id),
    ].filter(Boolean))];
    for (const url of urls) {
      try {
        await new Audio(url).play();
        setPlaying(true);
        window.setTimeout(() => setPlaying(false), 600);
        return;
      } catch { /* se prueba la siguiente variante de nombre */ }
    }
  };

  const stop = (e) => e.stopPropagation();

  return (
    <div className="premium-card pokemon-card-compact group relative w-full overflow-hidden rounded-[28px] border border-white/[0.16]" style={{ height: 'var(--pokemon-card-height, 124px)' }}>
      <button
        type="button"
        onClick={onClick}
        aria-label={`Ver ${pokemon.name}`}
        className="absolute inset-0 z-10 rounded-[28px] focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
      />

      <div className="pointer-events-none relative z-20 flex items-center gap-3 p-3.5 sm:gap-4 sm:p-4">
        <div className="relative shrink-0">
          <div className="pokemon-sprite-compact relative flex h-20 w-20 items-center justify-center rounded-full border border-white/15 bg-[var(--surface-strong)] sm:h-[88px] sm:w-[88px]">
            <div className="absolute inset-[3px] rounded-full border border-white/15" />
            <img
              key={`${pokemon.id}-${shiny}`}
              src={imgSrc}
              alt={pokemon.name}
              className="sprite-img-compact h-full w-full origin-center scale-[1.28] object-contain pixelated"
              loading="lazy"
              onError={onImgError}
            />
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="truncate text-lg font-semibold leading-tight tracking-[-0.03em] drop-shadow-sm sm:text-xl" style={{ color: 'var(--text)' }}>
              {pokemon.name}
            </h2>
            {editMode && (
              <span title="Editar en la ficha" className="shrink-0 text-[#e9d5ff]/80">
                <Pencil size={12} />
              </span>
            )}
            {(pokemon.form === 'mega' || pokemon.form === 'forme') && (
              <span className="pill shrink-0 bg-white/20 px-2 py-0.5 text-[9px] uppercase text-white ring-1 ring-white/25">
                {pokemon.form === 'mega' ? 'Mega' : 'Forma'}
              </span>
            )}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {(pokemon.types || []).map((t) => (
              <span
                key={t}
                className="pill inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-medium uppercase ring-1"
                style={{
                  backgroundColor: 'var(--surface-2)',
                  color: 'var(--text)',
                  borderColor: 'var(--border-strong)'
                }}
              >
                <img src={typeIcon(t)} alt="" aria-hidden="true" loading="lazy" className="h-3.5 w-3.5 object-contain pixelated" />
                {typeName(t)}
              </span>
            ))}
          </div>
        </div>

        <div className="pointer-events-auto ml-auto flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={(e) => { stop(e); setShiny((v) => !v); }}
            aria-label={shiny ? `Ver sprite normal de ${pokemon.name}` : `Ver sprite shiny de ${pokemon.name}`}
            aria-pressed={shiny}
            title="Shiny"
            style={{
              backgroundColor: shiny ? 'rgb(253 224 71 / 0.95)' : 'var(--surface-2)',
              borderColor: shiny ? 'rgb(253 224 71 / 0.7)' : 'var(--border-strong)',
              color: shiny ? '#0f172a' : 'var(--text)',
              boxShadow: shiny ? '0 0 16px rgba(253,230,138,0.55)' : 'none'
            }}
            className="flex h-9 w-9 items-center justify-center rounded-full border transition active:scale-90 hover:opacity-80"
          >
            <Sparkles size={16} />
          </button>
          <button
            type="button"
            onClick={(e) => { stop(e); onToggleFavorite(); }}
            aria-label={isFavorite ? `Quitar ${pokemon.name} de favoritos` : `Añadir ${pokemon.name} a favoritos`}
            aria-pressed={isFavorite}
            title="Favorito"
            style={{
              backgroundColor: isFavorite ? 'rgb(244 63 94 / 0.95)' : 'var(--surface-2)',
              borderColor: isFavorite ? 'rgb(244 63 94 / 0.6)' : 'var(--border-strong)',
              color: isFavorite ? '#ffffff' : 'var(--text)',
              boxShadow: isFavorite ? '0 0 16px rgba(244,63,94,0.5)' : 'none'
            }}
            className="flex h-9 w-9 items-center justify-center rounded-full border transition active:scale-90 hover:opacity-80"
          >
            <Heart size={16} fill={isFavorite ? 'currentColor' : 'none'} />
          </button>
          {hasCry && (
            <button
              type="button"
              onClick={playCry}
              aria-label={`Escuchar grito de ${pokemon.name}`}
              title="Grito"
              style={{
                backgroundColor: playing ? 'var(--surface-hover)' : 'var(--surface-2)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text)',
                boxShadow: playing ? '0 0 16px rgba(56,189,248,0.35)' : 'none'
              }}
              className="flex h-9 w-9 items-center justify-center rounded-full border transition hover:opacity-80 active:scale-90"
            >
              <Volume2 size={16} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}, (prevProps, nextProps) => {
  // Solo re-renderiza si el ID del Pokémon o el estado de favorito cambió
  return prevProps.pokemon.id === nextProps.pokemon.id && 
         prevProps.isFavorite === nextProps.isFavorite;
});

function Sheet({ title, children, onClose, compact = false, wide = false }) {
  return (
    <motion.div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center"
      style={safeBottom(12)}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <div className="absolute inset-0 bg-black/60" />
      <motion.div className={`cyber-panel relative w-full ${wide ? 'sm:max-w-2xl' : 'sm:max-w-md'} max-h-[80vh] overflow-y-auto ${compact ? 'p-4' : 'p-5'}`}
        initial={{ y: 40 }} animate={{ y: 0 }} exit={{ y: 40 }} onClick={(e) => e.stopPropagation()}>
        <div className={`flex items-center justify-between ${compact ? 'mb-3' : 'mb-4'}`}>
          <h3 className="font-bold">{title}</h3>
          <button onClick={onClose} className="h-9 w-9 rounded-full bg-white/10 flex items-center justify-center" aria-label="Cerrar"><X size={18} /></button>
        </div>
        {children}
      </motion.div>
    </motion.div>
  );
}
