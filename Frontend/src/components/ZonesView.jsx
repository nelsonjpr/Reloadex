import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft, ArrowLeftRight, ChevronDown, Map, MapPin, Search,
} from 'lucide-react';
import { getAllZones } from '../data/zones';
import { encounterChance, encounterRarity } from '../data/encounterRarity';
import { spriteUrl } from '../utils/sprites';

const PAGE_SIZE = 24;
const POKEMON_PREVIEW = 24;

const normalize = (value) => String(value || '')
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .trim();

const encounterSummary = (encounter) => [
  encounter.level ? `Nv. ${encounter.level}` : '',
  encounter.when,
  String(encounter.detail || '').replace(/\s*·\s*super\s*raro/i, '').trim(),
].filter(Boolean).join(' · ');

function PokemonChip({ pokemon, onOpen }) {
  const first = pokemon.bestEncounter || pokemon.encounters[0] || {};
  const rarity = encounterRarity(first.weight, first.detail);
  const chance = encounterChance(first.weight);
  return (
    <button
      type="button"
      onClick={() => onOpen?.(pokemon.id)}
      className="premium-card flex min-w-0 items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] p-2 text-left transition hover:bg-white/[0.08] active:scale-[0.98]"
      aria-label={`Abrir la ficha de ${pokemon.displayName}`}
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/5 ring-1 ring-white/10">
        <img
          src={spriteUrl(pokemon.id)}
          alt=""
          loading="lazy"
          className="h-10 w-10 object-contain"
          onError={(event) => { event.currentTarget.style.visibility = 'hidden'; }}
        />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-[12px] font-semibold text-white/90">{pokemon.displayName}</span>
          {rarity && (
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ background: rarity.color }}
              title={`${rarity.label}${chance ? ` · ≈${chance}` : ''}`}
            />
          )}
        </span>
        <span className="mt-0.5 block truncate text-[10px] text-white/45">
          {encounterSummary(first) || 'Encuentro salvaje'}
        </span>
        {pokemon.encounters.length > 1 && (
          <span className="mt-0.5 block text-[9px] font-semibold text-white/35">
            +{pokemon.encounters.length - 1} encuentros
          </span>
        )}
      </span>
    </button>
  );
}

function ZoneCard({ zone, onOpenPokemon }) {
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? zone.pokemon : zone.pokemon.slice(0, POKEMON_PREVIEW);

  useEffect(() => { setShowAll(false); }, [zone.name]);

  return (
    <article className="app-card overflow-hidden rounded-[20px]">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 p-4 text-left transition hover:bg-white/[0.03]"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sky-400/10 text-sky-300 ring-1 ring-sky-300/20">
          <MapPin size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold text-white">{zone.name}</span>
          <span className="mt-0.5 block text-[11px] text-white/50">
            {zone.count} Pokémon · {zone.encounterCount} encuentros
            {zone.trades.length ? ` · ${zone.trades.length} intercambio${zone.trades.length === 1 ? '' : 's'}` : ''}
          </span>
        </span>
        <ChevronDown
          size={17}
          className={`shrink-0 text-white/45 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="border-t border-white/10 p-3">
          {zone.pokemon.length ? (
            <>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {visible.map((pokemon) => (
                  <PokemonChip key={pokemon.id} pokemon={pokemon} onOpen={onOpenPokemon} />
                ))}
              </div>
              {zone.pokemon.length > visible.length && (
                <button
                  type="button"
                  onClick={() => setShowAll(true)}
                  className="mt-2 w-full rounded-xl border border-white/10 bg-white/5 py-2 text-[11px] font-bold text-white/70 transition hover:bg-white/10"
                >
                  Ver los {zone.pokemon.length - visible.length} Pokémon restantes
                </button>
              )}
            </>
          ) : (
            <p className="px-1 py-2 text-xs text-white/50">Sin encuentros salvajes registrados.</p>
          )}

          {zone.trades.length > 0 && (
            <div className="mt-3 space-y-2">
              <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-amber-200/80">
                <ArrowLeftRight size={12} /> Intercambios en esta zona
              </p>
              {zone.trades.map((trade, index) => (
                <div
                  key={`${zone.name}-trade-${index}`}
                  className="rounded-2xl border border-amber-300/15 bg-amber-300/[0.05] px-3 py-2.5"
                >
                  <p className="text-[12px] font-semibold text-white/90">
                    {trade.npc || 'NPC'} · {trade.wants || '?'} <span className="text-white/35">→</span> {trade.gives || '?'}
                  </p>
                  {trade.detail && <p className="mt-0.5 text-[10px] text-white/50">{trade.detail}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </article>
  );
}

const ZonesView = ({ onBack, onOpenPokemon, target = null }) => {
  const [query, setQuery] = useState(target ? String(target) : '');
  const deferredQuery = useDeferredValue(query);
  const [filter, setFilter] = useState('todas');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useEffect(() => {
    if (target) {
      setQuery(String(target));
      setFilter('todas');
    }
  }, [target]);

  const zones = useMemo(() => getAllZones(), []);
  const routes = zones.filter((zone) => zone.isRoute).length;

  const searchIndex = useMemo(() => zones.map((zone) => ({
    zone,
    haystack: normalize([
      zone.name,
      ...zone.pokemon.map((pokemon) => pokemon.displayName),
      ...zone.trades.map((trade) => `${trade.wants} ${trade.gives}`),
    ].join(' ')),
  })), [zones]);

  const filtered = useMemo(() => {
    const q = normalize(deferredQuery);
    return searchIndex
      .filter(({ zone, haystack }) => {
        if (filter === 'rutas' && !zone.isRoute) return false;
        if (filter === 'lugares' && zone.isRoute) return false;
        return !q || haystack.includes(q);
      })
      .map(({ zone }) => zone);
  }, [deferredQuery, filter, searchIndex]);

  useEffect(() => { setVisibleCount(PAGE_SIZE); }, [deferredQuery, filter]);

  const shown = filtered.slice(0, visibleCount);
  const filters = [
    { key: 'todas', label: `Todas (${zones.length})` },
    { key: 'rutas', label: `Rutas (${routes})` },
    { key: 'lugares', label: `Lugares (${zones.length - routes})` },
  ];

  return (
    <div className="min-h-screen app-screen safe-bottom">
      <header className="rx-header">
        <div className="rx-header-inner">
          <button type="button" className="rx-back-button" onClick={onBack} aria-label="Volver">
            <ArrowLeft size={20} />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="rx-title">Zonas y rutas</h1>
            <p className="rx-subtitle">Todos los Pokémon capturables por lugar</p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-sky-400/10 text-sky-300 ring-1 ring-sky-300/20">
            <Map size={19} />
          </span>
        </div>
      </header>

      <main className="rx-section">
        <div className="mb-3 flex items-center gap-2">
          <label className="glass-effect flex min-w-0 flex-1 items-center gap-2 px-3 py-2">
            <Search size={16} className="shrink-0 text-white/50" aria-hidden="true" />
            <input
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Zona o Pokémon..."
              aria-label="Buscar zona o Pokémon"
              autoComplete="off"
              spellCheck={false}
              className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/35"
            />
          </label>
        </div>

        <div className="mb-4 flex flex-wrap gap-2">
          {filters.map(({ key, label }) => {
            const active = filter === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                aria-pressed={active}
                className="pill min-h-[36px] px-3 text-[11px] font-bold transition"
                style={active
                  ? { background: '#38bdf8', color: '#0b1220' }
                  : { background: 'rgba(255,255,255,0.06)', color: 'rgba(255,255,255,0.72)' }}
              >
                {label}
              </button>
            );
          })}
        </div>

        {shown.length ? (
          <div className="flex flex-col gap-3">
            {shown.map((zone) => (
              <ZoneCard key={zone.name} zone={zone} onOpenPokemon={onOpenPokemon} />
            ))}
            {visibleCount < filtered.length && (
              <button
                type="button"
                onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
                className="w-full rounded-xl border border-white/10 bg-white/5 py-3 text-xs font-bold text-white/70 transition hover:bg-white/10"
              >
                Mostrar más zonas ({filtered.length - visibleCount})
              </button>
            )}
          </div>
        ) : (
          <div className="app-card rounded-[20px] p-6 text-center text-sm text-white/55">
            No hay zonas que coincidan con la búsqueda.
          </div>
        )}
      </main>
    </div>
  );
};

export default ZonesView;
