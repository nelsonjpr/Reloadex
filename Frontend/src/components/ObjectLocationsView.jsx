import React, { memo, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronDown, Gift, MapPin, Package, Search, Sparkles, User } from 'lucide-react';
import {
  OBJECT_SEARCH_INDEX, normalizeText, objectLocations, objectLocationStats,
} from '../data/objectLocations';
import { giftsByItemId } from '../data/itemGifts';
import { heldPokemonByItemId } from '../data/pokemonHeldItems';
import { getItemEvolutions } from '../data/itemEvolutions';
import { spriteUrl } from '../utils/sprites';
import { safeTop } from '../utils/safeArea';

// La lista se entrega en tandas: nunca se montan los 821 objetos a la vez.
const PAGE_SIZE = 40;
const PREVIEW_LOCATIONS = 2;
const PREVIEW_EVOLUTIONS = 4;
const NO_GIFTS = [];

// Los IDs de sala son internos del juego. Si algún dato antiguo todavía los
// trae como detalle, no se muestran: en pantalla solo ruta/lugar + método.
const visibleDetail = (detail) => {
  const value = String(detail || '').trim();
  return /^sala\s+\d+$/i.test(value) ? '' : value;
};

// Tarjeta memoizada con estado propio: desplegar una ruta o un regalo no obliga
// a volver a renderizar las otras tarjetas ya visibles.
const ObjectCard = memo(function ObjectCard({ item, gifts, heldPokemon, onOpenPokemon }) {
  const locations = item.locations || [];
  const evolutions = getItemEvolutions(item.id);
  const [locationsOpen, setLocationsOpen] = useState(false);
  const [giftsOpen, setGiftsOpen] = useState(false);
  const [evolutionsOpen, setEvolutionsOpen] = useState(false);
  const [holdersOpen, setHoldersOpen] = useState(false);
  const visibleLocations = locationsOpen ? locations : locations.slice(0, PREVIEW_LOCATIONS);
  const visibleGifts = giftsOpen ? gifts : gifts.slice(0, 1);
  const visibleEvolutions = evolutionsOpen ? evolutions : evolutions.slice(0, PREVIEW_EVOLUTIONS);

  return (
    <article
      className="premium-card deferred-card rounded-[24px] border border-white/[0.07] p-4 sm:p-5"
      style={{
        '--deferred-height': '210px',
        '--card-shadow': '0 18px 44px -24px rgba(129,140,248,0.35), 0 12px 30px -18px rgba(3,8,20,0.85)',
        '--card-shadow-hover': '0 26px 58px -22px rgba(129,140,248,0.5), 0 16px 34px -16px rgba(3,8,20,0.9)',
      }}
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-400/15 text-indigo-200 ring-1 ring-indigo-300/25">
          <Package size={19} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="truncate text-[15px] font-semibold tracking-[-0.02em] text-white">
                {item.name}
              </h2>
              <p className="mt-0.5 font-mono text-[11px] font-bold text-[#C0C0C0]">#{String(item.id).padStart(4, '0')}</p>
            </div>
            <span className="pill shrink-0 bg-white/[0.07] px-2.5 py-1 text-[10px] font-bold text-white/65 ring-1 ring-white/10">
              {item.category || 'Objeto'}
            </span>
          </div>

          {locations.length ? (
            <div className="mt-3 space-y-2">
              {visibleLocations.map((loc, i) => (
                <div
                  key={`${item.id}-${loc.zone}-${loc.detail}-${i}`}
                  className="flex items-start gap-2 rounded-2xl border border-white/[0.06] bg-[var(--surface-strong)] px-3 py-2.5"
                >
                  <MapPin size={14} className="mt-0.5 shrink-0 text-indigo-300" />
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-white/90">{loc.zone}</p>
                    {(visibleDetail(loc.detail) || loc.method) && (
                      <p className="mt-0.5 text-[11px] leading-relaxed text-white/55">
                        {[visibleDetail(loc.detail), loc.method].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>
                </div>
              ))}

              {locations.length > PREVIEW_LOCATIONS && (
                <button
                  type="button"
                  onClick={() => setLocationsOpen((open) => !open)}
                  aria-expanded={locationsOpen}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-[11px] font-bold text-indigo-300 transition hover:bg-white/5"
                >
                  {locationsOpen ? 'Ver menos' : `Ver todas las rutas (${locations.length})`}
                  <ChevronDown size={13} className={locationsOpen ? 'rotate-180 transition-transform' : 'transition-transform'} />
                </button>
              )}
            </div>
          ) : null}

          {gifts.length > 0 && (
            <div className="mt-3 space-y-2">
              {visibleGifts.map((gift, giftIndex) => (
                <div
                  key={`gift-${item.id}-${giftIndex}`}
                  className="rounded-2xl border border-amber-300/15 bg-amber-300/[0.05] px-3 py-2.5"
                >
                  <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-amber-200/80">
                    <Gift size={12} /> Te lo regalan
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-[13px] font-semibold text-white/90">
                    <User size={13} className="shrink-0 text-amber-200/70" /> {gift.who}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-white/55">
                    {gift.where}{gift.when ? ` · ${gift.when}` : ''}
                  </p>
                  {gift.quote && (
                    <p className="mt-1 line-clamp-2 text-[11px] italic leading-relaxed text-white/40">
                      «{gift.quote}»
                    </p>
                  )}
                </div>
              ))}
              {gifts.length > 1 && (
                <button
                  type="button"
                  onClick={() => setGiftsOpen((open) => !open)}
                  aria-expanded={giftsOpen}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-[11px] font-bold text-amber-200/80 transition hover:bg-white/5"
                >
                  {giftsOpen ? 'Ver menos regalos' : `Ver ${gifts.length} regalos`}
                  <ChevronDown size={13} className={giftsOpen ? 'rotate-180 transition-transform' : 'transition-transform'} />
                </button>
              )}
            </div>
          )}

          {evolutions.length > 0 && (
            <div className="mt-3 space-y-2">
              {visibleEvolutions.map((evolution, evolutionIndex) => (
                <div
                  key={`evolution-${item.id}-${evolutionIndex}-${evolution.fromId}-${evolution.toId}`}
                  className="flex items-center gap-2.5 rounded-2xl border border-fuchsia-300/15 bg-fuchsia-300/[0.05] px-3 py-2.5"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/5 ring-1 ring-white/10">
                    <img
                      src={spriteUrl(evolution.fromId)}
                      alt=""
                      loading="lazy"
                      className="h-9 w-9 object-contain"
                      onError={(event) => { event.currentTarget.style.visibility = 'hidden'; }}
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-fuchsia-200/80">
                      <Sparkles size={12} /> Evoluciona
                    </p>
                    <p className="mt-1 truncate text-[12px] font-semibold text-white/90">
                      {evolution.fromName} <span className="text-white/35">→</span> {evolution.toName}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[10px] leading-relaxed text-white/50">
                      {evolution.method}
                    </p>
                  </div>
                  <img
                    src={spriteUrl(evolution.toId)}
                    alt=""
                    loading="lazy"
                    className="h-10 w-10 shrink-0 object-contain"
                    onError={(event) => { event.currentTarget.style.visibility = 'hidden'; }}
                  />
                </div>
              ))}
              {evolutions.length > PREVIEW_EVOLUTIONS && (
                <button
                  type="button"
                  onClick={() => setEvolutionsOpen((open) => !open)}
                  aria-expanded={evolutionsOpen}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-[11px] font-bold text-fuchsia-200/80 transition hover:bg-white/5"
                >
                  {evolutionsOpen ? 'Ver menos evoluciones' : `Ver las ${evolutions.length} evoluciones`}
                  <ChevronDown size={13} className={evolutionsOpen ? 'rotate-180 transition-transform' : 'transition-transform'} />
                </button>
              )}
            </div>
          )}

          {heldPokemon.length > 0 && (
            <div className="mt-3 border-t border-white/[0.07] pt-3">
              <button
                type="button"
                onClick={() => setHoldersOpen((open) => !open)}
                aria-expanded={holdersOpen}
                className="flex min-h-10 w-full items-center justify-between gap-3 rounded-xl px-2 text-left transition hover:bg-white/[0.04]"
              >
                <span className="text-xs font-semibold text-emerald-200">Lo llevan {heldPokemon.length} Pokémon salvajes</span>
                <ChevronDown size={15} className={`shrink-0 text-emerald-200/70 transition-transform ${holdersOpen ? 'rotate-180' : ''}`} />
              </button>
              {holdersOpen && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {heldPokemon.map((holder) => (
                    <button
                      key={`${item.id}-${holder.pokemonId}`}
                      type="button"
                      onClick={() => onOpenPokemon?.(holder.pokemonId)}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-white/[0.05] px-2.5 py-1 text-xs font-medium text-white/85 transition hover:bg-white/[0.1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
                    >
                      <img src={spriteUrl(holder.pokemonId)} alt="" loading="lazy" className="h-7 w-7 object-contain" />
                      {holder.pokemonName}
                    </button>
                  ))}
                </div>
              )}
              <p className="mt-1 px-2 text-[10px] leading-relaxed text-white/40">Dato atribuido a la wiki comunitaria; no se indica una probabilidad fiable.</p>
            </div>
          )}
        </div>
      </div>
    </article>
  );
});

const ObjectLocationsView = ({ onBack, onOpenPokemon, onNavigate, viewState = {}, onViewStateChange }) => {
  const [search, setSearch] = useState(viewState.search || '');
  // El input responde al instante; el filtrado pesado se aplaza.
  const deferredSearch = useDeferredValue(search);
  const [category, setCategory] = useState(viewState.category || 'todos');
  const [visibleCount, setVisibleCount] = useState(viewState.visibleCount || PAGE_SIZE);
  const stateRef = useRef({});
  stateRef.current = { search, category, visibleCount };
  useEffect(() => {
    window.scrollTo(0, Number(viewState.scrollY) || 0);
    let timer;
    const saveScroll = () => { window.clearTimeout(timer); timer = window.setTimeout(() => onViewStateChange?.({ ...stateRef.current, scrollY: window.scrollY }), 100); };
    window.addEventListener('scroll', saveScroll, { passive: true });
    return () => { window.removeEventListener('scroll', saveScroll); window.clearTimeout(timer); };
  }, []);
  useEffect(() => { onViewStateChange?.({ search, category, visibleCount }); }, [search, category, visibleCount, onViewStateChange]);

  const searchIndex = useMemo(() => OBJECT_SEARCH_INDEX.map((entry) => ({
    ...entry,
    haystack: `${entry.haystack} ${(heldPokemonByItemId.get(Number(entry.item.id)) || []).map((p) => p.pokemonName).join(' ')}`,
  })), []);

  useEffect(() => { setVisibleCount(PAGE_SIZE); }, [deferredSearch, category]);

  const isTypeZCrystal = (item) => {
    const id = Number(item.id);
    return id >= 488 && id <= 505;
  };
  const isSpecialZCrystal = (item) => {
    const id = Number(item.id);
    return id === 487 || (id >= 506 && id <= 521);
  };
  const isAnyZCrystal = (item) => isTypeZCrystal(item) || isSpecialZCrystal(item);

  const categories = useMemo(() => {
    const counts = new Map();
    for (const item of objectLocations) {
      const key = item.category || 'Objeto';
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    const zType = objectLocations.filter(isTypeZCrystal).length;
    const zSpecial = objectLocations.filter(isSpecialZCrystal).length;
    return [
      { key: 'todos', label: 'Todos', count: objectLocations.length },
      { key: 'z-cristales', label: 'Cristales Z', count: zType + zSpecial },
      { key: 'z-cristales-tipo', label: 'Z de tipo', count: zType },
      { key: 'z-cristales-especiales', label: 'Z especiales', count: zSpecial },
      ...[...counts.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'))
        .map(([key, count]) => ({ key, label: key, count })),
    ];
  }, []);

  const filtered = useMemo(() => {
    const q = normalizeText(deferredSearch);
    const result = [];
    for (const entry of searchIndex) {
      if (category === 'z-cristales' && !isAnyZCrystal(entry.item)) continue;
      else if (category === 'z-cristales-tipo' && !isTypeZCrystal(entry.item)) continue;
      else if (category === 'z-cristales-especiales' && !isSpecialZCrystal(entry.item)) continue;
      else if (!category.startsWith('z-cristales') && category !== 'todos' && entry.category !== category) continue;
      if (q && !entry.haystack.includes(q)) continue;
      result.push(entry.item);
    }
    return result;
  }, [deferredSearch, category, searchIndex]);

  const visibleItems = useMemo(
    () => filtered.slice(0, visibleCount),
    [filtered, visibleCount],
  );
  const openPokemon = (pokemon) => {
    onViewStateChange?.({ ...stateRef.current, scrollY: window.scrollY });
    onOpenPokemon?.(pokemon);
  };

  const withRoutes = useMemo(
    () => filtered.reduce((total, item) => total + (item.locations?.length ? 1 : 0), 0),
    [filtered],
  );

  return (
    <div className="min-h-screen app-screen safe-bottom">
      <div className="mx-auto max-w-6xl px-4 pb-8" style={safeTop(24)}>
        <header className="mb-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              aria-label="Volver"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl glass-effect transition hover:bg-white/10 active:scale-95"
            >
              <ArrowLeft size={20} />
            </button>
            <div className="min-w-0">
              <h1 className="text-2xl font-semibold tracking-[-0.035em] text-white sm:text-4xl">
                Localización de objetos
              </h1>
              <p className="mt-0.5 text-xs font-normal tracking-[0.08em] text-white/50 sm:text-sm">
                Objetos registrados y rutas donde aparecen
              </p>
            </div>
          </div>
        </header>

        <button
          type="button"
          onClick={() => onNavigate?.('zygarde')}
          className="mb-4 flex w-full items-center gap-3 rounded-2xl border border-emerald-300/20 bg-emerald-400/[0.07] p-3 text-left transition hover:bg-emerald-400/[0.12] active:scale-[0.99]"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-400/15 text-emerald-300">
            <Sparkles size={18} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-white">Células Zygarde</span>
            <span className="mt-0.5 block text-xs text-white/55">Ver las 166 ubicaciones de la guía</span>
          </span>
          <span className="text-emerald-300" aria-hidden="true">›</span>
        </button>

        <div className="relative mb-4">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-white/50" size={18} />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar objeto, ruta o lugar…"
            className="h-12 w-full rounded-2xl border border-white/10 bg-[var(--surface)] pl-11 pr-4 text-sm text-white placeholder-white/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] transition focus:border-indigo-300/40 focus:outline-none focus:ring-2 focus:ring-indigo-400/50"
          />
        </div>

        <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
          {categories.map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => setCategory(cat.key)}
              aria-pressed={category === cat.key}
              className={`pill shrink-0 px-3.5 py-2 text-[11px] font-bold transition ${
                category === cat.key ? 'bg-indigo-300 text-[#0b1220]' : 'bg-white/[0.07] text-white/65 hover:bg-white/10'
              }`}
            >
              {cat.label} <span className="opacity-60">{cat.count}</span>
            </button>
          ))}
        </div>

        <div className="mb-5 text-center text-[11px] text-white/45 tabular-nums">
          Mostrando <span className="font-semibold text-indigo-300">{visibleItems.length}</span> de{' '}
          <span className="font-semibold text-white/70">{filtered.length}</span> objetos
          {filtered.length !== objectLocationStats.total && (
            <><span className="mx-2 opacity-40">·</span>{objectLocationStats.total} registrados</>
          )}
          <span className="mx-2 opacity-40">·</span>
          <span className="font-semibold text-white/70">{withRoutes}</span> con ruta
          {search !== deferredSearch && <span className="ml-2 text-indigo-300/70">Buscando…</span>}
        </div>

        {filtered.length === 0 ? (
          <div className="py-20 text-center">
            <div className="mb-4 text-5xl">🔍</div>
            <div className="text-sm text-white/60">No se encontraron objetos</div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 sm:gap-4">
              {visibleItems.map((item) => (
                <ObjectCard
                  key={item.id}
                  item={item}
                  gifts={giftsByItemId.get(item.id) || NO_GIFTS}
                  heldPokemon={heldPokemonByItemId.get(Number(item.id)) || NO_GIFTS}
                  onOpenPokemon={openPokemon}
                />
              ))}
            </div>

            {visibleItems.length < filtered.length && (
              <div className="mt-6 flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
                  className="h-11 rounded-2xl bg-gradient-to-r from-indigo-400 to-purple-500 px-6 text-xs font-bold text-white shadow-[0_14px_30px_-14px_rgba(129,140,248,0.8)] transition active:scale-95"
                >
                  Cargar {Math.min(PAGE_SIZE, filtered.length - visibleItems.length)} más
                </button>
                <button
                  type="button"
                  onClick={() => setVisibleCount((count) => count + PAGE_SIZE * 5)}
                  className="rounded-xl px-4 py-1.5 text-[11px] font-semibold text-white/50 transition hover:text-white/80"
                >
                  Cargar 200
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default ObjectLocationsView;
