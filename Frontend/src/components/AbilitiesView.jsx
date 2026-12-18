import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ArrowLeft, Search, Sparkles } from 'lucide-react';
import { abilities, searchAbilities, getPokemonByAbility } from '../data/abilities';
import { safeTop } from '../utils/safeArea';
import { spriteUrl } from '../utils/sprites';

const PAGE_SIZE = 60;

const AbilitiesView = ({ onBack, onOpenPokemon, viewState = {}, onViewStateChange }) => {
  const [expandedAbility, setExpandedAbility] = useState(viewState.expandedAbility ?? null);
  const [searchTerm, setSearchTerm] = useState(viewState.searchTerm ?? '');
  const deferredSearch = useDeferredValue(searchTerm);
  const [visibleCount, setVisibleCount] = useState(viewState.visibleCount ?? PAGE_SIZE);
  const [pokemonCount, setPokemonCount] = useState(12);
  const stateRef = useRef({});
  stateRef.current = { expandedAbility, searchTerm, visibleCount };

  useEffect(() => {
    window.scrollTo(0, Number(viewState.scrollY) || 0);
    let timer;
    const saveScroll = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => onViewStateChange?.({ ...stateRef.current, scrollY: window.scrollY }), 100);
    };
    window.addEventListener('scroll', saveScroll, { passive: true });
    return () => { window.removeEventListener('scroll', saveScroll); window.clearTimeout(timer); };
  }, []);

  useEffect(() => { onViewStateChange?.({ expandedAbility, searchTerm, visibleCount }); }, [expandedAbility, searchTerm, visibleCount, onViewStateChange]);

  // La búsqueda se calcula una sola vez por cambio diferido, no en cada frame.
  const filteredAbilities = useMemo(
    () => (deferredSearch ? searchAbilities(deferredSearch) : abilities),
    [deferredSearch],
  );
  const visibleAbilities = filteredAbilities.slice(0, visibleCount);

  useEffect(() => { setVisibleCount(PAGE_SIZE); }, [deferredSearch]);

  // Solo se consulta la lista completa de Pokémon cuando se abre una habilidad.
  const expandedPokemon = useMemo(
    () => (expandedAbility == null ? [] : getPokemonByAbility(expandedAbility)),
    [expandedAbility],
  );
  useEffect(() => { setPokemonCount(12); }, [expandedAbility]);
  const openPokemon = (pokemon) => {
    onViewStateChange?.({ ...stateRef.current, scrollY: window.scrollY });
    onOpenPokemon?.(pokemon);
  };

  return (
    <div className="min-h-screen app-screen safe-bottom">
      <div className="container mx-auto px-4 pb-8 max-w-4xl" style={safeTop(32)}>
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
          <div className="flex-1">
            <h1 className="text-xl font-bold tracking-[-0.03em]" style={{ color: 'var(--text)' }}>Habilidades</h1>
            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Base de datos completa</p>
          </div>
        </div>

        {/* Search MÁS COMPACTO */}
        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} size={16} />
          <input
            type="text"
            placeholder="Buscar habilidad..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              backgroundColor: 'var(--surface)',
              color: 'var(--text)',
              borderColor: 'var(--border)'
            }}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm placeholder:opacity-40 focus:outline-none focus:ring-2 focus:ring-purple-500/50 transition-colors"
          />
        </div>

        {/* Count MÁS COMPACTO */}
        <div className="text-center mb-4">
          <span className="glass-dark px-4 py-1.5 rounded-full text-[11px] font-semibold inline-block">
            <span style={{ color: 'var(--text-muted)' }}>Mostrando </span>
            <span className="text-purple-400 font-bold">{filteredAbilities.length}</span>
            <span style={{ color: 'var(--text-muted)' }}> habilidades</span>
          </span>
        </div>

        {/* Abilities List */}
        <div className="glass-dark rounded-3xl p-6">
          <div className="space-y-2">
            {visibleAbilities.map((ability) => {
              const expanded = expandedAbility === ability.id;
              return (
                <div
                  key={`${ability.id}-${ability.name}`}
                  className="glass-effect deferred-card rounded-xl overflow-hidden"
                  style={{ '--deferred-height': '68px' }}
                >
                  <button
                    onClick={() => setExpandedAbility(expanded ? null : ability.id)}
                    aria-expanded={expanded}
                    className="w-full p-4 flex items-center justify-between hover:bg-white/5 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center">
                        <Sparkles size={16} className="text-white" />
                      </div>
                      <span className="font-semibold text-white text-left">{ability.name}</span>
                    </div>
                    <ChevronDown
                      size={20}
                      className={`text-white/60 transition-transform ${expanded ? 'rotate-180' : ''}`}
                    />
                  </button>

                  {expanded && (
                    <div className="px-4 pb-4 pt-2 border-t border-white/10">
                      <p className="text-white/80 text-sm leading-relaxed mb-3">
                        {ability.description}
                      </p>
                      <div className="glass-dark rounded-lg p-3">
                        <div className="text-xs text-white/60 mb-2">Pokémon con esta habilidad:</div>
                        {expandedPokemon.length > 0 ? (
                          <>
                            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                              {expandedPokemon.slice(0, pokemonCount).map((pokemon) => (
                                <button key={`${pokemon.id}-${pokemon.name}`} type="button" onClick={() => openPokemon({ id: pokemon.id, name: pokemon.name })} aria-label={`Abrir ficha de ${pokemon.name}`} className="flex min-w-0 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.035] px-2 py-1.5 text-left transition hover:border-purple-400/40 hover:bg-purple-400/10 active:scale-[0.98]">
                                  <img src={spriteUrl(pokemon.id)} alt="" loading="lazy" className="h-9 w-9 shrink-0 object-contain" />
                                  <span className="truncate text-xs font-semibold text-white/85">{pokemon.name}</span>
                                </button>
                              ))}
                            </div>
                            {pokemonCount < expandedPokemon.length && (
                              <button type="button" onClick={() => setPokemonCount((count) => count + 24)} className="mt-3 w-full rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-purple-200 transition hover:bg-white/5">Ver más Pokémon ({expandedPokemon.length - pokemonCount})</button>
                            )}
                          </>
                        ) : (
                          <div className="text-sm text-white/40 italic">
                            Ninguno en la base de datos actual
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {visibleCount < filteredAbilities.length && (
            <div className="mt-5 flex justify-center">
              <button
                type="button"
                onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
                className="rounded-xl border border-white/10 bg-white/5 px-5 py-2.5 text-[11px] font-bold text-white/70 transition hover:bg-white/10 active:scale-95"
              >
                Mostrar {Math.min(PAGE_SIZE, filteredAbilities.length - visibleCount)} habilidades más
              </button>
            </div>
          )}

          {filteredAbilities.length === 0 && (
            <div className="text-center py-12">
              <div className="text-white/60">No se encontraron habilidades</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AbilitiesView;
