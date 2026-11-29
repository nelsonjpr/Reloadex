import React, { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowLeftRight, Dices, Plus, Search, Swords, Trophy, X } from 'lucide-react';
import { pokemonData } from '../data/pokemonIndex';
import { formatId, spriteFallbacks, spriteUrl, typeColor } from '../utils/sprites';
import { STAT_KEYS, STAT_LABELS, statsTotal } from '../utils/pokemonStats';
import { safeTop } from '../utils/safeArea';

const normalize = (value) => String(value || '')
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .trim();

// Índice de búsqueda: nombre, número (con y sin relleno) y etiqueta de forma.
// Se construye una sola vez; el dataset ligero ya trae todas las formas y megas.
const SEARCH_INDEX = pokemonData.map((pokemon) => ({
  pokemon,
  haystack: normalize([
    pokemon.name,
    pokemon.displayName || '',
    pokemon.formLabel || '',
    pokemon.id,
    String(pokemon.id).padStart(4, '0'),
  ].join(' ')),
}));

const PAGE_SIZE = 24;

// Un solo estado por sprite, sin useEffect: cuando cambia el Pokémon se
// recalcula durante el render (patrón de estado derivado). Antes cada una de
// las 48 imágenes provocaba un segundo render + effect al abrir el modal.
const Sprite = React.memo(({ pokemon, className = '' }) => {
  const id = pokemon?.id;
  const shinyFile = pokemon?.sprite?.shinyFile;
  const key = `${id}|${shinyFile || ''}`;
  const initial = spriteUrl(id, false, shinyFile);
  const [state, setState] = useState(() => ({ key, src: initial }));
  if (state.key !== key) setState({ key, src: initial });

  const fallbacks = useMemo(() => spriteFallbacks(id, false, shinyFile), [id, shinyFile]);

  return (
    <img
      src={state.src}
      alt=""
      aria-hidden="true"
      loading="lazy"
      decoding="async"
      className={className}
      onError={() => {
        const index = fallbacks.indexOf(state.src);
        const next = index >= 0 ? fallbacks[index + 1] : null;
        if (next) setState({ key, src: next });
      }}
    />
  );
});

// ---------- Estado 2: selección ----------
// Cada fila es memoizada: al escribir en el buscador solo se renderizan las
// filas que entran o salen, no las 24 que ya estaban en pantalla.
const SelectorItem = React.memo(({ pokemon, onPick }) => (
  <button
    type="button"
    onClick={() => onPick(pokemon)}
    className="glass-effect flex min-w-0 items-center gap-2 p-2 text-left transition hover:border-[var(--crimson)] active:scale-[0.98]"
  >
    <Sprite pokemon={pokemon} className="h-12 w-12 shrink-0 object-contain" />
    <span className="min-w-0">
      <span className="block truncate text-xs font-bold text-white">{pokemon.name}</span>
      <span className="block truncate text-[10px] text-white/50">
        {formatId(pokemon.id)}
        {pokemon.formLabel ? ` · ${pokemon.formLabel}` : ''}
      </span>
    </span>
  </button>
));

const Selector = ({ title, onPick, onClose }) => {
  const [query, setQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const deferredQuery = useDeferredValue(query);

  const matches = useMemo(() => {
    const q = normalize(deferredQuery);
    if (!q) return pokemonData;
    return SEARCH_INDEX.filter(({ haystack }) => haystack.includes(q)).map(({ pokemon }) => pokemon);
  }, [deferredQuery]);

  useEffect(() => { setVisibleCount(PAGE_SIZE); }, [deferredQuery]);
  const shown = matches.slice(0, visibleCount);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/80 sm:items-center"
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <motion.div
        initial={{ y: 12, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 8, opacity: 0 }}
        transition={{ duration: 0.15, ease: 'easeOut' }}
        className="cyber-panel flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden p-4 sm:p-5"
      >
        <div className="mb-4 flex shrink-0 items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold text-white sm:text-3xl">{title}</h2>
            <p className="text-xs text-white/55">Busca por nombre o número · {matches.length} disponibles</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar selección"
            className="glass-effect flex h-10 w-10 shrink-0 items-center justify-center text-white/80 transition hover:text-white active:scale-95"
          >
            <X size={19} />
          </button>
        </div>

        <div className="cyber-panel mb-4 flex shrink-0 items-center gap-3 px-4 py-3">
          <Search size={18} className="shrink-0 text-[var(--crimson)]" aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Nombre o número del Pokémon…"
            aria-label="Buscar Pokémon"
            autoComplete="off"
            spellCheck={false}
            className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder:text-white/40 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Limpiar búsqueda"
              className="glass-effect flex h-7 w-7 shrink-0 items-center justify-center text-white/70 transition hover:text-white active:scale-95"
            >
              <X size={15} />
            </button>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto pr-1">
          {shown.length === 0 ? (
            <div className="py-12 text-center text-sm text-white/55">No se encontraron Pokémon</div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {shown.map((pokemon) => (
                <SelectorItem key={pokemon.id} pokemon={pokemon} onPick={onPick} />
              ))}
            </div>
          )}

          {visibleCount < matches.length && (
            <button
              type="button"
              onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
              className="cyber-panel cyber-panel--interactive mt-3 w-full py-2.5 text-[11px] font-bold text-white/75"
            >
              Mostrar {Math.min(PAGE_SIZE, matches.length - visibleCount)} Pokémon más
            </button>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};

// ---------- Tarjetas compactas de los slots ----------
// Se usan tanto en la selección como en el duelo: sprite pequeño, número y
// nombre. La insignia va pegada a la esquina para no añadir altura.
const PokemonCard = ({ pokemon, onPick, status = null }) => {
  const primaryType = pokemon.types?.[0];
  const color = primaryType ? typeColor(primaryType) : '#DC143C';
  const won = status === 'win';

  return (
    <button
      type="button"
      onClick={onPick}
      aria-label={`${pokemon.name}${won ? ', ganador' : ''}. Toca para cambiar`}
      className="cyber-panel cyber-panel--interactive relative min-w-0 px-1.5 py-2 text-center sm:px-2"
      style={{ background: `linear-gradient(135deg, ${color}66 0%, rgba(5, 5, 5, 0.97) 72%)` }}
    >
      {(status === 'win' || status === 'tie') && (
        <span
          className="pill absolute right-1 top-1 z-10 flex items-center gap-0.5 !px-1.5 !py-0.5 !text-[8px] leading-none"
          style={{
            background: won ? 'rgba(250, 204, 21, 0.16)' : 'rgba(192, 192, 192, 0.12)',
            borderColor: won ? 'rgba(250, 204, 21, 0.65)' : 'rgba(192, 192, 192, 0.35)',
            color: won ? '#facc15' : 'var(--silver)',
            boxShadow: won ? '0 0 10px rgba(250, 204, 21, 0.35)' : 'none',
          }}
        >
          <Trophy size={9} />
          {won ? 'GANADOR' : 'EMPATE'}
        </span>
      )}

      <Sprite
        pokemon={pokemon}
        className="mx-auto h-11 w-11 object-contain drop-shadow-[0_4px_6px_rgba(0,0,0,0.6)] sm:h-14 sm:w-14"
      />
      <div className="mt-0.5 font-mono text-[9px] tracking-[0.1em] text-white/55">{formatId(pokemon.id)}</div>
      <div className="mt-0.5 truncate text-[11px] font-bold uppercase tracking-[0.03em] text-white sm:text-xs">
        {pokemon.name}
      </div>
      {pokemon.formLabel && (
        <div className="truncate text-[8px] font-semibold uppercase tracking-[0.08em] sm:text-[9px]" style={{ color }}>
          {pokemon.formLabel}
        </div>
      )}
    </button>
  );
};

const EmptySlot = ({ label, onPick }) => (
  <button
    type="button"
    onClick={onPick}
    className="cyber-panel cyber-panel--interactive flex min-h-[108px] w-full min-w-0 flex-col items-center justify-center gap-1 px-1.5 py-2 text-center"
  >
    <span
      className="flex h-9 w-9 items-center justify-center"
      style={{
        background: 'rgba(220, 20, 60, 0.12)',
        border: '1px solid rgba(220, 20, 60, 0.55)',
        clipPath: 'polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px)',
        boxShadow: '0 0 12px rgba(220, 20, 60, 0.3), inset 0 0 10px rgba(220, 20, 60, 0.18)',
      }}
    >
      <Plus size={18} className="text-[var(--crimson)]" />
    </span>
    <span className="eyebrow text-[9px] leading-tight sm:text-[10px]">{label}</span>
    <span className="hidden text-[9px] text-white/50 sm:block">Buscar por nombre o número</span>
  </button>
);

const VersusMark = () => (
  <div className="flex h-7 w-7 items-center justify-center sm:h-8 sm:w-8">
    <span
      className="text-sm font-black italic tracking-tighter text-white sm:text-base"
      style={{ textShadow: '0 0 12px var(--crimson), 0 0 22px rgba(220, 20, 60, 0.5)' }}
    >
      VS
    </span>
  </div>
);

// ---------- Vista principal ----------
export default function ComparatorView({ onBack, onRegisterOverlayBack }) {
  const [first, setFirst] = useState(null);
  const [second, setSecond] = useState(null);
  const [selectorSlot, setSelectorSlot] = useState(null);
  const [phase, setPhase] = useState('setup');

  const pick = useCallback((pokemon) => {
    if (selectorSlot === 1) setFirst(pokemon);
    if (selectorSlot === 2) setSecond(pokemon);
    setSelectorSlot(null);
  }, [selectorSlot]);

  const randomize = useCallback(() => {
    const a = pokemonData[Math.floor(Math.random() * pokemonData.length)];
    let b = pokemonData[Math.floor(Math.random() * pokemonData.length)];
    while (b.id === a.id) b = pokemonData[Math.floor(Math.random() * pokemonData.length)];
    setFirst(a);
    setSecond(b);
    setPhase('setup');
  }, []);

  // Precarga en segundo plano solo la primera página del selector. Así, al
  // tocar «Añadir Pokémon», las primeras 24 imágenes ya están en caché.
  useEffect(() => {
    const warm = () => {
      pokemonData.slice(0, PAGE_SIZE).forEach((p) => {
        const image = new Image();
        image.src = spriteUrl(p.id, false, p.sprite?.shinyFile);
      });
    };
    if (typeof window.requestIdleCallback === 'function') {
      const handle = window.requestIdleCallback(warm, { timeout: 1200 });
      return () => window.cancelIdleCallback?.(handle);
    }
    const handle = window.setTimeout(warm, 250);
    return () => window.clearTimeout(handle);
  }, []);

  // El back físico cierra primero el selector, luego vuelve del resultado a la
  // pantalla de selección de slots y solo después sale del comparador.
  useEffect(() => {
    if (!onRegisterOverlayBack) return undefined;
    onRegisterOverlayBack(() => {
      if (selectorSlot !== null) {
        setSelectorSlot(null);
        return true;
      }
      if (phase === 'result') {
        setPhase('setup');
        return true;
      }
      return false;
    });
    return () => onRegisterOverlayBack(null);
  }, [onRegisterOverlayBack, selectorSlot, phase]);

  const stats1 = useMemo(() => ({ ...(first?.stats || {}) }), [first]);
  const stats2 = useMemo(() => ({ ...(second?.stats || {}) }), [second]);
  const total1 = statsTotal(stats1);
  const total2 = statsTotal(stats2);
  const winner = total1 === total2 ? 0 : (total1 > total2 ? 1 : 2);
  const ready = Boolean(first && second);

  return (
    <div className="min-h-screen app-screen safe-bottom">
      <div className="container mx-auto max-w-5xl px-3 pb-4 sm:px-4" style={safeTop(20)}>
        <div className="mb-3 flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Volver"
            className="glass-effect flex h-9 w-9 shrink-0 items-center justify-center text-white transition hover:text-white active:scale-95"
          >
            <ArrowLeft size={18} />
          </button>
          <div className="min-w-0">
            <h1 className="text-2xl font-bold text-white sm:text-3xl">Comparador</h1>
            <p className="text-[11px] text-white/60 sm:text-xs">
              {phase === 'result' ? 'Duelo de estadísticas base' : 'Enfrenta dos Pokémon de Reloaded'}
            </p>
          </div>
          {phase === 'result' && (
            <button
              type="button"
              onClick={() => setPhase('setup')}
              aria-label="Cambiar Pokémon"
              title="Cambiar Pokémon"
              className="cyber-panel cyber-panel--interactive ml-auto flex shrink-0 items-center gap-1.5 px-2 py-2 text-[10px] font-bold uppercase tracking-[0.1em] text-white/75"
            >
              <ArrowLeftRight size={14} className="text-[var(--crimson)]" />
              <span className="hidden sm:inline">Cambiar Pokémon</span>
            </button>
          )}
        </div>

        <AnimatePresence mode="wait">
          {phase === 'setup' ? (
            <motion.div
              key="setup"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
            >
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                {first
                  ? <PokemonCard pokemon={first} onPick={() => setSelectorSlot(1)} />
                  : <EmptySlot label="Primer Pokémon" onPick={() => setSelectorSlot(1)} />}

                <div className="flex flex-col items-center justify-center gap-1">
                  <VersusMark />
                  <button
                    type="button"
                    onClick={randomize}
                    aria-label="Elegir dos Pokémon al azar"
                    className="cyber-panel cyber-panel--interactive flex items-center gap-1.5 px-2 py-2"
                  >
                    <Dices size={18} className="text-[var(--crimson)]" />
                    <span className="hidden text-[9px] font-bold uppercase tracking-[0.1em] text-white/75 sm:inline">Azar</span>
                  </button>
                </div>

                {second
                  ? <PokemonCard pokemon={second} onPick={() => setSelectorSlot(2)} />
                  : <EmptySlot label="Segundo Pokémon" onPick={() => setSelectorSlot(2)} />}
              </div>

              <button
                type="button"
                disabled={!ready}
                onClick={() => setPhase('result')}
                className={`cyber-panel mt-3 flex w-full items-center justify-center gap-2 py-2.5 text-xs font-bold uppercase tracking-[0.14em] text-white ${
                  ready ? 'cyber-panel--interactive' : 'pointer-events-none opacity-40'
                }`}
              >
                <Swords size={16} className="text-[var(--crimson)]" />
                Comparar
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="result"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
            >
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                <PokemonCard
                  pokemon={first}
                  status={winner === 0 ? 'tie' : (winner === 1 ? 'win' : 'lose')}
                  onPick={() => setPhase('setup')}
                />
                <div className="flex justify-center"><VersusMark /></div>
                <PokemonCard
                  pokemon={second}
                  status={winner === 0 ? 'tie' : (winner === 2 ? 'win' : 'lose')}
                  onPick={() => setPhase('setup')}
                />
              </div>

              <div className="cyber-panel mt-2 p-2.5 sm:p-3">
                <div className="mb-2 flex items-center gap-2">
                  <span className="h-2.5 w-[3px] bg-[var(--crimson)]" />
                  <h2 className="eyebrow text-[10px] tracking-[0.18em]">Estadísticas comparativas</h2>
                </div>

                <div className="space-y-1">
                  {STAT_KEYS.map((key) => {
                    const value1 = Number(stats1[key]) || 0;
                    const value2 = Number(stats2[key]) || 0;
                    const max = Math.max(value1, value2, 1);
                    const wins1 = value1 > value2;
                    const wins2 = value2 > value1;
                    const bar1 = {
                      width: `${(value1 / max) * 100}%`,
                      background: value1 === value2 ? 'rgba(192,192,192,0.55)' : (wins1 ? 'var(--crimson)' : 'rgba(255,255,255,0.18)'),
                      boxShadow: wins1 ? '0 0 12px rgba(220,20,60,0.7)' : 'none',
                    };
                    const bar2 = {
                      width: `${(value2 / max) * 100}%`,
                      background: value1 === value2 ? 'rgba(192,192,192,0.55)' : (wins2 ? 'var(--crimson)' : 'rgba(255,255,255,0.18)'),
                      boxShadow: wins2 ? '0 0 12px rgba(220,20,60,0.7)' : 'none',
                    };
                    return (
                      <div key={key} className="grid grid-cols-[32px_1fr_32px] items-center gap-2 sm:grid-cols-[44px_1fr_44px] sm:gap-3">
                        <span className={`text-right font-mono text-xs ${wins1 ? 'text-[var(--crimson)]' : 'text-white/65'}`}>{value1}</span>
                        <div>
                          <div className="mb-0.5 text-center text-[9px] font-semibold uppercase tracking-[0.12em] text-white/50">
                            {STAT_LABELS[key]}
                          </div>
                          <div className="flex items-center gap-1">
                            <div className="flex h-1.5 flex-1 justify-end overflow-hidden rounded-l-sm bg-white/5">
                              <div className="h-full transition-all duration-500" style={bar1} />
                            </div>
                            <span className="h-2.5 w-px shrink-0 bg-white/15" />
                            <div className="flex h-1.5 flex-1 overflow-hidden rounded-r-sm bg-white/5">
                              <div className="h-full transition-all duration-500" style={bar2} />
                            </div>
                          </div>
                        </div>
                        <span className={`font-mono text-xs ${wins2 ? 'text-[var(--crimson)]' : 'text-white/65'}`}>{value2}</span>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-2 grid grid-cols-[1fr_auto_1fr] items-center gap-3 border-t border-white/10 pt-2">
                  <div className="text-center">
                    <div className="eyebrow text-[8px]">Total</div>
                    <div className={`font-mono text-lg font-bold ${winner === 1 ? 'text-[#facc15]' : 'text-white/70'}`}>{total1}</div>
                  </div>
                  <span className="text-[10px] font-bold text-white/30">VS</span>
                  <div className="text-center">
                    <div className="eyebrow text-[8px]">Total</div>
                    <div className={`font-mono text-lg font-bold ${winner === 2 ? 'text-[#facc15]' : 'text-white/70'}`}>{total2}</div>
                  </div>
                </div>
                <p className="mt-1 text-center text-[9px] uppercase tracking-[0.1em] text-white/35">
                  Ganador por estadísticas base totales
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {selectorSlot !== null && (
          <Selector
            key={selectorSlot}
            title={selectorSlot === 1 ? 'Primer Pokémon' : 'Segundo Pokémon'}
            onPick={pick}
            onClose={() => setSelectorSlot(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
