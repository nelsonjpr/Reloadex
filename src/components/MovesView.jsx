import React, { useDeferredValue, useMemo, useState } from 'react';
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

const MovesView = ({ onBack, onOpenMove }) => {
  const [selectedCategory, setSelectedCategory] = useState('MT');
  const [query, setQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const deferredQuery = useDeferredValue(query);

  const currentMoves = useMemo(() => {
    const q = normalize(deferredQuery.trim());
    const entries = MOVE_INDEX[selectedCategory] || [];
    if (!q) return entries.map(({ move }) => move);
    return entries.filter(({ haystack }) => haystack.includes(q)).map(({ move }) => move);
  }, [selectedCategory, deferredQuery]);

  const shown = currentMoves.slice(0, visibleCount);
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
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <button
            onClick={onBack}
            aria-label="Volver"
            className="w-10 h-10 rounded-full glass-effect flex items-center justify-center text-white hover:bg-white/10 transition-colors"
          >
            <ArrowLeft size={20} />
          </button>
          <div>
            <h1 className="text-4xl font-bold text-white mb-2">Movimientos</h1>
            <p className="text-white/60">Base de datos completa de movimientos</p>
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

        {/* Category Tabs */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3 mb-8">
          {moveCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => changeCategory(cat)}
              className={`cyber-panel cyber-panel--interactive p-4 text-left ${
                selectedCategory === cat
                  ? 'cyber-panel--active text-[var(--crimson)]'
                  : 'text-white/70 hover:text-white'
              }`}
            >
              <div className="text-sm font-bold uppercase tracking-[0.06em]">{moveCategoryNames[cat]}</div>
              <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/40">
                {MOVE_INDEX[cat].length} {MOVE_INDEX[cat].length === 1 ? 'movimiento' : 'movimientos'}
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
                      onClick={() => onOpenMove(move)}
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
