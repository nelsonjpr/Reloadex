import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { ArrowDownUp, ArrowLeft, List, Medal, Search } from 'lucide-react';
import { pokemonData } from '../data/pokemonIndex';
import { statsTotal } from '../utils/pokemonStats';
import { spriteFallbacks, spriteUrl } from '../utils/sprites';
import { safeTop } from '../utils/safeArea';

const PAGE_SIZE = 40;

const normalize = (value) => String(value || '')
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .trim();

// Una sola vez se calcula el total de estadísticas base de las 1561 entradas
// del índice ligero (base, megas, Gigamax y formas alternativas).
const RANKED = pokemonData.map((pokemon) => ({
  ...pokemon,
  total: statsTotal(pokemon.stats),
}));
// El generador marca como 'forme' TODOS los IDs >= 2001, aunque muchos son
// especies nuevas y no variantes (Eternatus, Grookey, Silvally...). Para Tops
// cuenta como base la primera entrada de cada nombre sin baseForm ni etiqueta
// de forma: las demás siguen siendo variantes.
const FIRST_ID_BY_NAME = new Map();
for (const pokemon of RANKED) {
  const key = normalize(pokemon.name);
  const previous = FIRST_ID_BY_NAME.get(key);
  if (previous == null || pokemon.id < previous) FIRST_ID_BY_NAME.set(key, pokemon.id);
}

const isBaseSpecies = (pokemon) => pokemon.form === 'base'
  || (pokemon.form === 'forme'
    && pokemon.id < 100000
    && !pokemon.baseForm
    && !pokemon.formLabel
    && FIRST_ID_BY_NAME.get(normalize(pokemon.name)) === pokemon.id);

const BASE = RANKED.filter(isBaseSpecies);
const SEARCH_INDEX = RANKED.map((pokemon) => ({
  pokemon,
  haystack: normalize([
    pokemon.name,
    pokemon.displayName || '',
    pokemon.formLabel || '',
    pokemon.id,
    String(pokemon.id).padStart(4, '0'),
  ].join(' ')),
}));

const MEDALS = {
  1: { color: '#ffd700', glow: 'rgba(255, 215, 0, 0.5)', label: 'Oro' },
  2: { color: '#d6d6d6', glow: 'rgba(214, 214, 214, 0.45)', label: 'Plata' },
  3: { color: '#cd7f32', glow: 'rgba(205, 127, 50, 0.5)', label: 'Bronce' },
};

const formSuffix = (pokemon) => {
  if (isBaseSpecies(pokemon)) return '';
  if (pokemon.formLabel) return pokemon.formLabel;
  const variant = (pokemon.variants || []).find((item) => Number(item.id) === Number(pokemon.id));
  return variant?.label || '';
};

// Igual que en el Comparador: URL derivada durante el render, sin useEffect
// adicional por sprite. Solo se montan las filas visibles.
const Sprite = React.memo(({ pokemon, className }) => {
  const id = pokemon.id;
  const shinyFile = pokemon.sprite?.shinyFile;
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

const RankRow = React.memo(({ pokemon, position }) => {
  const suffix = formSuffix(pokemon);
  const medal = MEDALS[position];
  return (
    <li className="glass-effect flex min-w-0 items-center gap-3 p-2.5">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center bg-black/40">
        <Sprite pokemon={pokemon} className="h-11 w-11 object-contain" />
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold text-white">{pokemon.name}</p>
        {suffix && (
          <p className="truncate text-[10px] text-white/45">{suffix}</p>
        )}
      </div>

      {medal ? (
        <span
          className="pill flex shrink-0 items-center gap-1 !px-2 !py-1 !tracking-normal"
          style={{
            background: `linear-gradient(135deg, ${medal.color} 0%, #050505 170%)`,
            borderColor: medal.color,
            color: '#fff',
            boxShadow: `0 0 12px ${medal.glow}`,
          }}
          title={`Medalla ${medal.label}`}
        >
          <Medal size={15} style={{ color: medal.color }} aria-hidden="true" />
          <span className="!text-[11px]">{position}</span>
        </span>
      ) : (
        <span className="shrink-0 font-mono text-xs font-bold text-white/55">#{position}</span>
      )}

      <span className="shrink-0 text-right">
        <span className="block font-mono text-lg font-black leading-none text-[#facc15]">
          {pokemon.total}
        </span>
        <span className="text-[9px] font-bold uppercase tracking-[0.12em] text-white/35">Total</span>
      </span>
    </li>
  );
});

export default function TopsView({ onBack }) {
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [descending, setDescending] = useState(true);
  const [includeVariants, setIncludeVariants] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const ranked = useMemo(() => {
    const q = normalize(deferredQuery);
    const pool = q
      ? SEARCH_INDEX.filter(({ haystack }) => haystack.includes(q)).map(({ pokemon }) => pokemon)
      : (includeVariants ? RANKED : BASE);
    return [...pool].sort((a, b) => (
      (descending ? b.total - a.total : a.total - b.total)
      || a.name.localeCompare(b.name, 'es')
      || a.id - b.id
    ));
  }, [deferredQuery, includeVariants, descending]);

  useEffect(() => setVisibleCount(PAGE_SIZE), [deferredQuery, includeVariants, descending]);

  const shown = ranked.slice(0, visibleCount);

  return (
    <div className="min-h-screen app-screen safe-bottom">
      <div className="container mx-auto max-w-3xl px-4 pb-8" style={safeTop(24)}>
        <div className="mb-5 grid grid-cols-[40px_1fr_40px] items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Volver"
            className="glass-effect flex h-10 w-10 items-center justify-center text-white transition hover:text-white active:scale-95"
          >
            <ArrowLeft size={19} />
          </button>
          <h1 className="text-center text-2xl font-bold tracking-[0.12em] text-white">Tops</h1>
          <span aria-hidden="true" />
        </div>

        <div className="mb-3 flex items-center gap-2">
          <label className="glass-effect flex min-w-0 flex-1 items-center gap-2 px-3 py-2">
            <Search size={16} className="shrink-0 text-white/50" aria-hidden="true" />
            <input
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="nombre..."
              aria-label="Buscar Pokémon en el ranking"
              autoComplete="off"
              spellCheck={false}
              className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder:text-white/40 focus:outline-none"
            />
          </label>
          <button
            type="button"
            onClick={() => setDescending((value) => !value)}
            aria-label={descending ? 'Ordenar de menor a mayor' : 'Ordenar de mayor a menor'}
            title={descending ? 'Mayor a menor' : 'Menor a mayor'}
            className="glass-effect flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#d8b4fe] transition hover:border-[var(--crimson)] hover:text-white active:scale-95"
          >
            <ArrowDownUp size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setIncludeVariants((value) => !value)}
            aria-pressed={includeVariants}
            className={`pill cyber-panel--interactive flex items-center gap-1.5 !px-3 !py-1.5 !tracking-normal ${
              includeVariants ? '' : 'text-white/55'
            }`}
            style={includeVariants
              ? {
                background: 'linear-gradient(135deg, #7c3aed 0%, #c026d3 100%)',
                borderColor: '#d8b4fe',
                boxShadow: '0 0 14px rgba(192, 38, 211, 0.45)',
                color: '#fff',
              }
              : undefined}
          >
            <List size={14} aria-hidden="true" />
            Variantes
          </button>
          <p className="text-[11px] font-semibold text-white/45">
            Total: <span className="font-mono text-white/75">{ranked.length}</span> Pokémon
          </p>
        </div>

        {ranked.length ? (
          <>
            <ol className="space-y-2">
              {shown.map((pokemon, index) => (
                <RankRow key={pokemon.id} pokemon={pokemon} position={index + 1} />
              ))}
            </ol>

            {visibleCount < ranked.length && (
              <button
                type="button"
                onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
                className="cyber-panel cyber-panel--interactive mt-4 w-full py-2.5 text-xs font-bold uppercase tracking-[0.12em] text-white/75"
              >
                Mostrar {Math.min(PAGE_SIZE, ranked.length - visibleCount)} más
              </button>
            )}
          </>
        ) : (
          <div className="cyber-panel p-6 text-center text-xs text-white/50">
            No hay Pokémon que coincidan con la búsqueda
          </div>
        )}
      </div>
    </div>
  );
}
