import React, { useMemo, useState } from 'react';
import {
  ArrowLeft, ChevronRight, Gift, MapPin, Package, User, Zap,
} from 'lucide-react';
import {
  formatLevel, getMoveEntry, getMoveLearners, getMoveSources, moveMethods, TYPE_ES,
} from '../data/moveCatalog';
import { safeTop } from '../utils/safeArea';

const PAGE_SIZE = 60;

const TYPE_COLOR = {
  fuego: '#f97316', agua: '#38bdf8', planta: '#22c55e', electrico: '#facc15',
  hielo: '#67e8f9', lucha: '#ef4444', veneno: '#a855f7', tierra: '#d97706',
  volador: '#a5b4fc', psiquico: '#f472b6', bicho: '#84cc16', roca: '#a8a29e',
  fantasma: '#8b5cf6', dragon: '#6366f1', siniestro: '#a8a29e', acero: '#94a3b8',
  hada: '#f9a8d4', normal: '#d6d3d1',
};

const MoveDetail = ({ move, onBack, onOpenPokemon }) => {
  const entry = useMemo(() => getMoveEntry(move), [move]);
  const learners = useMemo(
    () => (entry ? getMoveLearners(entry.internalMoveId) : { level: [], tm: [], tutor: [], dt: [], egg: [] }),
    [entry],
  );
  const sources = useMemo(() => (entry ? getMoveSources(entry) : []), [entry]);
  const [method, setMethod] = useState(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // Si el juego no aporta tipo, se omite: no se inventa uno por defecto.
  const type = entry?.type ? (TYPE_ES[entry.type] || entry.type) : null;
  const color = type ? TYPE_COLOR[type] || '#DC143C' : '#DC143C';
  const options = moveMethods.filter((item) => learners[item.key]?.length > 0);
  const activeMethod = method && learners[method]?.length ? method : options[0]?.key || null;
  const list = activeMethod ? learners[activeMethod] : [];
  const distinctName = entry?.internalName
    && entry.internalName.localeCompare(entry.name || '', 'es', { sensitivity: 'base' }) !== 0;

  // Reloaded no expone precisión ni categoría por movimiento: se omiten.
  const stats = [
    entry?.power > 0 ? { label: 'Potencia', value: entry.power } : null,
    entry?.ppCost > 0 ? { label: 'Coste PP', value: entry.ppCost } : null,
  ].filter(Boolean);

  const changeMethod = (key) => {
    setMethod(key);
    setVisibleCount(PAGE_SIZE);
  };

  return (
    <div className="min-h-screen app-screen safe-bottom">
      <div className="mx-auto max-w-5xl px-4 pb-8" style={safeTop(24)}>
        <header className="mb-5 flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Volver"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl glass-effect text-white transition hover:bg-white/10 active:scale-95"
          >
            <ArrowLeft size={20} />
          </button>
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-[-0.035em] text-white sm:text-3xl">
              {entry?.name || move?.name || 'Movimiento'}
            </h1>
            <p className="mt-0.5 text-xs font-bold uppercase tracking-[0.14em] text-white/50">
              {[entry?.id, type].filter(Boolean).join(' · ')}
            </p>
          </div>
        </header>

        <article
          className="premium-card rounded-[24px] border border-white/[0.07] p-5 sm:p-6"
          style={{
            '--card-shadow': `0 18px 44px -26px ${color}88, 0 12px 30px -18px rgba(3,8,20,0.85)`,
            '--card-shadow-hover': `0 26px 58px -22px ${color}aa, 0 16px 34px -16px rgba(3,8,20,0.9)`,
          }}
        >
          {type && (
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="pill px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-950"
                style={{ backgroundColor: color }}
              >
                {type}
              </span>
            </div>
          )}

          {(entry?.gameDescription || entry?.description) && (
            <p className="mt-4 text-[14px] leading-relaxed text-white/80">
              {entry.gameDescription || entry.description}
            </p>
          )}

          {distinctName && (
            <p className="mt-2 text-[11px] text-white/45">
              Nombre en el juego: <span className="font-semibold text-white/70">{entry.internalName}</span>
            </p>
          )}

          {stats.length > 0 && (
            <div className="mt-4 grid grid-cols-3 gap-2">
              {stats.map((stat) => (
                <div key={stat.label} className="rounded-2xl border border-white/[0.06] bg-[var(--surface-strong)] px-3 py-2.5 text-center">
                  <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-white/45">{stat.label}</p>
                  <p className="mt-0.5 text-lg font-semibold tabular-nums" style={{ color }}>{stat.value}</p>
                </div>
              ))}
            </div>
          )}
        </article>

        {sources.length > 0 && (
          <section className="mt-6">
            <div className="mb-3 flex items-center gap-2">
              <span className="h-3 w-[3px] bg-[var(--crimson)]" />
              <h2 className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/70">Dónde se obtiene</h2>
            </div>
            <div className="space-y-3">
              {sources.map((source) => (
                <article
                  key={`${source.kind}-${source.title}`}
                  className="premium-card rounded-[20px] border border-white/[0.07] p-4"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                      style={{ backgroundColor: `${color}22`, color }}
                    >
                      {source.kind === 'tutor' ? <User size={17} /> : <Package size={17} />}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-white/90">{source.title}</p>
                      <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-white/45">
                        {source.kind === 'tutor' ? 'Tutor' : 'Objeto'}
                      </p>
                    </div>
                  </div>

                  {source.locations?.length > 0 && (
                    <div className="mt-3 space-y-1.5">
                      {source.locations.slice(0, 4).map((location, index) => (
                        <div
                          key={`${location.zone}-${index}`}
                          className="flex items-start gap-2 rounded-xl border border-white/[0.06] bg-[var(--surface-strong)] px-3 py-2"
                        >
                          <MapPin size={13} className="mt-0.5 shrink-0 text-white/45" />
                          <p className="text-[12px] leading-relaxed text-white/75">
                            {location.zone}{location.method ? ` · ${location.method}` : ''}
                          </p>
                        </div>
                      ))}
                      {source.locations.length > 4 && (
                        <p className="text-[10px] text-white/35">
                          +{source.locations.length - 4} rutas más
                        </p>
                      )}
                    </div>
                  )}

                  {source.gifts?.length > 0 && (
                    <div className="mt-3 space-y-1.5">
                      {source.gifts.slice(0, 3).map((gift, index) => (
                        <div
                          key={`${gift.who}-${index}`}
                          className="flex items-start gap-2 rounded-xl border border-white/[0.06] bg-[var(--surface-strong)] px-3 py-2"
                        >
                          <Gift size={13} className="mt-0.5 shrink-0 text-white/45" />
                          <div className="min-w-0">
                            <p className="text-[12px] font-semibold text-white/80">{gift.who}</p>
                            <p className="text-[11px] leading-relaxed text-white/50">
                              {gift.where}{gift.when ? ` · ${gift.when}` : ''}
                            </p>
                          </div>
                        </div>
                      ))}
                      {source.gifts.length > 3 && (
                        <p className="text-[10px] text-white/35">
                          +{source.gifts.length - 3} entregas más
                        </p>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
          </section>
        )}

        <section className="mt-6">
          <div className="mb-3 flex items-center gap-2">
            <span className="h-3 w-[3px] bg-[var(--crimson)]" />
            <h2 className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/70">
              Pokémon que lo aprenden
            </h2>
          </div>

          {options.length > 0 ? (
            <>
              <div className="mb-4 flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
                {options.map((option) => {
                  const active = activeMethod === option.key;
                  return (
                    <button
                      key={option.key}
                      type="button"
                      onClick={() => changeMethod(option.key)}
                      aria-pressed={active}
                      className="pill shrink-0 px-3 py-1.5 text-[11px] font-bold transition"
                      style={active
                        ? { backgroundColor: color, color: '#0b1220' }
                        : { backgroundColor: 'rgba(255,255,255,0.06)', color: 'rgba(255,255,255,0.7)' }}
                    >
                      {option.label}
                      <span className="ml-1 opacity-70">{learners[option.key].length}</span>
                    </button>
                  );
                })}
              </div>

              {activeMethod === 'compat' && (
                <p className="mb-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs leading-relaxed text-white/65">
                  El juego marca estos Pokémon como compatibles en su tabla interna. No figura un disco técnico para este movimiento en la lista de objetos.
                </p>
              )}

              <div className="max-h-[520px] space-y-1.5 overflow-y-auto pr-1 scrollbar-thin">
                {list.slice(0, visibleCount).map((pokemon) => (
                  <button
                    key={`${activeMethod}-${pokemon.pokemonId}-${pokemon.extra ?? ''}`}
                    type="button"
                    onClick={() => onOpenPokemon({ id: pokemon.pokemonId, name: pokemon.name })}
                    className="flex w-full items-center gap-3 rounded-2xl border border-white/[0.06] bg-[var(--surface-strong)] px-3 py-2 text-left transition hover:border-white/15 hover:bg-[var(--surface)] active:scale-[0.99]"
                  >
                    <img
                      src={pokemon.sprite}
                      alt=""
                      loading="lazy"
                      className="h-10 w-10 shrink-0 object-contain"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold text-white/90">{pokemon.name}</span>
                      <span className="block font-mono text-[10px] text-white/35">#{pokemon.pokemonId}</span>
                    </span>
                    {pokemon.extra != null && (
                      <span
                        className="pill shrink-0 px-2 py-0.5 text-[10px] font-bold tabular-nums"
                        style={{ backgroundColor: `${color}22`, color }}
                      >
                        {activeMethod === 'level'
                          ? formatLevel(pokemon.extra)
                          : pokemon.detail || pokemon.extra}
                      </span>
                    )}
                    <ChevronRight size={15} className="shrink-0 text-white/30" />
                  </button>
                ))}
              </div>

              {visibleCount < list.length && (
                <button
                  type="button"
                  onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
                  className="mt-3 w-full rounded-xl border border-white/10 bg-white/5 py-2.5 text-[11px] font-bold text-white/70 transition hover:bg-white/10"
                >
                  Mostrar {Math.min(PAGE_SIZE, list.length - visibleCount)} Pokémon más
                </button>
              )}
            </>
          ) : (
            <div className="rounded-2xl border border-white/[0.06] bg-[var(--surface-strong)] px-4 py-8 text-center">
              <Zap size={20} className="mx-auto mb-2 text-white/25" />
              <p className="text-[13px] text-white/55">Sin aprendizajes registrados para este movimiento.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default MoveDetail;
