import React, { useDeferredValue, useMemo, useState } from 'react';
import { ArrowLeft, Check, LocateFixed, Search, Sparkles } from 'lucide-react';
import { zygardeCells, zygardeCellStats } from '../data/zygardeCells';
import { safeTop } from '../utils/safeArea';
import { loadCollectedCells, saveCollectedCells } from '../utils/zygardeProgressStorage';

const normalize = (text) => String(text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export default function ZygardeCellsView({ onBack }) {
  const [query, setQuery] = useState('');
  const [collected, setCollected] = useState(loadCollectedCells);
  const deferredQuery = useDeferredValue(query);
  const results = useMemo(() => {
    const term = normalize(deferredQuery.trim());
    if (!term) return zygardeCells;
    const orderNumber = term.replace(/^#\s*/, '');
    if (/^\d+$/.test(orderNumber)) {
      return zygardeCells.filter((cell) => String(cell.guideOrder) === orderNumber);
    }
    return zygardeCells.filter((cell) => normalize(`${cell.zone} ${cell.detail}`).includes(term));
  }, [deferredQuery]);

  const toggleCollected = (order) => {
    const next = new Set(collected);
    if (next.has(order)) next.delete(order);
    else next.add(order);
    setCollected(saveCollectedCells(next));
  };

  return (
    <main className="app-screen safe-bottom min-h-screen">
      <div className="mx-auto max-w-3xl px-4 pb-10" style={safeTop(22)}>
        <header className="mb-5 flex items-center gap-3">
          <button type="button" onClick={onBack} aria-label="Volver" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl glass-effect transition hover:bg-white/10 active:scale-95">
            <ArrowLeft size={20} />
          </button>
          <div className="min-w-0">
            <h1 className="text-xl font-semibold tracking-[-0.03em] text-white sm:text-2xl">Células de Zygarde</h1>
            <p className="mt-0.5 text-xs text-white/55">Gran Isla Estelar · {collected.size}/{zygardeCellStats.total} recogidas</p>
          </div>
        </header>

        <div className="mb-4 flex items-start gap-2 rounded-2xl border border-emerald-300/15 bg-emerald-300/[0.06] p-3 text-xs leading-relaxed text-emerald-100/80">
          <Sparkles size={15} className="mt-0.5 shrink-0 text-emerald-300" />
          El número identifica la ubicación en esta guía, del 1 al 166. Busca por número o por el nombre del lugar. Gran Ojo ayuda a detectar las células cuando estás cerca.
        </div>

        <label className="relative mb-4 block">
          <Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/45" />
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar número (1–166) o lugar…" className="h-12 w-full rounded-2xl border border-white/10 bg-[var(--surface)] pl-11 pr-4 text-sm text-white placeholder-white/40 focus:border-emerald-300/40 focus:outline-none focus:ring-2 focus:ring-emerald-400/30" />
        </label>

        <p className="mb-3 text-[11px] text-white/45">{results.length} ubicaciones · {zygardeCellStats.total - collected.size} pendientes</p>
        <ol className="divide-y divide-white/[0.07] overflow-hidden rounded-2xl border border-white/[0.08] bg-[var(--surface)]">
          {results.map((cell) => (
            <li key={`${cell.guideOrder}-${cell.cellId}`} className="flex gap-3 px-3.5 py-3.5 sm:px-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-300/10 text-[11px] font-bold tabular-nums text-emerald-200 ring-1 ring-emerald-300/20">{cell.guideOrder}</span>
              <div className="min-w-0 flex-1">
                <h2 className="text-[13px] font-semibold text-white">{cell.zone}</h2>
                <p className="mt-1 text-xs leading-relaxed text-white/60">{cell.detail}</p>
              </div>
              <button
                type="button"
                onClick={() => toggleCollected(cell.guideOrder)}
                aria-pressed={collected.has(cell.guideOrder)}
                aria-label={`${collected.has(cell.guideOrder) ? 'Desmarcar' : 'Marcar'} célula ${cell.guideOrder} ${collected.has(cell.guideOrder) ? 'como pendiente' : 'como recogida'}`}
                title={collected.has(cell.guideOrder) ? 'Marcar como pendiente' : 'Marcar como recogida'}
                className={`flex h-10 w-10 shrink-0 items-center justify-center self-center rounded-xl border transition active:scale-95 ${collected.has(cell.guideOrder) ? 'border-emerald-300/40 bg-emerald-400/20 text-emerald-200' : 'border-white/10 bg-white/[0.04] text-white/40 hover:border-emerald-300/30 hover:text-emerald-200'}`}
              >
                {collected.has(cell.guideOrder) ? <Check size={18} strokeWidth={2.5} /> : <span className="h-4 w-4 rounded-full border-2 border-current" />}
              </button>
              <LocateFixed size={15} className="mt-1 shrink-0 text-emerald-300/60" aria-hidden="true" />
            </li>
          ))}
          {!results.length && <li className="px-4 py-12 text-center text-sm text-white/55">No hay células que coincidan con esa búsqueda.</li>}
        </ol>
        <p className="mt-4 text-[10px] leading-relaxed text-white/35">Fuente: {zygardeCellStats.source}. Las descripciones indican puntos de referencia; los mapas con coordenadas se podrán añadir cuando estén disponibles los mapas originales del juego.</p>
      </div>
    </main>
  );
}
