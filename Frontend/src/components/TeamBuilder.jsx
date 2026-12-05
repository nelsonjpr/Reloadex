import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft, BookOpen, Check, ChevronLeft, ChevronRight, Download, Pencil, Plus,
  Search, Sparkles, Trash2, Upload, Users, X, Zap,
} from 'lucide-react';
import { teamPokemon } from '../data/teamData';
import { allItems } from '../data/allItems';
import { learnsetMethods } from '../data/learnsets';
import { typeColor, typeName, spriteUrl, spriteFallbacks } from '../utils/sprites';
import { calculateStats, STAT_KEYS, STAT_LABELS, statsTotal } from '../utils/pokemonStats';
import {
  loadTeams, saveTeams, createTeam, createSlot, normalizeState, MAX_MOVES,
} from '../utils/teamStorage';
import {
  getLearnableMoves, moveLabel, movePpCost, moveType, sanitizeMoves,
} from '../utils/teamMoves';
import { safeBottom, safeTop } from '../utils/safeArea';

const PAGE_SIZE = 24;
const MAX_TEAMS = 12;
const MOVE_PAGE_SIZE = 80;

const normalize = (value) => String(value || '')
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .trim();

const Sprite = ({ pokemon, shiny, className = '' }) => {
  const [src, setSrc] = useState(() => spriteUrl(pokemon?.id, shiny, pokemon?.shinyFile));
  useEffect(() => {
    setSrc(spriteUrl(pokemon?.id, shiny, pokemon?.shinyFile));
  }, [pokemon?.id, pokemon?.shinyFile, shiny]);
  const fallbacks = useMemo(
    () => spriteFallbacks(pokemon?.id, shiny, pokemon?.shinyFile),
    [pokemon?.id, pokemon?.shinyFile, shiny],
  );
  return (
    <img
      src={src}
      alt={pokemon?.name || ''}
      className={className}
      loading="lazy"
      onError={() => setSrc((current) => {
        const index = fallbacks.indexOf(current);
        return index >= 0 && index + 1 < fallbacks.length ? fallbacks[index + 1] : current;
      })}
    />
  );
};

const Modal = ({ children, onClose, layer = 'z-[80]' }) => (
  <motion.div
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    className={`fixed inset-0 ${layer} flex items-end justify-center bg-black/75 sm:items-center`}
    onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
  >
    <motion.div
      initial={{ y: 28, opacity: 0, scale: 0.98 }}
      animate={{ y: 0, opacity: 1, scale: 1 }}
      exit={{ y: 20, opacity: 0, scale: 0.98 }}
      transition={{ type: 'spring', stiffness: 260, damping: 26 }}
      className="max-h-[93vh] w-full max-w-3xl overflow-y-auto rounded-t-[30px] border border-white/10 bg-[var(--surface-strong)] p-5 shadow-2xl sm:rounded-[30px] sm:p-6"
      style={safeBottom(20)}
    >
      {children}
    </motion.div>
  </motion.div>
);

/** Selector de hasta 4 movimientos aprendibles. Se renderiza fuera del modal de
 *  configuración para que el overlay anidado no quede atrapado por su scroll. */
const MovePicker = ({ pokemon, selected, onToggle, onClose }) => {
  const [method, setMethod] = useState('all');
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [visibleCount, setVisibleCount] = useState(MOVE_PAGE_SIZE);

  const moves = useMemo(() => getLearnableMoves(pokemon), [pokemon]);
  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const color = typeColor(pokemon?.types?.[0]);

  const counts = useMemo(() => {
    const result = { all: moves.length };
    for (const move of moves) {
      const seen = new Set();
      for (const via of move.methods) {
        if (seen.has(via.key)) continue;
        seen.add(via.key);
        result[via.key] = (result[via.key] || 0) + 1;
      }
    }
    return result;
  }, [moves]);

  const filtered = useMemo(() => {
    const q = normalize(deferredQuery);
    return moves.filter((move) => {
      if (method !== 'all' && !move.methods.some((via) => via.key === method)) return false;
      if (!q) return true;
      return normalize(move.name).includes(q)
        || normalize(move.internalName).includes(q)
        || String(move.id) === q;
    });
  }, [deferredQuery, method, moves]);

  useEffect(() => { setVisibleCount(MOVE_PAGE_SIZE); }, [deferredQuery, method]);

  const full = selected.length >= MAX_MOVES;
  const tabs = [{ key: 'all', short: 'Todos' }, ...learnsetMethods];

  return (
    <Modal layer="z-[90]" onClose={onClose}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold tracking-[-0.03em] text-white">
            Movimientos de {pokemon?.name}
          </h2>
          <p className="mt-0.5 text-[11px] text-white/50">
            Todos los que aprende en el juego · {moves.length} disponibles
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar movimientos"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.07] text-white/70"
        >
          <X size={18} />
        </button>
      </div>

      <p className={`mb-3 text-[11px] font-bold ${full ? 'text-amber-200' : 'text-white/50'}`}>
        {full
          ? `${selected.length}/${MAX_MOVES} elegidos · quita uno para cambiar`
          : `${selected.length}/${MAX_MOVES} elegidos`}
      </p>

      <div className="mb-3 grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap">
        {tabs.map((tab) => {
          const active = method === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setMethod(tab.key)}
              aria-pressed={active}
              className="pill min-h-[38px] px-2 text-[11px] font-bold transition sm:px-3"
              style={active
                ? { background: color, color: '#0b1220' }
                : { background: `${color}18`, color: 'rgba(255,255,255,0.78)' }}
            >
              {tab.short}
              <span className="ml-1 opacity-70">{counts[tab.key] || 0}</span>
            </button>
          );
        })}
      </div>

      <div className="mb-3 flex h-11 items-center gap-2 rounded-xl border border-white/10 bg-[var(--surface)] px-3 focus-within:border-violet-300/40">
        <Search size={15} className="shrink-0 text-white/40" />
        <input
          type="text"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar movimiento…"
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/35"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Limpiar búsqueda"
            className="shrink-0 rounded-lg p-1 text-white/45 hover:text-white"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {moves.length === 0 ? (
        <p className="rounded-2xl border border-white/10 bg-white/5 px-4 py-7 text-center text-sm text-white/55">
          La versión 1.9.3 no registra movimientos para este Pokémon.
        </p>
      ) : filtered.length === 0 ? (
        <p className="rounded-2xl border border-white/10 bg-white/5 px-4 py-7 text-center text-sm text-white/55">
          No hay movimientos con ese nombre.
        </p>
      ) : (
        <>
          <div className="max-h-[46vh] space-y-1.5 overflow-y-auto pr-1">
            {filtered.slice(0, visibleCount).map((move) => {
              const isSelected = selectedSet.has(move.id);
              const disabled = full && !isSelected;
              return (
                <button
                  key={move.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => onToggle(move.id)}
                  className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${
                    isSelected
                      ? 'border-violet-300/50 bg-violet-500/15'
                      : 'border-white/[0.06] bg-white/[0.03] hover:bg-white/[0.08]'
                  } ${disabled ? 'cursor-not-allowed opacity-45' : ''}`}
                >
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold text-white"
                    style={{ backgroundColor: move.type ? typeColor(move.type) : '#777777' }}
                  >
                    {move.type ? typeName(move.type).slice(0, 2) : '—'}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-white/90">
                      {move.name}
                    </span>
                    <span className="mt-0.5 flex flex-wrap gap-1">
                      {move.methods.map((via) => (
                        <span
                          key={`${via.key}-${via.detail}`}
                          className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] text-white/55"
                        >
                          {via.label}{via.detail ? ` · ${via.detail}` : ''}
                        </span>
                      ))}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    {move.power ? (
                      <span className="block text-[10px] text-white/45">Pot. {move.power}</span>
                    ) : null}
                    {move.ppCost ? (
                      <span className="block text-[10px] text-white/45">PP {move.ppCost}</span>
                    ) : null}
                  </span>
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                      isSelected ? 'border-violet-300 bg-violet-500 text-white' : 'border-white/20 text-transparent'
                    }`}
                  >
                    <Check size={14} />
                  </span>
                </button>
              );
            })}
          </div>
          {visibleCount < filtered.length && (
            <button
              type="button"
              onClick={() => setVisibleCount((count) => count + MOVE_PAGE_SIZE)}
              className="mt-3 w-full rounded-xl border border-white/10 bg-white/5 py-2 text-[11px] font-bold text-white/70 transition hover:bg-white/10"
            >
              Mostrar {Math.min(MOVE_PAGE_SIZE, filtered.length - visibleCount)} movimientos más
            </button>
          )}
        </>
      )}
    </Modal>
  );
};

export function TeamBuilder({ onBack, onRegisterOverlayBack }) {
  const [store, setStore] = useState(loadTeams);
  const [renaming, setRenaming] = useState(false);
  const [selectorSlot, setSelectorSlot] = useState(null);
  const [configSlot, setConfigSlot] = useState(null);
  const [movePickerOpen, setMovePickerOpen] = useState(false);
  const [pending, setPending] = useState(null);
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [itemQuery, setItemQuery] = useState('');
  const [itemListOpen, setItemListOpen] = useState(false);
  const deferredItemQuery = useDeferredValue(itemQuery);
  const [typeFilter, setTypeFilter] = useState('todos');
  const [page, setPage] = useState(1);

  const activeTeam = store.teams.find((team) => team.id === store.activeId) || store.teams[0];
  const byId = useMemo(() => new Map(teamPokemon.map((p) => [p.id, p])), []);

  useEffect(() => { saveTeams(store); }, [store]);
  useEffect(() => { setPage(1); }, [deferredSearch, typeFilter]);

  // El back físico cierra primero el modal abierto, sin salir del creador.
  useEffect(() => {
    if (!onRegisterOverlayBack) return undefined;
    onRegisterOverlayBack(() => {
      if (movePickerOpen) {
        setMovePickerOpen(false);
        return true;
      }
      if (configSlot !== null) {
        setConfigSlot(null);
        setPending(null);
        return true;
      }
      if (selectorSlot !== null) {
        setSelectorSlot(null);
        return true;
      }
      return false;
    });
    return () => onRegisterOverlayBack(null);
  }, [onRegisterOverlayBack, configSlot, selectorSlot, movePickerOpen]);

  const filtered = useMemo(() => {
    const q = normalize(deferredSearch);
    return teamPokemon.filter((p) => {
      if (typeFilter !== 'todos' && !(p.types || []).includes(typeFilter)) return false;
      if (!q) return true;
      return normalize(p.name).includes(q) || String(p.id).includes(q);
    });
  }, [deferredSearch, typeFilter]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const types = useMemo(() => [...new Set(teamPokemon.flatMap((p) => p.types || []))].sort(), []);

  // Busca en los 821 objetos del juego, no solo en los 76 equipables por regla.
  const itemMatches = useMemo(() => {
    const q = normalize(deferredItemQuery);
    const matches = q
      ? allItems.filter((item) => normalize(item.name).includes(q) || String(item.id) === q)
      : allItems;
    return matches.slice(0, 200);
  }, [deferredItemQuery]);

  const selectItem = (name) => {
    setPending((p) => ({ ...p, item: name || null }));
    setItemQuery(name || '');
    setItemListOpen(false);
  };

  const updateSlots = (slots) => {
    setStore((current) => ({
      ...current,
      teams: current.teams.map((team) => (team.id === current.activeId ? { ...team, slots } : team)),
    }));
  };

  const openSelector = (slotIndex) => {
    setSearch('');
    setTypeFilter('todos');
    setPage(1);
    setSelectorSlot(slotIndex);
  };

  const choosePokemon = (pokemon) => {
    const slot = activeTeam.slots[selectorSlot];
    const same = slot?.id === pokemon.id;
    setItemQuery(same ? slot.item || '' : '');
    setItemListOpen(false);
    setPending({
      pokemon,
      level: same ? slot.level : 50,
      shiny: same ? slot.shiny : false,
      ability: same ? slot.ability : (pokemon.abilities?.[0]?.name || null),
      item: same ? slot.item : null,
      moves: same ? sanitizeMoves(pokemon, slot.moves) : [],
    });
    setConfigSlot(selectorSlot);
    setSelectorSlot(null);
  };

  const editSlot = (slotIndex) => {
    const slot = activeTeam.slots[slotIndex];
    const pokemon = byId.get(slot.id);
    if (!pokemon) return openSelector(slotIndex);
    setItemQuery(slot.item || '');
    setItemListOpen(false);
    setPending({
      pokemon,
      level: slot.level,
      shiny: slot.shiny,
      ability: slot.ability || pokemon.abilities?.[0]?.name || null,
      item: slot.item || null,
      moves: sanitizeMoves(pokemon, slot.moves),
    });
    setConfigSlot(slotIndex);
  };

  const acceptSlot = () => {
    if (!pending || configSlot == null) return;
    const slots = [...activeTeam.slots];
    slots[configSlot] = createSlot(pending.pokemon, {
      ...pending,
      moves: sanitizeMoves(pending.pokemon, pending.moves),
    });
    updateSlots(slots);
    setMovePickerOpen(false);
    setConfigSlot(null);
    setPending(null);
  };

  const removeSlot = (slotIndex) => {
    const slots = [...activeTeam.slots];
    slots[slotIndex] = null;
    updateSlots(slots);
  };

  const addTeam = () => {
    if (store.teams.length >= MAX_TEAMS) return;
    const team = createTeam(store.teams.length + 1);
    setStore((current) => ({ activeId: team.id, teams: [...current.teams, team] }));
  };

  const deleteTeam = () => {
    if (store.teams.length <= 1) return;
    setStore((current) => {
      const teams = current.teams.filter((team) => team.id !== current.activeId);
      return { activeId: teams[0].id, teams };
    });
  };

  const renameTeam = (name) => {
    setStore((current) => ({
      ...current,
      teams: current.teams.map((team) => (
        team.id === current.activeId ? { ...team, name: name || team.name } : team
      )),
    }));
  };

  const exportTeams = () => {
    const blob = new Blob([JSON.stringify(store, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'reloadex-equipos.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  const importTeams = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        const normalized = normalizeState(parsed);
        if (!normalized) return;
        // Un archivo externo puede traer IDs de movimientos inventados; solo se
        // conservan los que el Pokémon realmente aprende según el juego.
        setStore({
          ...normalized,
          teams: normalized.teams.map((team) => ({
            ...team,
            slots: team.slots.map((slot) => (
              slot
                ? { ...slot, moves: sanitizeMoves(byId.get(slot.id), slot.moves) }
                : null
            )),
          })),
        });
      } catch { /* archivo no válido: se ignora */ }
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  const teamTypes = useMemo(() => [...new Set(
    activeTeam.slots.filter(Boolean).flatMap((slot) => byId.get(slot.id)?.types || []),
  )], [activeTeam.slots, byId]);

  const pendingStats = pending ? calculateStats(pending.pokemon, pending.level) : null;
  const pendingLearnableCount = useMemo(
    () => (pending ? getLearnableMoves(pending.pokemon).length : 0),
    [pending?.pokemon],
  );

  return (
    <div className="min-h-screen app-screen safe-bottom">
      <div className="mx-auto max-w-6xl px-4 pb-10" style={safeTop(24)}>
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
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-2xl font-semibold tracking-[-0.035em] text-white sm:text-4xl">
                Creador de equipos
              </h1>
              <p className="mt-0.5 text-xs tracking-[0.08em] text-white/50 sm:text-sm">
                Tu equipo de Pokémon Reloaded
              </p>
            </div>
            <button
              type="button"
              onClick={exportTeams}
              aria-label="Exportar equipos"
              className="flex h-11 w-11 items-center justify-center rounded-2xl glass-effect transition hover:bg-white/10 active:scale-95"
            >
              <Download size={18} />
            </button>
            <label
              aria-label="Importar equipos"
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-2xl glass-effect transition hover:bg-white/10 active:scale-95"
            >
              <Upload size={18} />
              <input type="file" accept="application/json" className="hidden" onChange={importTeams} />
            </label>
          </div>
        </header>

        {/* Pestañas de equipos */}
        <div className="mb-5 flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {store.teams.map((team) => (
            <button
              key={team.id}
              type="button"
              onClick={() => setStore((current) => ({ ...current, activeId: team.id }))}
              className={`shrink-0 rounded-2xl border px-3.5 py-2 text-xs font-semibold transition ${
                team.id === activeTeam.id
                  ? 'border-violet-300/40 bg-violet-500/25 text-white shadow-[0_6px_18px_rgba(139,92,246,0.25)]'
                  : 'border-white/10 bg-white/[0.04] text-white/65 hover:bg-white/10'
              }`}
            >
              <Users size={13} className="mr-1.5 inline" />
              {team.name}
              <span className="ml-1.5 opacity-50">{team.slots.filter(Boolean).length}/6</span>
            </button>
          ))}
          {store.teams.length < MAX_TEAMS && (
            <button
              type="button"
              onClick={addTeam}
              aria-label="Nuevo equipo"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-dashed border-white/20 text-white/60 transition hover:border-violet-300/50 hover:text-white"
            >
              <Plus size={17} />
            </button>
          )}
        </div>

        {/* Nombre del equipo */}
        <div className="mb-5 flex items-center gap-2">
          {renaming ? (
            <input
              autoFocus
              value={activeTeam.name}
              onChange={(event) => renameTeam(event.target.value)}
              onBlur={() => setRenaming(false)}
              onKeyDown={(event) => { if (event.key === 'Enter') setRenaming(false); }}
              className="h-10 w-full max-w-xs rounded-xl border border-white/15 bg-white/[0.06] px-3 text-sm font-semibold text-white outline-none focus:border-violet-300/50"
            />
          ) : (
            <button
              type="button"
              onClick={() => setRenaming(true)}
              className="group flex items-center gap-2 text-lg font-semibold tracking-[-0.02em] text-white"
            >
              {activeTeam.name}
              <Pencil size={14} className="text-white/35 transition group-hover:text-violet-200" />
            </button>
          )}
          <span className="rounded-lg bg-white/[0.06] px-2 py-1 text-[10px] font-bold text-white/50">
            {activeTeam.slots.filter(Boolean).length}/6
          </span>
          {store.teams.length > 1 && (
            <button
              type="button"
              onClick={deleteTeam}
              aria-label="Eliminar equipo"
              className="ml-auto flex h-9 w-9 items-center justify-center rounded-xl text-white/40 transition hover:bg-rose-500/15 hover:text-rose-200"
            >
              <Trash2 size={16} />
            </button>
          )}
        </div>

        {/* Slots */}
        <div className="team-grid-optimized">
          {activeTeam.slots.map((slot, index) => {
            const pokemon = slot ? byId.get(slot.id) : null;
            const stats = slot ? calculateStats(pokemon, slot.level) : null;
            return (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(index * 0.03, 0.2) }}
                className={`relative overflow-hidden rounded-[24px] border p-4 ${
                  pokemon
                    ? 'border-white/[0.08] bg-[var(--surface)]'
                    : 'border-dashed border-white/15 bg-[var(--surface-strong)]'
                }`}
              >
                <p className="absolute right-4 top-3 text-[10px] font-bold tracking-[0.14em] text-white/25">
                  {index + 1}
                </p>
                {pokemon ? (
                  <>
                    <div className="flex items-center gap-3">
                      <Sprite
                        pokemon={pokemon}
                        shiny={slot.shiny}
                        className="h-20 w-20 shrink-0 object-contain"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-semibold text-white">{pokemon.name}</p>
                        <p className="font-mono text-[11px] font-bold text-[#C0C0C0]">
                          #{String(pokemon.id).padStart(4, '0')}
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {(pokemon.types || []).map((type) => (
                            <span
                              key={type}
                              className="rounded-md px-1.5 py-0.5 text-[9px] font-bold text-white"
                              style={{ backgroundColor: typeColor(type) }}
                            >
                              {typeName(type)}
                            </span>
                          ))}
                        </div>
                      </div>
                      <span className="rounded-lg bg-violet-500/20 px-2 py-1 text-[11px] font-bold text-violet-100">
                        Nv. {slot.level}
                      </span>
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-1.5 text-[10px] text-white/55">
                      <span>PS <b className="text-white/85">{stats.hp}</b></span>
                      <span>At <b className="text-white/85">{stats.attack}</b></span>
                      <span>De <b className="text-white/85">{stats.defense}</b></span>
                      <span>AtE <b className="text-white/85">{stats.spAttack}</b></span>
                      <span>DeE <b className="text-white/85">{stats.spDefense}</b></span>
                      <span>Ve <b className="text-white/85">{stats.speed}</b></span>
                    </div>
                    {(slot.item || slot.ability || slot.shiny) && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] text-white/50">
                        {slot.item && (
                          <span className="rounded-md bg-amber-400/15 px-1.5 py-0.5 text-amber-100">
                            {slot.item}
                          </span>
                        )}
                        {slot.ability && (
                          <span className="rounded-md bg-sky-400/15 px-1.5 py-0.5 text-sky-100">
                            {slot.ability}
                          </span>
                        )}
                        {slot.shiny && <Sparkles size={13} className="text-yellow-300" />}
                      </div>
                    )}
                    {slot.moves?.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {slot.moves.map((id) => (
                          <span
                            key={id}
                            className="rounded-md px-1.5 py-0.5 text-[9px] font-bold text-white"
                            style={{ backgroundColor: typeColor(moveType(id)) }}
                          >
                            {moveLabel(id)}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        onClick={() => editSlot(index)}
                        className="flex-1 rounded-xl bg-white/[0.07] py-2 text-[11px] font-bold text-white/80 transition hover:bg-white/[0.12]"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSlot(index)}
                        aria-label="Quitar Pokémon"
                        className="flex h-8 w-9 items-center justify-center rounded-xl bg-white/[0.05] text-white/45 transition hover:bg-rose-500/20 hover:text-rose-200"
                      >
                        <X size={15} />
                      </button>
                    </div>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => openSelector(index)}
                    className="flex h-full min-h-[184px] w-full flex-col items-center justify-center gap-2 text-white/40 transition hover:text-violet-200"
                  >
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.06]">
                      <Plus size={22} />
                    </span>
                    <span className="text-xs font-semibold">Elige un Pokémon</span>
                  </button>
                )}
              </motion.div>
            );
          })}
        </div>

        {teamTypes.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-1.5">
            <Zap size={13} className="mr-1 text-white/40" />
            {teamTypes.map((type) => (
              <span
                key={type}
                className="rounded-md px-2 py-0.5 text-[10px] font-bold text-white"
                style={{ backgroundColor: typeColor(type) }}
              >
                {typeName(type)}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Selector de Pokémon */}
      <AnimatePresence>
        {selectorSlot !== null && (
          <Modal onClose={() => setSelectorSlot(null)}>
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold tracking-[-0.03em] text-white">
                  Elige un Pokémon
                </h2>
                <p className="mt-0.5 text-[11px] text-white/50">
                  Puesto {selectorSlot + 1} · {filtered.length} disponibles
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectorSlot(null)}
                aria-label="Cerrar"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.07] text-white/70"
              >
                <X size={18} />
              </button>
            </div>

            <div className="relative mb-3">
              <Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/45" />
              <input
                autoFocus
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar por nombre o número…"
                className="h-11 w-full rounded-2xl border border-white/10 bg-white/[0.05] pl-11 pr-4 text-sm text-white placeholder-white/35 outline-none focus:border-violet-300/40"
              />
            </div>

            <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <button
                type="button"
                onClick={() => setTypeFilter('todos')}
                className={`shrink-0 rounded-lg px-2.5 py-1 text-[10px] font-bold ${
                  typeFilter === 'todos' ? 'bg-white/20 text-white' : 'bg-white/[0.06] text-white/55'
                }`}
              >
                Todos
              </button>
              {types.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setTypeFilter(type)}
                  className={`shrink-0 rounded-lg px-2.5 py-1 text-[10px] font-bold text-white transition ${
                    typeFilter === type ? 'ring-2 ring-white/70' : 'opacity-70 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: typeColor(type) }}
                >
                  {typeName(type)}
                </button>
              ))}
            </div>

            <div className="grid max-h-[46vh] grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-6">
              {visible.map((pokemon) => (
                <button
                  key={pokemon.id}
                  type="button"
                  onClick={() => choosePokemon(pokemon)}
                  className="flex flex-col items-center rounded-2xl border border-white/[0.07] bg-[var(--surface)] p-2 transition hover:border-violet-300/40 hover:bg-violet-500/15"
                >
                  <Sprite
                    pokemon={pokemon}
                    shiny={false}
                    className="h-14 w-14 object-contain"
                  />
                  <span className="mt-1 w-full truncate text-center text-[11px] font-semibold text-white/90">
                    {pokemon.name}
                  </span>
                  <span className="font-mono text-[9px] font-bold text-[#C0C0C0]">
                    #{String(pokemon.id).padStart(4, '0')}
                  </span>
                </button>
              ))}
              {visible.length === 0 && (
                <p className="col-span-full py-10 text-center text-sm text-white/50">
                  No se encontraron Pokémon
                </p>
              )}
            </div>

            <div className="mt-4 flex items-center justify-between text-[11px] text-white/55">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="flex items-center gap-1 rounded-xl px-3 py-2 transition hover:bg-white/10 disabled:opacity-30"
              >
                <ChevronLeft size={15} /> Anterior
              </button>
              <span className="tabular-nums">
                Página {currentPage} de {pageCount}
              </span>
              <button
                type="button"
                disabled={currentPage >= pageCount}
                onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
                className="flex items-center gap-1 rounded-xl px-3 py-2 transition hover:bg-white/10 disabled:opacity-30"
              >
                Siguiente <ChevronRight size={15} />
              </button>
            </div>
          </Modal>
        )}
      </AnimatePresence>

      {/* Configuración del Pokémon */}
      <AnimatePresence>
        {configSlot !== null && pending && (
          <Modal onClose={() => { setMovePickerOpen(false); setConfigSlot(null); setPending(null); }}>
            <div className="mb-5 flex items-start gap-4">
              <div className="rounded-[22px] bg-white/[0.05] p-2">
                <Sprite
                  pokemon={pending.pokemon}
                  shiny={pending.shiny}
                  className="h-24 w-24 object-contain"
                />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-xl font-semibold tracking-[-0.03em] text-white">
                  {pending.pokemon.name}
                </h2>
                <p className="font-mono text-[11px] font-bold text-[#C0C0C0]">
                  #{String(pending.pokemon.id).padStart(4, '0')} · Puesto {configSlot + 1}
                </p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {(pending.pokemon.types || []).map((type) => (
                    <span
                      key={type}
                      className="rounded-md px-2 py-0.5 text-[10px] font-bold text-white"
                      style={{ backgroundColor: typeColor(type) }}
                    >
                      {typeName(type)}
                    </span>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => { setMovePickerOpen(false); setConfigSlot(null); setPending(null); }}
                aria-label="Cerrar"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.07] text-white/70"
              >
                <X size={18} />
              </button>
            </div>

            {/* Nivel */}
            <div className="mb-4 rounded-2xl border border-white/[0.07] bg-[var(--surface)] p-4">
              <div className="mb-2 flex items-center justify-between">
                <label htmlFor="team-level" className="text-xs font-bold uppercase tracking-[0.1em] text-white/55">
                  Nivel
                </label>
                <input
                  id="team-level-number"
                  type="number"
                  min="1"
                  max="100"
                  value={pending.level}
                  onChange={(event) => setPending((p) => ({
                    ...p,
                    level: Math.min(100, Math.max(1, Number(event.target.value) || 1)),
                  }))}
                  className="w-16 rounded-lg border border-white/10 bg-white/[0.06] px-2 py-1 text-center text-sm font-bold text-white outline-none"
                />
              </div>
              <input
                id="team-level"
                type="range"
                min="1"
                max="100"
                value={pending.level}
                onChange={(event) => setPending((p) => ({ ...p, level: Number(event.target.value) }))}
                className="w-full accent-violet-400"
              />
            </div>

            {/* Shiny */}
            <div className="mb-4 flex items-center justify-between rounded-2xl border border-white/[0.07] bg-[var(--surface)] p-4">
              <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.1em] text-white/55">
                <Sparkles size={15} className="text-yellow-300" /> Shiny
              </span>
              <div className="flex gap-1 rounded-xl bg-black/25 p-1">
                {[false, true].map((value) => (
                  <button
                    key={String(value)}
                    type="button"
                    onClick={() => setPending((p) => ({ ...p, shiny: value }))}
                    className={`rounded-lg px-4 py-1.5 text-[11px] font-bold transition ${
                      pending.shiny === value ? 'bg-violet-500/40 text-white' : 'text-white/50 hover:text-white'
                    }`}
                  >
                    {value ? 'Sí' : 'No'}
                  </button>
                ))}
              </div>
            </div>

            {/* Habilidad y objeto */}
            <div className="mb-4 grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.1em] text-white/50">
                  Habilidad
                </span>
                <select
                  value={pending.ability || ''}
                  onChange={(event) => setPending((p) => ({ ...p, ability: event.target.value || null }))}
                  className="h-11 w-full rounded-xl border border-white/10 bg-[var(--surface)] px-3 text-sm text-white outline-none focus:border-violet-300/40"
                >
                  {(pending.pokemon.abilities || []).map((ability) => (
                    <option key={ability.name} value={ability.name}>
                      {ability.name}{ability.hidden ? ' (oculta)' : ''}
                    </option>
                  ))}
                </select>
              </label>
              <div className="relative block">
                <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.1em] text-white/50">
                  Objeto equipado · {allItems.length} objetos
                </span>
                <div className="flex h-11 items-center gap-2 rounded-xl border border-white/10 bg-[var(--surface)] px-3 focus-within:border-violet-300/40">
                  <Search size={15} className="shrink-0 text-white/40" />
                  <input
                    id="team-item"
                    type="text"
                    value={itemQuery}
                    placeholder="Buscar objeto…"
                    autoComplete="off"
                    onChange={(event) => {
                      setItemQuery(event.target.value);
                      setItemListOpen(true);
                    }}
                    onFocus={() => setItemListOpen(true)}
                    onKeyDown={(event) => {
                      if (event.key === 'Escape') setItemListOpen(false);
                      if (event.key === 'Enter' && itemMatches.length) {
                        event.preventDefault();
                        selectItem(itemMatches[0].name);
                      }
                    }}
                    className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/35"
                  />
                  {pending.item && (
                    <button
                      type="button"
                      aria-label="Quitar objeto"
                      onClick={() => selectItem(null)}
                      className="shrink-0 rounded-lg p-1 text-white/45 transition hover:bg-white/10 hover:text-white"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
                {itemListOpen && (
                  <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-60 overflow-y-auto rounded-xl border border-white/10 bg-[var(--surface)] p-1 shadow-2xl">
                    <button
                      type="button"
                      onClick={() => selectItem(null)}
                      className="w-full rounded-lg px-3 py-2 text-left text-sm text-white/55 transition hover:bg-white/10 hover:text-white"
                    >
                      Ninguno
                    </button>
                    {itemMatches.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => selectItem(item.name)}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition hover:bg-violet-500/20 ${
                          pending.item === item.name ? 'bg-violet-500/15 text-violet-100' : 'text-white/85'
                        }`}
                      >
                        <span className="truncate">{item.name}</span>
                        <span className="shrink-0 text-[10px] text-white/35">#{item.id} · {item.category}</span>
                      </button>
                    ))}
                    {itemMatches.length === 0 && (
                      <p className="px-3 py-2 text-xs text-white/45">No hay objetos con ese nombre.</p>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Movimientos aprendibles */}
            <div className="mb-4 rounded-2xl border border-white/[0.07] bg-[var(--surface)] p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.1em] text-white/55">
                  <BookOpen size={14} /> Movimientos · {(pending.moves || []).length}/{MAX_MOVES}
                </span>
                {pendingLearnableCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setMovePickerOpen(true)}
                    className="rounded-xl bg-violet-500/20 px-3 py-1.5 text-[11px] font-bold text-violet-100 transition hover:bg-violet-500/30"
                  >
                    Elegir movimientos
                  </button>
                )}
              </div>
              {pendingLearnableCount === 0 ? (
                <p className="rounded-xl border border-dashed border-white/10 px-3 py-3 text-xs text-white/45">
                  La versión 1.9.3 no registra movimientos para este Pokémon.
                </p>
              ) : (pending.moves || []).length ? (
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {Array.from({ length: MAX_MOVES }, (_, index) => {
                    const id = pending.moves[index];
                    return id ? (
                      <button
                        key={index}
                        type="button"
                        onClick={() => setMovePickerOpen(true)}
                        className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.04] px-2.5 py-2 text-left transition hover:bg-white/[0.08]"
                      >
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: typeColor(moveType(id)) }}
                        />
                        <span className="min-w-0 flex-1 truncate text-xs font-semibold text-white/85">
                          {moveLabel(id)}
                        </span>
                        {movePpCost(id) != null && (
                          <span className="shrink-0 text-[9px] text-white/40">PP {movePpCost(id)}</span>
                        )}
                      </button>
                    ) : (
                      <button
                        key={index}
                        type="button"
                        onClick={() => setMovePickerOpen(true)}
                        className="rounded-xl border border-dashed border-white/10 px-2.5 py-2 text-left text-[11px] text-white/35 transition hover:border-violet-300/30 hover:text-white/60"
                      >
                        Puesto {index + 1} · vacío
                      </button>
                    );
                  })}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setMovePickerOpen(true)}
                  className="w-full rounded-xl border border-dashed border-white/10 px-3 py-3 text-xs text-white/45 transition hover:border-violet-300/30 hover:text-white/70"
                >
                  Elige hasta 4 movimientos de {pendingLearnableCount} disponibles
                </button>
              )}
            </div>

            {/* Estadísticas calculadas */}
            <div className="mb-5 rounded-2xl border border-white/[0.07] bg-[var(--surface)] p-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-white/50">
                  Estadísticas en combate
                </p>
                <p className="text-[11px] font-semibold text-violet-200 tabular-nums">
                  Total {statsTotal(pendingStats)}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
                {STAT_KEYS.map((key) => (
                  <div key={key} className="flex items-center justify-between text-[12px]">
                    <span className="text-white/50">{STAT_LABELS[key]}</span>
                    <span className="font-semibold tabular-nums text-white/90">{pendingStats[key]}</span>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[10px] text-white/35">
                Cálculo original de Pokémon Reloaded (IV máximo, naturaleza neutral).
              </p>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => { setMovePickerOpen(false); setConfigSlot(null); setPending(null); }}
                className="flex-1 rounded-2xl border border-white/10 bg-white/[0.05] py-3 text-sm font-bold text-white/70 transition hover:bg-white/10"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={acceptSlot}
                className="flex flex-[2] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-violet-500 to-fuchsia-500 py-3 text-sm font-bold text-white shadow-[0_10px_30px_-10px_rgba(139,92,246,0.7)] transition hover:brightness-110 active:scale-[0.99]"
              >
                <Check size={17} /> Aceptar
              </button>
            </div>
          </Modal>
        )}
      </AnimatePresence>

      {/* Selector de movimientos, por encima del modal de configuración */}
      <AnimatePresence>
        {movePickerOpen && pending && (
          <MovePicker
            pokemon={pending.pokemon}
            selected={pending.moves || []}
            onToggle={(id) => setPending((current) => {
              if (!current) return current;
              const moves = current.moves || [];
              if (moves.includes(id)) {
                return { ...current, moves: moves.filter((moveId) => moveId !== id) };
              }
              if (moves.length >= MAX_MOVES) return current;
              return { ...current, moves: [...moves, id] };
            })}
            onClose={() => setMovePickerOpen(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
