import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, ArrowLeft, Search, X } from 'lucide-react';
import {
  moveCategories, moveCategoryNames, movesByCategory, TYPE_ES,
} from '../data/moveCatalog';
import { safeTop } from '../utils/safeArea';

const PAGE_SIZE = 100;

const normalize = (value) => String(value || '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase();

// Índice por categoría: permite buscar sin acentos por nombre, clave (MT1…)
// y tipo sin recorrer el catálogo completo en cada pulsación.
const MOVE_INDEX = Object.fromEntries(
  moveCategories.map((category) => [
    category,
    (movesByCategory[category] || []).map((move) => ({
      move,
      haystack: normalize([
        move.name,
        move.id,
        TYPE_ES[move.type] || move.type,
      ].join(' ')),
    })),
  ]),
);

const MovesView = ({ onBack, onOpenMove, viewState = {}, onViewStateChange }) => {
  const [selectedCategory, setSelectedCategory] = useState(viewState.selectedCategory || 'MT');
  const [query, setQuery] = useState(viewState.query || '');
  const [visibleCount, setVisibleCount] = useState(viewState.visibleCount || PAGE_SIZE);
  const stateRef = useRef({});
  stateRef.current = { selectedCategory, query, visibleCount };
  useEffect(() => {
    window.scrollTo(0, Number(viewState.scrollY) || 0);
    let timer;
    const saveScroll = () => { window.clearTimeout(timer); timer = window.setTimeout(() => onViewStateChange?.({ ...stateRef.current, scrollY: window.scrollY }), 100); };
    window.addEventListener('scroll', saveScroll, { passive: true });
    return () => { window.removeEventListener('scroll', saveScroll); window.clearTimeout(timer); };
  }, []);
  useEffect(() => { onViewStateChange?.({ selectedCategory, query, visibleCount }); }, [selectedCategory, query, visibleCount, onViewStateChange]);
  const deferredQuery = useDeferredValue(query);

  const currentMoves = useMemo(() => {
    const q = normalize(deferredQuery.trim());
    const entries = MOVE_INDEX[selectedCategory] || [];
    if (!q) return entries.map(({ move }) => move);
    return entries.filter(({ haystack }) => haystack.includes(q)).map(({ move }) => move);
  }, [selectedCategory, deferredQuery]);

  const shown = currentMoves.slice(0, visibleCount);
  const openMove = (move) => {
    onViewStateChange?.({ ...stateRef.current, scrollY: window.scrollY });
    onOpenMove(move);
  };
  const hasQuery = Boolean(query.trim());

  const changeCategory = (category) => {
    setSelectedCategory(category);
    setVisibleCount(PAGE_SIZE);
  };

  const changeQuery = (event) => {
    setQuery(event.target.value);
    setVisibleCount(PAGE_SIZE);
  };

  const clearQuery = () => {
    setQuery('');
    setVisibleCount(PAGE_SIZE);
  };

  return (
    <div className="min-h-screen app-screen safe-bottom">
      <div className="container mx-auto px-4 pb-8 max-w-6xl" style={safeTop(32)}>
        {/* Header MÁS COMPACTO */}
        <div className="flex items-center gap-3 mb-5">
          <button
            onClick={onBack}
            aria-label="Volver"
            style={{
              backgroundColor: 'var(--surface-2)',
              color: 'var(--text)',
              borderColor: 'var(--border-strong)'
            }}
            className="h-9 w-9 rounded-xl glass-effect flex items-center justify-center ring-1 hover:opacity-80 transition active:scale-95"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <h1 className="text-xl font-bold tracking-[-0.03em]" style={{ color: 'var(--text)' }}>Movimientos</h1>
            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Base de datos completa</p>
          </div>
        </div>

        {/* Buscador */}
        <div className="cyber-panel mb-6 flex items-center gap-3 px-4 py-3">
          <Search size={18} className="shrink-0 text-[var(--crimson)]" aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={changeQuery}
            placeholder="Buscar movimiento, tipo o ID…"
            aria-label="Buscar movimientos"
            className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder:text-white/40 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={clearQuery}
              aria-label="Limpiar búsqueda"
              className="shrink-0 h-7 w-7 rounded-lg bg-white/10 flex items-center justify-center text-white/70 transition hover:bg-white/20 hover:text-white active:scale-95"
            >
              <X size={15} />
            </button>
          )}
        </div>

        {/* Category Tabs MÁS COMPACTAS */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-2 mb-5">
          {moveCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => changeCategory(cat)}
              className={`cyber-panel cyber-panel--interactive p-2.5 text-left ${
                selectedCategory === cat
                  ? 'cyber-panel--active text-[var(--crimson)]'
                  : 'hover:opacity-80'
              }`}
              style={selectedCategory !== cat ? { color: 'var(--text-muted)' } : {}}
            >
              <div className="text-[11px] font-bold uppercase tracking-[0.06em]">{moveCategoryNames[cat]}</div>
              <div className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] opacity-50">
                {MOVE_INDEX[cat].length} {MOVE_INDEX[cat].length === 1 ? 'mov' : 'movs'}
              </div>
            </button>
          ))}
        </div>

        {/* Moves List */}
        <div className="cyber-panel p-6">
          <div className="mb-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/45 tabular-nums">
            Mostrando {shown.length} de {currentMoves.length} {hasQuery ? 'resultados' : 'movimientos'}
          </div>
          {currentMoves.length === 0 ? (
            <div className="py-12 text-center">
              <div className="mb-3 text-4xl" aria-hidden="true">🔍</div>
              <div className="text-white/60">No se encontraron movimientos</div>
              {hasQuery && (
                <button
                  type="button"
                  onClick={clearQuery}
                  className="cyber-panel cyber-panel--interactive mt-4 px-3 py-2 text-xs font-semibold text-white/80"
                >
                  Limpiar búsqueda
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="space-y-2">
                {shown.map((move) => {
                  const typeLabel = TYPE_ES[move.type] || move.type;
                  return (
                    <button
                      key={move.internalId ?? move.id}
                      type="button"
                      onClick={() => openMove(move)}
                      className="glass-effect deferred-card w-full rounded-xl p-4 flex items-center justify-between hover:bg-white/5 active:scale-[0.99] transition-all text-left"
                      style={{ '--deferred-height': '78px' }}
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-16 text-left">
                          <span className="text-sm font-bold text-[var(--crimson)]">{move.id}</span>
                        </div>
                        <div className="text-left">
                          <div className="font-semibold text-white">{move.name}</div>
                          {(typeLabel || move.ppCost > 0) && (
                            <div className="text-xs text-white/60">
                              {[typeLabel, move.ppCost > 0 ? `${move.ppCost} PP` : ''].filter(Boolean).join(' · ')}
                            </div>
                          )}
                        </div>
                      </div>
                      <ChevronRight size={20} className="text-white/60 shrink-0" />
                    </button>
                  );
                })}
              </div>

              {visibleCount < currentMoves.length && (
                <button
                  type="button"
                  onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
                  className="cyber-panel cyber-panel--interactive mt-4 w-full py-2.5 text-[11px] font-bold text-white/70"
                >
                  Mostrar {Math.min(PAGE_SIZE, currentMoves.length - visibleCount)} movimientos más
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default MovesView;
