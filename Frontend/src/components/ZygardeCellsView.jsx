import React, { useDeferredValue, useMemo, useState } from 'react';
import { ArrowLeft, LocateFixed, Search, Sparkles } from 'lucide-react';
import { zygardeCells, zygardeCellStats } from '../data/zygardeCells';
import { safeTop } from '../utils/safeArea';

const normalize = (text) => String(text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export default function ZygardeCellsView({ onBack }) {
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const results = useMemo(() => {
    const term = normalize(deferredQuery.trim());
    if (!term) return zygardeCells;
    return zygardeCells.filter((cell) => normalize(`${cell.cellId} ${cell.zone} ${cell.detail}`).includes(term));
  }, [deferredQuery]);

  return (
    <main className="app-screen safe-bottom min-h-screen">
      <div className="mx-auto max-w-3xl px-4 pb-10" style={safeTop(22)}>
        <header className="mb-5 flex items-center gap-3">
          <button type="button" onClick={onBack} aria-label="Volver" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl glass-effect transition hover:bg-white/10 active:scale-95">
            <ArrowLeft size={20} />
          </button>
          <div className="min-w-0">
            <h1 className="text-xl font-semibold tracking-[-0.03em] text-white sm:text-2xl">Células de Zygarde</h1>
            <p className="mt-0.5 text-xs text-white/55">Gran Isla Estelar · {zygardeCellStats.total} ubicaciones</p>
          </div>
        </header>

        <div className="mb-4 flex items-start gap-2 rounded-2xl border border-emerald-300/15 bg-emerald-300/[0.06] p-3 text-xs leading-relaxed text-emerald-100/80">
          <Sparkles size={15} className="mt-0.5 shrink-0 text-emerald-300" />
          Se conserva el orden de la guía y el número de célula del código F3; no es necesariamente el recorrido más rápido. Gran Ojo ayuda a detectarlas cuando estás cerca.
        </div>

        <label className="relative mb-4 block">
          <Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/45" />
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar zona, célula o referencia…" className="h-12 w-full rounded-2xl border border-white/10 bg-[var(--surface)] pl-11 pr-4 text-sm text-white placeholder-white/40 focus:border-emerald-300/40 focus:outline-none focus:ring-2 focus:ring-emerald-400/30" />
        </label>

        <p className="mb-3 text-[11px] text-white/45">{results.length} de {zygardeCellStats.total} ubicaciones</p>
        <ol className="divide-y divide-white/[0.07] overflow-hidden rounded-2xl border border-white/[0.08] bg-[var(--surface)]">
          {results.map((cell) => (
            <li key={`${cell.guideOrder}-${cell.cellId}`} className="flex gap-3 px-3.5 py-3.5 sm:px-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-300/10 text-[11px] font-bold tabular-nums text-emerald-200 ring-1 ring-emerald-300/20">{cell.cellId}</span>
              <div className="min-w-0 flex-1">
                <h2 className="text-[13px] font-semibold text-white">{cell.zone}</h2>
                <p className="mt-1 text-xs leading-relaxed text-white/60">{cell.detail}</p>
              </div>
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
