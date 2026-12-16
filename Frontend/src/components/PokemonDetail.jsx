import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Volume2, Sparkles, ArrowLeft, ChevronDown, BookOpen, Heart,
  BarChart3, Layers, Ruler, Weight, Dna, Egg,
  ShieldCheck, ShieldAlert, FileText, Activity, MapPin, ArrowLeftRight, Info as InfoIcon,
  Sun, Moon, Clock, Pencil, Footprints, TrendingUp, Target, ChevronRight,
  Package,
} from 'lucide-react';
import {
  typeColor, typeName, typeIcon, spriteUrl, spriteFallbacks,
  typeIconHd, formatId, baseFormId, safeStats,
} from '../utils/sprites';
import { pokemonData } from '../data/pokemon';
import { abilityNameEs } from '../data/abilityNames.es';
import { getAbility } from '../data/abilities';
import { effectivenessGroups } from '../data/typeChart';
import EvolutionTree, { normalizeLink } from './EvolutionTree';
import { safeTop } from '../utils/safeArea';
import { getFormGroup } from '../utils/formGroups';
import { getPokemonAreas, getPokemonAreaRaw } from '../data/pokemonAreas';
import { heldItemsByPokemonId } from '../data/pokemonHeldItems';
import { getLegendaryArea } from '../data/legendaryAreas';
import { encounterChance, encounterRarity } from '../data/encounterRarity';
import { getZoneMates, pickBestEncounter } from '../data/zones';
import { isEditMode } from '../api/auth';
import { useDatasetsVersion } from '../api/useDatasetsVersion';
import {
  loadFavorites,
  toggleFavoriteId,
  FAVORITES_EVENT,
} from '../utils/favoritesStorage';
import PokemonEditModal from './PokemonEditModal';
import PokemonAreaMap from './PokemonAreaMap';

const PokemonMovesPanel = lazy(() => import('./PokemonMovesPanel'));

// =============================================================
// Reloadex — ficha móvil moderna (datos reales de Pokémon Reloaded)
// =============================================================
const MAX_STAT = 255;
const STAT_ORDER = [
  ['hp', 'PS'], ['attack', 'Ataque'], ['defense', 'Defensa'],
  ['spAttack', 'At. Esp.'], ['spDefense', 'Def. Esp.'], ['speed', 'Velocidad'],
];

const parseHex = (hex) => {
  const value = String(hex || '').replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(value)) return { r: 100, g: 116, b: 139 };
  return {
    r: parseInt(value.slice(0, 2), 16),
    g: parseInt(value.slice(2, 4), 16),
    b: parseInt(value.slice(4, 6), 16),
  };
};

// amount > 0 aclara, amount < 0 oscurece. Mantiene el color del tipo.
const adjustColor = (hex, amount) => {
  const { r, g, b } = parseHex(hex);
  const channel = (c) => {
    const next = amount < 0 ? c * (1 + amount) : c + (255 - c) * amount;
    return Math.round(Math.min(255, Math.max(0, next))).toString(16).padStart(2, '0');
  };
  return `#${channel(r)}${channel(g)}${channel(b)}`;
};

const readableText = (hex) => {
  const { r, g, b } = parseHex(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62 ? '#0b1220' : '#ffffff';
};

const CRY_FILES = new Set(
  pokemonData.flatMap((p) => (p.sprite?.cryFile ? [String(p.sprite.cryFile)] : [])),
);

const cryCandidates = (p) => {
  const id = Number(p?.id);
  if (!Number.isFinite(id)) return [];
  const base = baseFormId(id);
  const ids = id >= 100000 ? [id, base] : [id];
  const names = p?.sprite?.cryFile ? [String(p.sprite.cryFile)] : [];
  for (const n of ids) {
    names.push(`${n}.mp3`, `${String(n).padStart(3, '0')}.mp3`);
  }
  return [...new Set(names)];
};

const canPlayCry = (p) => cryCandidates(p).some((name) => CRY_FILES.has(name));

const EditPencil = ({ onClick, label }) => (
  <button
    type="button"
    onClick={(event) => { event.stopPropagation(); onClick(); }}
    aria-label={label}
    title={label}
    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#d8b4fe]/50 bg-[#d8b4fe]/15 text-[#e9d5ff] transition hover:bg-[#d8b4fe]/30"
  >
    <Pencil size={13} />
  </button>
);

const PokemonDetail = ({ pokemon: incomingPokemon, onClose, onNavigate, onRegisterOverlayBack }) => {
  const [localPatch, setLocalPatch] = useState({});
  const pokemon = useMemo(
    () => (incomingPokemon ? { ...incomingPokemon, ...localPatch } : incomingPokemon),
    [incomingPokemon, localPatch],
  );
  const editMode = useMemo(() => isEditMode(), []);
  const [editing, setEditing] = useState(null);
  const [areaVersion, setAreaVersion] = useState(0);
  const datasetsVersion = useDatasetsVersion();
  const [isShiny, setIsShiny] = useState(false);
  const [showVariants, setShowVariants] = useState(false);
  const [expandedAbility, setExpandedAbility] = useState(null);
  const [showMoves, setShowMoves] = useState(false);
  const [isFavorite, setIsFavorite] = useState(() => loadFavorites().has(Number(pokemon?.id)));
  const [activeTab, setActiveTab] = useState('ficha');

  const id = Number(pokemon?.id);

  useEffect(() => {
    setIsFavorite(loadFavorites().has(id));
  }, [id]);

  useEffect(() => {
    const syncFavorites = (event) => {
      if (Array.isArray(event.detail?.ids)) {
        setIsFavorite(new Set(event.detail.ids).has(id));
      }
    };
    window.addEventListener(FAVORITES_EVENT, syncFavorites);
    return () => window.removeEventListener(FAVORITES_EVENT, syncFavorites);
  }, [id]);

  const areaInfo = useMemo(
    () => getPokemonAreas(id, pokemon?.baseForm),
    [id, pokemon?.baseForm, areaVersion, datasetsVersion],
  );
  const areaRaw = useMemo(
    () => getPokemonAreaRaw(id, pokemon?.baseForm),
    [id, pokemon?.baseForm, areaVersion, datasetsVersion],
  );
  const legendaryInfo = useMemo(
    () => getLegendaryArea(id),
    [id, areaVersion, datasetsVersion],
  );

  const openEditor = (mode) => setEditing(mode);

  const handleSaved = (patch, mode) => {
    setLocalPatch((prev) => {
      const next = { ...prev };
      if (mode === 'nombre') { next.name = patch.name; next.displayName = patch.display_name; }
      else if (mode === 'descripcion') next.description = patch.description;
      else if (mode === 'fisicos') Object.assign(next, patch);
      else if (mode === 'forma') next.formLabel = patch.form_label;
      else if (mode === 'tipos') next.types = patch.types;
      else if (mode === 'stats') {
        const uiStats = { ...(pokemon.stats || {}) };
        Object.entries(patch.stats || {}).forEach(([key, number]) => {
          uiStats[key === 'sp_attack' ? 'spAttack' : key === 'sp_defense' ? 'spDefense' : key] = number;
        });
        next.stats = uiStats;
      }
      return next;
    });
    if (mode === 'area') setAreaVersion((version) => version + 1);
  };

  // Cada Pokémon abre en la pestaña de ficha, sin arrastrar paneles abiertos.
  useEffect(() => {
    setLocalPatch({});
    setActiveTab('ficha');
    setExpandedAbility(null);
    setShowMoves(false);
    setShowVariants(false);
    
    // 🔴 SCROLL AUTOMÁTICO AL TOP cuando cambias de Pokémon
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [id]);
  const types = Array.isArray(pokemon?.types) ? pokemon.types : [];
  const hasTypes = types.length > 0;
  const typeKey = types.join(',');
  const { weaknesses, strengths } = useMemo(
    () => (hasTypes ? effectivenessGroups(types) : { weaknesses: [], strengths: [] }),
    [typeKey, hasTypes],
  );
  const variants = Array.isArray(pokemon?.variants) ? pokemon.variants : [];
  // Formas reales del juego: páginas de la Pokédex + variantes mega/gigamax.
  // Se unifican por ID para no repetir la misma forma en dos sitios.
  const allForms = useMemo(() => {
    const byId = new Map();
    for (const form of getFormGroup(id) || []) {
      byId.set(Number(form.id), {
        id: form.id, name: form.name, label: form.label, method: form.method,
      });
    }
    for (const variant of variants) {
      const key = Number(variant.id);
      if (!byId.has(key)) byId.set(key, variant);
    }
    return [...byId.values()];
  }, [id, variants]);

  // Si el panel de movimientos está abierto, el back físico lo cierra primero.
  useEffect(() => {
    if (typeof onRegisterOverlayBack !== 'function') return undefined;
    if (!showMoves) {
      onRegisterOverlayBack(null);
      return undefined;
    }
    onRegisterOverlayBack(() => {
      setShowMoves(false);
      return true;
    });
    return () => onRegisterOverlayBack(null);
  }, [showMoves, onRegisterOverlayBack]);

  if (!pokemon) return null;

  const primary = hasTypes ? typeColor(types[0]) : '#64748b';
  const secondary = hasTypes && types[1] ? typeColor(types[1]) : primary;
  const primaryDark = adjustColor(secondary, -0.48);
  const stats = safeStats(pokemon);
  const hasStats = !!pokemon.stats && Object.values(pokemon.stats).some((v) => Number(v) > 0);
  const totalStats = Object.values(stats).reduce((sum, v) => sum + (Number(v) || 0), 0);

  const generation = pokemon.generation
    ? String(pokemon.generation).replace(/^Gen\s*/i, 'Generación ')
    : null;

  const baseId = pokemon.baseForm ?? baseFormId(id);
  const basePokemon = pokemonData.find((p) => Number(p.id) === Number(baseId));
  const prevEvolution = normalizeLink(pokemon.prevEvolution)
    || (pokemon.form !== 'base' && basePokemon
      ? { id: basePokemon.id, name: basePokemon.name, method: null }
      : null);
  const evolutions = (Array.isArray(pokemon.evolutions) ? pokemon.evolutions : [])
    .map(normalizeLink)
    .filter(Boolean);
  const hasEvolutionLine = !!prevEvolution || evolutions.length > 0;

  // Las megapiedras y objetos de forma vienen del GML en `evolutions`. Solo se
  // usan para formas Mega: en Gigamax el método registrado es el propio nombre.
  const formEvolutionMethods = new Map(
    evolutions
      .filter((e) => e.method && Number(e.id) >= 100000)
      .map((e) => [Number(e.id), e.method]),
  );
  const formChangeLabel = (variant) => {
    if (variant.form === 'base' || variant.label === 'Forma base') return null;
    const realMethod = formEvolutionMethods.get(Number(variant.id));
    if (variant.label === 'Mega evolución' && realMethod && realMethod !== variant.label) return realMethod;
    if (variant.method) return variant.method;
    const label = variant.label;
    if (!label || label === 'Forma alternativa') return null;
    // La etiqueta de una forma no es su condición de cambio (Landorus Tótem…).
    if (String(label).toLowerCase() === String(variant.name).toLowerCase()) return null;
    return label;
  };

  const playSound = async () => {
    const urls = cryCandidates(pokemon).map((name) => `/cries/${name}`);
    for (const url of urls) {
      try {
        await new Audio(url).play();
        return;
      } catch {
        // Se prueba el siguiente nombre de archivo.
      }
    }
  };

  const navigateTo = (targetId) => {
    if (onNavigate) onNavigate(Number(targetId));
  };

  const toggleFavorite = () => {
    toggleFavoriteId(id);
  };

  const abilities = Array.isArray(pokemon.abilities) ? pokemon.abilities : [];
  const hasBreeding = !!(pokemon.eggGroups?.length || pokemon.eggSteps != null || pokemon.growthRate || pokemon.genderRatio);

  // Comparativa de formas: stats reales de cada variante frente a esta ficha.
  const statsById = useMemo(
    () => new Map(pokemonData.map((entry) => [Number(entry.id), entry])),
    [],
  );
  const formDelta = (variant) => {
    const target = statsById.get(Number(variant.id));
    if (!target) return null;
    const targetStats = safeStats(target);
    const ownStats = safeStats(pokemon);
    const deltas = STAT_ORDER
      .map(([key, label]) => ({ label, value: (Number(targetStats[key]) || 0) - (Number(ownStats[key]) || 0) }))
      .filter((delta) => delta.value !== 0);
    if (!deltas.length) return { total: 0, deltas, types: [] };
    const total = deltas.reduce((sum, delta) => sum + delta.value, 0);
    const targetTypes = Array.isArray(target.types) ? target.types : [];
    const currentTypes = Array.isArray(pokemon.types) ? pokemon.types : [];
    return {
      total,
      deltas,
      types: [
        ...targetTypes.filter((type) => !currentTypes.includes(type)).map((type) => ({ type, added: true })),
        ...currentTypes.filter((type) => !targetTypes.includes(type)).map((type) => ({ type, added: false })),
      ],
    };
  };

  // Pokémon compatibles de cría: comparten al menos un grupo huevo. Se limita a
  // las formas base para no repetir el mismo nombre varias veces.
  const breedingGroups = useMemo(() => {
    const ownGroups = (pokemon.eggGroups || []).map(eggName).filter(Boolean);
    if (!ownGroups.length) return [];
    // El generador marca como 'forme' todos los IDs >= 2001, aunque muchos son
    // especies nuevas. Cuenta como base la primera entrada de cada nombre sin
    // baseForm ni etiqueta de forma, igual que en Tops.
    const nameKey = (entry) => String(entry.name || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
    const firstIdByName = new Map();
    for (const entry of pokemonData) {
      const key = nameKey(entry);
      const previous = firstIdByName.get(key);
      if (previous == null || entry.id < previous) firstIdByName.set(key, entry.id);
    }
    const isBaseSpecies = (entry) => entry.form === 'base' || (
      entry.form === 'forme'
      && entry.id < 100000
      && !entry.baseForm
      && !entry.formLabel
      && firstIdByName.get(nameKey(entry)) === entry.id
    );
    const groups = ownGroups.map((name) => ({ name, pokemon: [] }));
    const byName = new Map(groups.map((group) => [group.name, group]));
    for (const entry of pokemonData) {
      if (Number(entry.id) === id || !isBaseSpecies(entry)) continue;
      const entryGroups = (entry.eggGroups || []).map(eggName);
      for (const name of ownGroups) {
        if (!entryGroups.includes(name)) continue;
        const group = byName.get(name);
        const displayName = entry.displayName || entry.name;
        if (!group.pokemon.some((mate) => mate.name === displayName)) {
          group.pokemon.push({
            id: Number(entry.id),
            name: displayName,
            types: Array.isArray(entry.types) ? entry.types : [],
          });
        }
      }
    }
    return groups.map((group) => ({
      ...group,
      pokemon: group.pokemon.sort((a, b) => a.name.localeCompare(b.name, 'es')),
    }));
  }, [id, pokemon.eggGroups, pokemonData]);

  return (
    <>
    <motion.div
      initial={{ opacity: 0, x: 16 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -16 }}
      className="min-h-screen app-screen safe-bottom"
    >
      <div className="mx-auto max-w-3xl sm:px-4 sm:pt-5">
        {/* Cabecera compacta: identidad, tipos y acciones en el primer vistazo. */}
        <motion.section
          initial={{ y: 18, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.35 }}
          className="relative overflow-hidden border-b border-white/10"
          style={{
            background: `radial-gradient(ellipse at 22% 56%, ${primary}38 0%, transparent 48%), linear-gradient(155deg, ${primaryDark} 0%, #17181c 72%)`,
          }}
        >
          <div className="relative z-10 px-4 pb-5 sm:px-7 sm:pb-7" style={safeTop(12)}>
            <div className="flex items-center justify-between gap-3">
              <button
                onClick={onClose}
                aria-label="Volver"
                style={{
                  backgroundColor: 'var(--surface-2)',
                  color: 'var(--text)',
                  borderColor: 'var(--border-strong)'
                }}
                className="pill flex h-11 w-11 items-center justify-center ring-1 transition hover:opacity-80 active:scale-95"
              >
                <ArrowLeft size={20} />
              </button>
              <span className="pill rounded-full bg-black/25 px-3 py-1.5 font-mono text-xs font-semibold tabular-nums text-white/90 ring-1 ring-white/15">
                #{formatId(id)}
              </span>
            </div>

            <div className="mt-2 grid grid-cols-[minmax(104px,0.9fr)_minmax(0,1.1fr)] items-center gap-2 sm:mt-3 sm:grid-cols-[190px_minmax(0,1fr)] sm:gap-5">
              <div className="relative flex min-w-0 items-center justify-center">
                <SpriteImage
                  id={id}
                  shiny={isShiny}
                  name={pokemon.name}
                  shinyFile={pokemon.sprite?.shinyFile}
                  glow={primary}
                  className="relative h-32 w-32 sm:h-48 sm:w-48"
                />
                {isShiny && (
                  <motion.div
                    initial={{ scale: 0, rotate: -90 }}
                    animate={{ scale: 1, rotate: 360 }}
                    transition={{ type: 'spring', stiffness: 160, damping: 12 }}
                    className="absolute right-0 top-1 sm:right-2"
                  >
                    <Sparkles className="text-yellow-200 drop-shadow" size={26} />
                  </motion.div>
                )}
              </div>

              <div className="flex min-w-0 flex-col items-start text-left">
                <div className="flex w-full min-w-0 items-center gap-2">
                  <h1 className="min-w-0 break-words text-[1.55rem] font-semibold leading-tight tracking-[-0.03em] text-white sm:text-4xl">
                    {pokemon.name}
                  </h1>
                  {editMode && <EditPencil onClick={() => openEditor('nombre')} label="Editar nombre" />}
                </div>

                {(pokemon.form === 'mega' || pokemon.form === 'forme') && (
                  <span className="pill mt-1 inline-flex max-w-full items-center gap-2 bg-black/25 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-white/90 ring-1 ring-white/20 sm:text-[11px]">
                    {pokemon.formLabel || (pokemon.form === 'mega' ? 'Mega evolución' : 'Forma')}
                    {basePokemon ? ` · ${basePokemon.name}` : ''}
                    {editMode && <EditPencil onClick={() => openEditor('forma')} label="Editar etiqueta de forma" />}
                  </span>
                )}

                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 sm:gap-2">
                  {hasTypes ? types.map((type) => {
                    const color = typeColor(type);
                    return (
                      <span
                        key={type}
                        className="pill inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide ring-1 ring-white/25 sm:gap-1.5 sm:px-3.5 sm:py-1.5 sm:text-xs"
                        style={{
                          backgroundColor: color,
                          color: readableText(color),
                        }}
                      >
                        <img src={typeIcon(type)} alt="" aria-hidden="true" className="h-3.5 w-3.5 object-contain pixelated sm:h-4 sm:w-4" />
                        {typeName(type)}
                      </span>
                    );
                  }) : (
                    <span className="pill bg-black/25 px-4 py-1.5 text-xs font-bold text-white/85 ring-1 ring-white/20">
                      —
                    </span>
                  )}
                  {editMode && <EditPencil onClick={() => openEditor('tipos')} label="Editar tipos" />}
                </div>
              </div>

              <div className="col-span-2 mt-1 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                {canPlayCry(pokemon) && (
                  <motion.button
                    whileTap={{ scale: 0.95 }}
                    onClick={playSound}
                    aria-label={`Reproducir grito de ${pokemon.name}`}
                    title="Reproducir grito"
                    className="pill flex min-h-11 items-center justify-center gap-2 px-4 text-xs font-semibold text-white ring-1 ring-white/25"
                    style={{
                      backgroundColor: `${primary}44`,
                    }}
                  >
                    <Volume2 size={17} />
                    <span>Grito</span>
                  </motion.button>
                )}
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setIsShiny((v) => !v)}
                  aria-label={isShiny ? 'Mostrar forma normal' : 'Mostrar forma shiny'}
                  aria-pressed={isShiny}
                  title={isShiny ? 'Mostrar forma normal' : 'Mostrar forma shiny'}
                  className="pill flex min-h-11 items-center justify-center gap-2 px-4 text-xs font-semibold text-slate-900 ring-1 ring-white/40"
                  style={{
                    backgroundColor: isShiny ? '#f9a8d4' : '#fde68a',
                    color: '#3b2634',
                  }}
                >
                  <Sparkles size={17} />
                  <span>{isShiny ? 'Normal' : 'Shiny'}</span>
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  onClick={toggleFavorite}
                  aria-label={isFavorite ? `Quitar ${pokemon.name} de favoritos` : `Añadir ${pokemon.name} a favoritos`}
                  aria-pressed={isFavorite}
                  title="Favorito"
                  className={`pill flex min-h-11 items-center justify-center gap-2 px-4 text-xs font-semibold ring-1 ${
                    isFavorite ? 'text-white ring-rose-200/50' : 'text-white/85 ring-white/25'
                  }`}
                  style={{
                    backgroundColor: isFavorite ? '#e11d48' : 'rgba(255,255,255,0.10)',
                  }}
                >
                  <Heart size={17} fill={isFavorite ? 'currentColor' : 'none'} />
                  <span>{isFavorite ? 'Guardado' : 'Favorito'}</span>
                </motion.button>
              </div>
            </div>
          </div>
        </motion.section>

        {/* Pestañas: Ficha / Estadísticas / Área. Mismo patrón para cualquier Pokémon. */}
        <div className="relative z-20 px-4 pt-3 sm:px-0 sm:pt-4">
          <div
            role="tablist"
            aria-label="Información del Pokémon"
            className="glass-effect grid grid-cols-3 gap-1.5 rounded-2xl p-1.5"
          >
            <button
              id="tab-ficha"
              type="button"
              role="tab"
              aria-selected={activeTab === 'ficha'}
              aria-controls="panel-ficha"
              onClick={() => setActiveTab('ficha')}
              className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl px-3 text-[13px] font-semibold transition ${
                activeTab === 'ficha' ? 'text-white' : 'text-white/50 hover:text-white/75'
              }`}
              style={activeTab === 'ficha'
                ? { background: `${primary}33`, boxShadow: `inset 0 -2px 0 ${primary}` }
                : undefined}
            >
              <FileText size={16} />
              Ficha
            </button>
            <button
              id="tab-stats"
              type="button"
              role="tab"
              aria-selected={activeTab === 'stats'}
              aria-controls="panel-stats"
              onClick={() => setActiveTab('stats')}
              className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl px-3 text-[13px] font-semibold transition ${
                activeTab === 'stats' ? 'text-white' : 'text-white/50 hover:text-white/75'
              }`}
              style={activeTab === 'stats'
                ? { background: `${primary}33`, boxShadow: `inset 0 -2px 0 ${primary}` }
                : undefined}
            >
              <BarChart3 size={16} />
              Estadísticas
            </button>
            <button
              id="tab-area"
              type="button"
              role="tab"
              aria-selected={activeTab === 'area'}
              aria-controls="panel-area"
              onClick={() => setActiveTab('area')}
              className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl px-3 text-[13px] font-semibold transition ${
                activeTab === 'area' ? 'text-white' : 'text-white/50 hover:text-white/75'
              }`}
              style={activeTab === 'area'
                ? { background: `${primary}33`, boxShadow: `inset 0 -2px 0 ${primary}` }
                : undefined}
            >
              <MapPin size={16} />
              Área
            </button>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            {activeTab === 'ficha' && (
              <motion.div
                key="ficha"
                id="panel-ficha"
                role="tabpanel"
                aria-labelledby="tab-ficha"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
                className="mt-3 flex flex-col gap-3 pb-6 sm:mt-4 sm:gap-4"
              >
                {/* Descripción */}
                <Card>
                  <div className="flex items-center justify-between gap-2">
                    <SectionTitle icon={FileText} color={primary}>Ficha</SectionTitle>
                    {editMode && <EditPencil onClick={() => openEditor('descripcion')} label="Editar descripción" />}
                  </div>
                  <p className="mt-3 text-sm leading-6 text-white/75 sm:mt-4 sm:leading-7 sm:text-[15px]">
                    <span className="font-mono font-bold tabular-nums text-[#C0C0C0]">{formatId(id)} </span>
                    {pokemon.description || 'Esta ficha no tiene descripción en la Pokédex del juego.'}
                  </p>
                </Card>

                <ObtainCard
                  areaInfo={areaInfo}
                  legendary={legendaryInfo}
                  prevEvolution={prevEvolution}
                  primary={primary}
                  onOpenArea={() => setActiveTab('area')}
                  onNavigate={navigateTo}
                />

                {/* Datos físicos */}
                <Card>
                  <div className="flex items-center justify-between gap-2">
                    <SectionTitle icon={Ruler} color={primary}>Datos físicos</SectionTitle>
                    {editMode && <EditPencil onClick={() => openEditor('fisicos')} label="Editar datos físicos" />}
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:mt-4 sm:gap-2.5 sm:grid-cols-3">
                    <Info icon={Ruler} label="Altura" value={pokemon.height != null ? `${pokemon.height} m` : '—'} color={primary} />
                    <Info icon={Weight} label="Peso" value={pokemon.weight != null ? `${pokemon.weight} kg` : '—'} color={primary} />
                    {pokemon.species && <Info icon={Dna} label="Categoría" value={pokemon.species} color={primary} />}
                    {generation && <Info label="Generación" value={generation} />}
                    {pokemon.region && <Info label="Región" value={pokemon.region} />}
                  </div>
                </Card>

                {/* Habilidades y movimientos */}
                <Card>
                  <SectionTitle icon={Sparkles} color={primary}>Habilidades</SectionTitle>
                  {abilities.length > 0 ? (
                    <>
                      <div className="mt-4 flex flex-wrap gap-2">
                        {abilities.map((ability, i) => {
                          const isObject = typeof ability === 'object' && ability != null;
                          const rawName = isObject ? (ability.name || ability.key) : ability;
                          const hidden = isObject && !!ability.hidden;
                          const key = isObject ? (ability.id ?? `${rawName}-${i}`) : `${rawName}-${i}`;
                          const expanded = expandedAbility === key;
                          return (
                            <button
                              key={key}
                              type="button"
                              onClick={() => setExpandedAbility(expanded ? null : key)}
                              aria-expanded={expanded}
                              aria-controls={`habilidad-${key}`}
                              className={`pill inline-flex items-center gap-2 border px-3.5 py-2 text-[13px] text-white transition hover:brightness-110 active:scale-[0.97] ${
                                expanded ? 'ring-1 ring-white/45' : ''
                              }`}
                              style={{
                                background: expanded ? `${primary}33` : `${primary}1f`,
                                borderColor: `${primary}66`,
                              }}
                            >
                              {abilityNameEs(isObject ? ability : rawName)}
                              {hidden && (
                                <span className="pill bg-[#DC143C] px-2 py-0.5 text-[10px] font-extrabold text-white">
                                  OCULTA
                                </span>
                              )}
                              <ChevronDown
                                size={13}
                                className={`text-white/55 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}
                              />
                            </button>
                          );
                        })}
                      </div>

                      <AnimatePresence initial={false}>
                        {expandedAbility !== null && (() => {
                          const current = abilities.find((ability, i) => {
                            const isObject = typeof ability === 'object' && ability != null;
                            const rawName = isObject ? (ability.name || ability.key) : ability;
                            return (isObject ? (ability.id ?? `${rawName}-${i}`) : `${rawName}-${i}`) === expandedAbility;
                          });
                          if (!current) return null;
                          const isObject = typeof current === 'object' && current != null;
                          const name = abilityNameEs(isObject ? current : current);
                          const hidden = isObject && !!current.hidden;
                          const info = getAbility(isObject ? (current.id ?? current.key ?? current.name) : current);
                          return (
                            <motion.div
                              key={expandedAbility}
                              id={`habilidad-${expandedAbility}`}
                              initial={{ height: 0, opacity: 0, y: -4 }}
                              animate={{ height: 'auto', opacity: 1, y: 0 }}
                              exit={{ height: 0, opacity: 0, y: -4 }}
                              transition={{ duration: 0.22, ease: 'easeOut' }}
                              className="overflow-hidden"
                            >
                              <div className="glass-effect mt-3 rounded-2xl border p-4" style={{ borderColor: `${primary}44` }}>
                                <div className="flex items-start justify-between gap-3">
                                  <div className="flex items-center gap-2.5">
                                    <span
                                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
                                      style={{ background: `${primary}26`, color: primary }}
                                    >
                                      <Sparkles size={16} />
                                    </span>
                                    <div>
                                      <p className="text-sm font-bold text-white">{name}</p>
                                      {hidden && (
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                                          Habilidad oculta
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => setExpandedAbility(null)}
                                    aria-label="Cerrar descripción de la habilidad"
                                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white/55 transition hover:bg-white/10 hover:text-white"
                                  >
                                    <ChevronDown size={16} className="rotate-180" />
                                  </button>
                                </div>
                                {info?.description && (
                                  <p className="mt-3 text-[13px] leading-6 text-white/75">{info.description}</p>
                                )}
                              </div>
                            </motion.div>
                          );
                        })()}
                      </AnimatePresence>
                    </>
                  ) : (
                    <p className="mt-4 text-sm text-white/45">Sin habilidades registradas.</p>
                  )}

                  <div className="mt-5 border-t border-white/10 pt-5">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.99 }}
                      onClick={() => setShowMoves((v) => !v)}
                      aria-label="Movimientos"
                      aria-expanded={showMoves}
                      className="flex min-h-[52px] w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition hover:brightness-110"
                      style={{ background: `${primary}1f`, borderColor: `${primary}55` }}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
                          style={{ background: `${primary}2e`, color: primary }}
                        >
                          <BookOpen size={16} />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[13px] font-bold text-white">Movimientos</span>
                          <span className="block truncate text-[10px] text-white/45">
                            Nivel, MT/MO, tutores, DT y huevo
                          </span>
                        </span>
                      </span>
                      <ChevronDown
                        size={16}
                        className={`shrink-0 text-white/55 transition-transform ${showMoves ? 'rotate-180' : ''}`}
                      />
                    </motion.button>
                  </div>
                </Card>

                <AnimatePresence initial={false}>
                  {showMoves && (
                    <Suspense fallback={null}>
                      <PokemonMovesPanel
                        pokemon={pokemon}
                        color={primary}
                        onClose={() => setShowMoves(false)}
                      />
                    </Suspense>
                  )}
                </AnimatePresence>

                {/* Formas */}
                <Card>
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <SectionTitle icon={Layers} color={primary}>Formas</SectionTitle>
                    {allForms.length > 0 && (
                      <button
                        onClick={() => setShowVariants((v) => !v)}
                        aria-expanded={showVariants}
                        className="pill flex min-h-[40px] items-center gap-2 border px-4 text-sm font-semibold text-white transition hover:bg-white/10"
                        style={{ background: `${primary}1f`, borderColor: `${primary}55` }}
                      >
                        Variantes
                        <motion.span animate={{ rotate: showVariants ? 180 : 0 }} className="inline-flex">
                          <ChevronDown size={16} />
                        </motion.span>
                      </button>
                    )}
                  </div>

                  <AnimatePresence initial={false}>
                    {showVariants && allForms.length > 0 && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="grid grid-cols-2 gap-2 pb-5 sm:grid-cols-3">
                          {allForms.map((variant) => (
                            <VariantCard
                              key={variant.id}
                              variant={variant}
                              active={Number(variant.id) === id}
                              color={primary}
                              onClick={() => navigateTo(variant.id)}
                            />
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Detalle siempre visible: todas las formas y cómo se obtiene
                      cada una, usando solo el método registrado en el juego. */}
                  {showVariants && allForms.length > 0 && (
                    <div className="mt-5 border-t border-white/10 pt-4">
                      <div className="mb-3 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/55">
                        <Layers size={14} style={{ color: primary }} />
                        Todas las formas
                      </div>
                      <ul className="space-y-2">
                        {allForms.map((variant) => {
                          const active = Number(variant.id) === id;
                          const change = formChangeLabel(variant);
                          const delta = formDelta(variant);
                          return (
                            <li key={variant.id}>
                              <button
                                type="button"
                                onClick={() => navigateTo(variant.id)}
                                className="premium-card flex w-full flex-wrap items-center gap-3 rounded-2xl border p-2.5 text-left transition active:scale-[0.99]"
                                style={{
                                  borderColor: active ? `${primary}bb` : 'rgba(255,255,255,0.12)',
                                  background: active ? `${primary}26` : 'rgba(255,255,255,0.04)',
                                }}
                              >
                                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/5 ring-1 ring-white/10">
                                  <SpriteImage id={variant.id} name={variant.name} className="h-9 w-9" small />
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block break-words text-sm font-semibold leading-tight text-white">
                                    {variant.name}
                                  </span>
                                  {variant.label && variant.label !== variant.name && (
                                    <span className="mt-0.5 block text-[11px] text-white/55">{variant.label}</span>
                                  )}
                                  {delta && (delta.total !== 0 || delta.types.length > 0) && (
                                    <span className="mt-1 flex flex-wrap items-center gap-1">
                                      {delta.total !== 0 && (
                                        <span
                                          className="pill bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-bold text-white/70"
                                          title={delta.deltas.map((stat) => `${stat.label} ${stat.value > 0 ? '+' : ''}${stat.value}`).join(' · ')}
                                        >
                                          Stats {delta.total > 0 ? `+${delta.total}` : delta.total}
                                        </span>
                                      )}
                                      {delta.types.map(({ type, added }) => (
                                        <span
                                          key={`${added ? 'add' : 'del'}-${type}`}
                                          className="pill px-1.5 py-0.5 text-[10px] font-bold"
                                          style={{ background: `${typeColor(type)}22`, color: typeColor(type) }}
                                        >
                                          {added ? '+' : '−'} {typeName(type)}
                                        </span>
                                      ))}
                                    </span>
                                  )}
                                </span>
                                {change && (
                                  <span className="w-full min-w-0 sm:ml-auto sm:w-auto sm:max-w-[45%] sm:shrink-0">
                                    <span
                                      className="pill block break-words whitespace-normal px-2 py-1 text-left text-[10px] font-bold normal-case tracking-normal text-white/80 sm:inline-block"
                                      style={{ background: `${primary}1f`, borderColor: `${primary}55` }}
                                    >
                                      {change}
                                    </span>
                                  </span>
                                )}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                </Card>

                {/* Línea evolutiva */}
                {hasEvolutionLine ? (
                  <EvolutionTree
                    pokemon={pokemon}
                    prevEvolution={prevEvolution}
                    onNavigate={navigateTo}
                  />
                ) : (
                  pokemon.evolutionKnown && (
                    <Card>
                      <SectionTitle icon={Activity} color={primary}>Línea evolutiva</SectionTitle>
                      <div className="rounded-3xl border border-white/10 bg-white/5 py-8 text-center text-sm text-white/60">
                        Este Pokémon no evoluciona
                      </div>
                    </Card>
                  )
                )}
              </motion.div>
            )}
            {activeTab === 'stats' && (
              <motion.div
                key="stats"
                id="panel-stats"
                role="tabpanel"
                aria-labelledby="tab-stats"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
                className="mt-4 flex flex-col gap-4 pb-6"
              >
                {/* Estadísticas base */}
                {hasStats && (
                  <Card>
                    <div className="flex items-center justify-between gap-2">
                      <SectionTitle icon={BarChart3} color={primary}>Estadísticas base</SectionTitle>
                      {editMode && <EditPencil onClick={() => openEditor('stats')} label="Editar estadísticas base" />}
                    </div>
                    <div
                      className="mt-4 rounded-2xl border px-4 py-5 text-center"
                      style={{ background: `${primary}16`, borderColor: `${primary}44` }}
                    >
                      <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/55">
                        Total · suma de estadísticas base
                      </div>
                      <div className="mt-1 text-4xl font-semibold tracking-[-0.04em] tabular-nums" style={{ color: primary }}>
                        {totalStats}
                      </div>
                    </div>
                    <div className="mt-5 grid gap-4 sm:grid-cols-2">
                      {STAT_ORDER.map(([key, label]) => {
                        const value = stats[key] || 0;
                        const pct = Math.min(100, (value / MAX_STAT) * 100);
                        return (
                          <div key={key}>
                            <div className="mb-1.5 flex items-center justify-between">
                              <span className="text-sm font-semibold text-white/75">{label}</span>
                              <span className="text-sm font-semibold tabular-nums" style={{ color: primary }}>{value}</span>
                            </div>
                            <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${pct}%` }}
                                transition={{ duration: 0.55, delay: 0.08 }}
                                className="h-full rounded-full"
                                style={{ background: primary }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </Card>
                )}

                {/* Datos de crianza del juego, debajo de las estadísticas base. */}
                {hasBreeding && (
                  <Card>
                    <SectionTitle icon={Egg} color={primary}>Cría y crecimiento</SectionTitle>
                    <div className="mt-4 flex flex-col gap-4">
                      {pokemon.genderRatio && (
                        <GenderRatioBar ratio={pokemon.genderRatio} />
                      )}
                      {pokemon.eggGroups?.length > 0 && (
                        <div>
                          <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/50">Grupos huevo</p>
                          <div className="flex flex-wrap gap-2">
                            {pokemon.eggGroups.map((group) => (
                              <span key={eggName(group)} className="pill inline-flex items-center gap-1.5 border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold text-white/85">
                                <Egg size={13} className="text-emerald-300" aria-hidden="true" />
                                {eggName(group)}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                      {(pokemon.eggSteps != null || pokemon.growthRate) && (
                        <div className="grid grid-cols-2 gap-2.5">
                          {pokemon.eggSteps != null && <Info icon={Footprints} label="Eclosión · pasos" value={Number(pokemon.eggSteps).toLocaleString('es-ES')} color={primary} />}
                          {pokemon.growthRate && <Info icon={TrendingUp} label="Crecimiento" value={growthName(pokemon.growthRate)} color={primary} />}
                        </div>
                      )}
                    </div>
                  </Card>
                )}

                {breedingGroups.length > 0 && (
                  <BreedingCompatible groups={breedingGroups} primary={primary} onNavigate={navigateTo} />
                )}

                {pokemon.captureRate != null || pokemon.baseExperience != null || pokemon.happiness != null ? (
                  <Card>
                    <SectionTitle icon={Activity} color={primary}>Otras estadísticas</SectionTitle>
                    <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                      {pokemon.captureRate != null && <Info icon={Target} label="Ratio de captura" value={String(pokemon.captureRate)} color={primary} />}
                      {pokemon.baseExperience != null && <Info icon={Sparkles} label="Experiencia base" value={String(pokemon.baseExperience)} color={primary} />}
                      {pokemon.happiness != null && <Info icon={Heart} label="Felicidad" value={String(pokemon.happiness)} color={primary} />}
                    </div>
                  </Card>
                ) : null}

                {/* Fortalezas y debilidades */}
                {hasTypes && (
                  <Card>
                    <SectionTitle icon={ShieldCheck} color="#4ade80">Fortalezas y debilidades</SectionTitle>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.06] p-4">
                        <div className="mb-3 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-300">
                          <ShieldCheck size={15} /> Fortalezas ofensivas
                        </div>
                        <p className="mb-3 text-xs text-white/55">Tipos a los que sus ataques son supereficaces.</p>
                        <div className="flex flex-wrap gap-2">
                          {strengths.length
                            ? strengths.map((type) => <MultiplierChip key={type} type={type} />)
                            : <span className="text-xs text-white/55">Ninguna por tipo.</span>}
                        </div>
                      </div>
                      <div className="rounded-2xl border border-rose-400/20 bg-rose-400/[0.06] p-4">
                        <div className="mb-3 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-rose-300">
                          <ShieldAlert size={15} /> Debilidades
                        </div>
                        <p className="mb-3 text-xs text-white/55">Tipos cuyos ataques le hacen más daño.</p>
                        <div className="flex flex-wrap gap-2">
                          {weaknesses.length
                            ? weaknesses.map(([type]) => <MultiplierChip key={type} type={type} />)
                            : <span className="text-xs text-white/55">Ninguna.</span>}
                        </div>
                      </div>
                    </div>
                  </Card>
                )}

                {!hasStats && !hasTypes && (
                  <Card>
                    <p className="py-6 text-center text-sm text-white/50">
                      Este Pokémon no tiene estadísticas ni tipos registrados.
                    </p>
                  </Card>
                )}
              </motion.div>
            )}
            {activeTab === 'area' && (
              <motion.div
                key="area"
                id="panel-area"
                role="tabpanel"
                aria-labelledby="tab-area"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
                className="mt-4 flex flex-col gap-4 pb-6"
              >
                <PokemonAreaPanel areaInfo={areaInfo} legendary={legendaryInfo} pokemonId={id} primary={primary}
                  editMode={editMode} onEditArea={() => openEditor('area')} onNavigate={navigateTo} />
                <PokemonHeldItemsPanel items={heldItemsByPokemonId.get(id) || []} primary={primary} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
    {editMode && editing && (
      <PokemonEditModal
        mode={editing}
        pokemon={pokemon}
        area={areaRaw}
        onClose={() => setEditing(null)}
        onSaved={handleSaved}
      />
    )}
    </>
  );
};

function PokemonHeldItemsPanel({ items, primary }) {
  if (!items.length) return null;
  return (
    <Card>
      <SectionTitle icon={Package} color={primary}>Objetos que puede llevar</SectionTitle>
      <p className="mt-2 text-xs leading-5 text-white/55">
        La wiki comunitaria los registra en encuentros salvajes de esta especie. No publica la probabilidad para la mayoría.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {items.map((row) => (
          <span
            key={`${row.itemId}-${row.pokemonId}`}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold text-white/90"
            style={{ background: `${primary}14`, borderColor: `${primary}45` }}
          >
            <Package size={13} style={{ color: primary }} /> {row.itemName}
          </span>
        ))}
      </div>
      <a
        href="https://pokemonreloaded.fandom.com/es/wiki/Gu%C3%ADa_de_Objetos_Pok%C3%A9mon_Reloaded"
        target="_blank"
        rel="noreferrer"
        className="mt-2 inline-flex min-h-9 items-center text-xs font-semibold underline underline-offset-4"
        style={{ color: primary }}
      >
        Consultar fuente de la wiki
      </a>
    </Card>
  );
}

const eggName = (group) => (typeof group === 'object' ? (group.name || '—') : String(group));
const growthName = (rate) => ({
  slow: 'Lenta', medium: 'Media', 'medium-slow': 'Media lenta', fast: 'Rápida',
  erratic: 'Errática', fluctuating: 'Fluctuante',
}[String(rate).toLowerCase()] || String(rate));

function GenderRatioBar({ ratio }) {
  const male = Number(ratio?.male);
  const female = Number(ratio?.female);
  const total = male + female;
  if (!Number.isFinite(total) || total <= 0) return null;
  const malePercent = (male / total) * 100;
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3 text-[11px] font-medium">
        <span className="inline-flex items-center gap-1.5 text-sky-300"><span className="text-sm leading-none" aria-hidden="true">♂</span> Macho <span className="text-white/80">{male}%</span></span>
        <span className="inline-flex items-center gap-1.5 text-pink-300">Hembra <span className="text-white/80">{female}%</span><span className="text-sm leading-none" aria-hidden="true">♀</span></span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-pink-400/80" role="img" aria-label={`Proporción de género: ${male}% macho y ${female}% hembra`}>
        <div className="h-full rounded-full bg-sky-400 transition-[width] duration-500" style={{ width: `${malePercent}%` }} />
      </div>
    </div>
  );
}

function MomentBadge({ when }) {
  const value = String(when || '').trim();
  if (!value) return null;
  const isNight = /noche/i.test(value);
  const isDay = /d[ií]a/i.test(value);
  return (
    <span className="pill inline-flex items-center gap-1.5 border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold text-white/80">
      {isDay && <Sun size={12} className="text-amber-300" />}
      {isNight && <Moon size={12} className="text-indigo-300" />}
      {!isDay && !isNight && <Clock size={12} className="text-white/60" />}
      {value}
    </span>
  );
}

function PokemonAreaPanel({ areaInfo, legendary, pokemonId, primary, editMode, onEditArea, onNavigate }) {
  const wild = Array.isArray(areaInfo?.wild) ? areaInfo.wild : [];
  const trades = Array.isArray(areaInfo?.trades) ? areaInfo.trades : [];
  const notes = Array.isArray(areaInfo?.notes) ? areaInfo.notes : [];
  // En legendarios la localización oficial de `legendaries.json` manda: las
  // notas antiguas de la ficha pueden hablar de otra forma regional.
  const displayNotes = legendary
    ? (legendary.location ? [legendary.location] : [])
    : notes;
  const mapZones = legendary
    ? legendary.zones
    : [
      ...wild.map((loc) => loc.zone),
      ...trades.map((trade) => trade.place),
    ];
  // Algunas zonas del evento legendario existen en el juego pero todavía no
  // tienen una marca dibujada en `mapLocations`. Se avisa para no dar a
  // entender que el lugar es desconocido.
  const legendaryMapMissing = Boolean(
    legendary && legendary.kind === 'encounter' && !(legendary.zones || []).length,
  );
  const zones = useMemo(
    () => [...new Set(wild.map((loc) => String(loc.zone || '').trim()).filter(Boolean))],
    [wild],
  );
  const [mateZone, setMateZone] = useState(zones[0] || '');
  const [showAllMates, setShowAllMates] = useState(false);

  useEffect(() => {
    setMateZone((current) => (zones.includes(current) ? current : (zones[0] || '')));
  }, [zones]);
  useEffect(() => { setShowAllMates(false); }, [mateZone, pokemonId]);

  const mates = useMemo(
    () => (mateZone ? getZoneMates([mateZone], pokemonId) : []),
    [mateZone, pokemonId, wild],
  );
  const visibleMates = showAllMates ? mates : mates.slice(0, 24);

  const pencil = editMode
    ? <EditPencil onClick={onEditArea} label="Editar área" />
    : null;

  if (!wild.length && !trades.length && !displayNotes.length) {
    return (
      <>
        <Card>
          <div className="flex items-center justify-between gap-2">
            <SectionTitle icon={MapPin} color={primary}>Área</SectionTitle>
            {pencil}
          </div>
          <p className="mt-4 text-sm leading-7 text-white/60">
            No hay una zona de captura ni un intercambio disponible para esta entrada en los datos del juego.
          </p>
        </Card>
        <PokemonAreaMap zones={[]} pokemonId={pokemonId} unknownFallback />
      </>
    );
  }

  return (
    <>
      {wild.length > 0 && (
        <Card>
          <div className="flex items-center justify-between gap-2">
            <SectionTitle icon={MapPin} color={primary}>{legendary ? 'Apariciones salvajes' : 'Dónde capturarlo'}</SectionTitle>
            {pencil}
          </div>
          <div className="mt-4 flex flex-col gap-3">
            {wild.map((loc, i) => {
              const title = loc.zone || loc.detail || 'Zona del juego';
              const rarity = encounterRarity(loc.weight, loc.detail);
              const chance = encounterChance(loc.weight);
              // La etiqueta "super raro" ya aparece en el chip de rareza.
              const detail = String(loc.detail || '').replace(/\s*·\s*super\s*raro/i, '').trim();
              return (
                <div
                  key={`wild-${i}`}
                  className="rounded-2xl border border-white/10 bg-white/[0.04] p-4"
                >
                  <p className="text-sm font-semibold tracking-[-0.01em] text-white">{title}</p>
                  {loc.zone && detail && (
                    <p className="mt-1 text-xs leading-6 text-white/60">{detail}</p>
                  )}
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <MomentBadge when={loc.when} />
                    {loc.level && (
                      <span className="pill bg-black/35 px-2.5 py-1 text-[11px] font-semibold text-white/80 ring-1 ring-white/15">
                        Nv. {loc.level}
                      </span>
                    )}
                    {rarity && (
                      <span
                        className="pill border px-2.5 py-1 text-[11px] font-semibold"
                        style={{
                          background: `${rarity.color}1f`,
                          borderColor: `${rarity.color}55`,
                          color: rarity.color,
                        }}
                        title={chance ? `Franja de probabilidad real: ${loc.weight}/1000` : undefined}
                      >
                        {rarity.label}{chance ? ` · ≈${chance}` : ''}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {legendary && (legendary.wandering || legendary.evasive) && (
        <Card>
          <div className="flex items-start gap-3">
            <span
              className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
              style={{ background: '#f59e0b1f', color: '#fbbf24' }}
            >
              <InfoIcon size={15} />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white">Después del primer encuentro</p>
              <p className="mt-1 text-xs leading-6 text-white/65">
                {legendary.wandering && legendary.evasive
                  ? 'Este legendario se vuelve errante y evasivo: cambiará de zona y será difícil de localizar.'
                  : legendary.wandering
                    ? 'Este legendario se vuelve errante: después de la primera aparición cambiará de zona.'
                    : 'Este legendario se vuelve evasivo: aparecerá en otra zona y será difícil de localizar.'}
              </p>
            </div>
          </div>
        </Card>
      )}

      {mapZones.some(Boolean)
        ? (
          <PokemonAreaMap
            zones={mapZones}
            pokemonId={pokemonId}
            zoneLabel={legendary
              ? (legendary.wandering
                ? 'Zona inicial · después se vuelve errante'
                : legendary.evasive
                  ? 'Zona inicial · después se vuelve evasivo'
                  : 'Zona del legendario')
              : undefined}
          />
        )
        : (!legendary && <PokemonAreaMap zones={[]} pokemonId={pokemonId} unknownFallback />)}

      {mates.length > 0 && (
        <Card>
          <SectionTitle icon={MapPin} color={primary}>También aparecen aquí</SectionTitle>
          {zones.length > 1 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {zones.map((zone) => {
                const active = zone === mateZone;
                return (
                  <button
                    key={zone}
                    type="button"
                    onClick={() => setMateZone(zone)}
                    aria-pressed={active}
                    className="pill min-h-[34px] border px-3 text-[11px] font-semibold transition"
                    style={{
                      background: active ? `${primary}33` : 'rgba(255,255,255,0.05)',
                      borderColor: active ? `${primary}88` : 'rgba(255,255,255,0.12)',
                      color: active ? '#fff' : 'rgba(255,255,255,0.68)',
                    }}
                  >
                    {zone}
                  </button>
                );
              })}
            </div>
          )}
          <p className="mt-3 text-xs leading-5 text-white/50">
            Pokémon salvajes registrados en <span className="font-semibold text-white/75">{mateZone || 'esta zona'}</span>.
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
            {visibleMates.map((mate) => (
              <button
                key={mate.id}
                type="button"
                onClick={() => onNavigate?.(mate.id)}
                className="premium-card flex min-w-0 flex-col items-center gap-1 rounded-2xl border border-white/10 bg-white/[0.04] p-2 text-center transition hover:bg-white/[0.08] active:scale-[0.98]"
                aria-label={`Abrir la ficha de ${mate.displayName}`}
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/5 ring-1 ring-white/10">
                  <img
                    src={spriteUrl(mate.id)}
                    alt=""
                    loading="lazy"
                    className="h-11 w-11 object-contain"
                    onError={(event) => { event.currentTarget.style.visibility = 'hidden'; }}
                  />
                </span>
                <span className="line-clamp-2 w-full break-words text-[10px] font-semibold leading-tight text-white/80">
                  {mate.displayName}
                </span>
              </button>
            ))}
          </div>
          {mates.length > visibleMates.length && (
            <button
              type="button"
              onClick={() => setShowAllMates(true)}
              className="mt-3 w-full rounded-xl border border-white/10 bg-white/5 py-2 text-[11px] font-bold text-white/70 transition hover:bg-white/10"
            >
              Ver los {mates.length - visibleMates.length} Pokémon restantes
            </button>
          )}
        </Card>
      )}

      {trades.length > 0 && (
        <Card>
          <div className="flex items-center justify-between gap-2">
            <SectionTitle icon={ArrowLeftRight} color="#fbbf24">Intercambios</SectionTitle>
            {pencil}
          </div>
          <div className="mt-4 flex flex-col gap-3">
            {trades.map((trade, i) => (
              <div key={`trade-${i}`} className="rounded-2xl border border-amber-300/20 bg-amber-300/[0.05] p-4">
                <p className="text-sm font-semibold text-white">{trade.npc || 'Intercambio con un NPC'}</p>
                {trade.place && <p className="mt-1 text-xs text-white/60">{trade.place}</p>}
                {(trade.wants || trade.gives) && (
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {trade.wants && (
                      <div className="rounded-xl border border-white/10 bg-black/25 p-3">
                        <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/45">Pide</div>
                        <div className="mt-1 text-[13px] text-white/85">{trade.wants}</div>
                      </div>
                    )}
                    {trade.gives && (
                      <div className="rounded-xl border border-white/10 bg-black/25 p-3">
                        <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/45">Recibes</div>
                        <div className="mt-1 text-[13px] text-white/85">{trade.gives}</div>
                      </div>
                    )}
                  </div>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <MomentBadge when={trade.when} />
                </div>
                {trade.detail && <p className="mt-2 text-xs leading-6 text-white/60">{trade.detail}</p>}
              </div>
            ))}
          </div>
        </Card>
      )}

      {displayNotes.length > 0 && (
        <Card>
          <div className="flex items-center justify-between gap-2">
            <SectionTitle icon={InfoIcon} color={primary}>{legendary ? 'Localización' : 'Información de localización'}</SectionTitle>
            {pencil}
          </div>
          <ul className="mt-4 flex flex-col gap-3">
            {displayNotes.map((note, i) => (
              <li key={`note-${i}`} className="flex gap-2.5 text-[13px] leading-6 text-white/70">
                <MapPin size={15} className="mt-1 shrink-0" style={{ color: primary }} />
                <span>{note}</span>
              </li>
            ))}
          </ul>
          {legendaryMapMissing && (
            <p className="mt-3 rounded-xl border border-amber-300/20 bg-amber-400/5 px-3 py-2 text-[11px] leading-5 text-amber-100/80">
              La zona está indicada en el texto, pero aún no tiene una marca dibujada en el mapa.
            </p>
          )}
        </Card>
      )}
    </>
  );
}

function Card({ children, className = '' }) {
  return <div className={`app-card rounded-[20px] p-3.5 sm:p-6 ${className}`}>{children}</div>;
}

// Resumen de obtención: evolución previa, captura, intercambio y condiciones.
// Reutiliza exactamente los mismos datos que la pestaña Área.
function ObtainCard({ areaInfo, legendary, prevEvolution, primary, onOpenArea, onNavigate }) {
  const wild = Array.isArray(areaInfo?.wild) ? areaInfo.wild : [];
  const trades = Array.isArray(areaInfo?.trades) ? areaInfo.trades : [];
  const notes = Array.isArray(areaInfo?.notes) ? areaInfo.notes : [];
  const zones = [...new Set(wild.map((loc) => String(loc.zone || '').trim()).filter(Boolean))];

  const rows = [];
  if (prevEvolution) {
    rows.push({
      key: 'evolution',
      icon: Dna,
      color: primary,
      title: `Evoluciona de ${prevEvolution.name}`,
      detail: prevEvolution.method || 'Forma base de su línea evolutiva',
      onClick: prevEvolution.id ? () => onNavigate?.(prevEvolution.id) : null,
    });
  }
  // En legendarios la localización del evento va primero: es la zona real que
  // el jugador necesita, por delante de las apariciones salvajes genéricas.
  if (legendary) {
    const status = legendary.wandering && legendary.evasive
      ? 'Después se vuelve errante y evasivo'
      : legendary.wandering
        ? 'Después se vuelve errante'
        : legendary.evasive
          ? 'Después se vuelve evasivo'
          : '';
    rows.push({
      key: 'legendary',
      icon: MapPin,
      color: legendary.wandering || legendary.evasive ? '#fbbf24' : primary,
      title: legendary.zones.length === 1
        ? legendary.zones[0]
        : legendary.zones.length > 1
          ? `${legendary.zones.length} zonas del legendario`
          : 'Localización del legendario',
      detail: [legendary.location, status].filter(Boolean).join(' · '),
      onClick: onOpenArea,
    });
  }
  if (wild.length) {
    const first = pickBestEncounter(wild);
    const rarity = encounterRarity(first.weight, first.detail);
    const chance = encounterChance(first.weight);
    const detail = String(first.detail || '').replace(/\s*·\s*super\s*raro/i, '').trim();
    rows.push({
      key: 'wild',
      icon: MapPin,
      color: '#4ade80',
      title: zones.length === 1 ? zones[0] : `Salvaje en ${zones.length} zonas`,
      detail: [
        detail,
        first.when,
        first.level ? `Nv. ${first.level}` : '',
        rarity?.label,
        chance ? `≈${chance}` : '',
        wild.length > 1 ? `+${wild.length - 1} encuentros` : '',
      ].filter(Boolean).join(' · '),
      onClick: onOpenArea,
    });
  }
  if (trades.length) {
    const trade = trades[0];
    rows.push({
      key: 'trade',
      icon: ArrowLeftRight,
      color: '#fbbf24',
      title: trade.place ? `Intercambio en ${trade.place}` : 'Intercambio con un NPC',
      detail: [trade.npc, trade.wants ? `Pide ${trade.wants}` : '', trade.gives ? `Recibes ${trade.gives}` : '']
        .filter(Boolean).join(' · '),
      onClick: onOpenArea,
    });
  }
  if (notes.length && !legendary) {
    rows.push({
      key: 'note',
      icon: InfoIcon,
      color: primary,
      title: notes.length > 1 ? `${notes.length} condiciones especiales` : 'Condición especial',
      detail: notes[0],
      onClick: onOpenArea,
    });
  }

  if (!rows.length) return null;

  return (
    <Card>
      <SectionTitle icon={MapPin} color={primary}>Cómo obtenerlo</SectionTitle>
      <ul className="mt-4 flex flex-col gap-2.5">
        {rows.map(({ key, icon: Icon, color, title, detail, onClick }) => (
          <li key={key}>
            <button
              type="button"
              onClick={onClick || undefined}
              disabled={!onClick}
              className="premium-card flex w-full items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-left transition enabled:hover:bg-white/[0.07] disabled:cursor-default"
            >
              <span
                className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
                style={{ background: `${color}1f`, color }}
              >
                <Icon size={15} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold text-white">{title}</span>
                {detail && (
                  <span className="mt-0.5 line-clamp-2 block text-[11px] leading-5 text-white/55">
                    {detail}
                  </span>
                )}
              </span>
              {onClick && <ChevronRight size={15} className="mt-1 shrink-0 text-white/35" />}
            </button>
          </li>
        ))}
      </ul>
      {(wild.length > 0 || trades.length > 0 || legendary) && (
        <button
          type="button"
          onClick={onOpenArea}
          className="mt-3 w-full rounded-xl border border-white/10 bg-white/5 py-2 text-[11px] font-bold text-white/70 transition hover:bg-white/10"
        >
          {legendary
            ? (legendary.zones.length ? 'Ver mapa y localización' : 'Ver localización y detalles')
            : 'Ver zonas, horarios y rareza'}
        </button>
      )}
    </Card>
  );
}

function BreedingCompatible({ groups, primary, onNavigate }) {
  const canBreed = groups.filter((group) => group.name !== 'No puede criar');
  return (
    <Card>
      <SectionTitle icon={Egg} color={primary}>Compatible en cría</SectionTitle>
      {canBreed.length ? (
        <>
          <p className="mt-3 text-xs leading-5 text-white/50">
            Comparte al menos un grupo huevo con estos Pokémon.
          </p>
          <div className="mt-4 flex flex-col gap-2.5">
            {groups.map((group) => (
              <BreedingGroup key={group.name} group={group} primary={primary} onNavigate={onNavigate} />
            ))}
          </div>
        </>
      ) : (
        <p className="mt-3 text-sm leading-6 text-white/60">
          Este Pokémon pertenece al grupo «No puede criar»: no deja huevos en la guardería.
        </p>
      )}
    </Card>
  );
}

function BreedingGroup({ group, primary, onNavigate }) {
  const [open, setOpen] = useState(false);
  const [limit, setLimit] = useState(18);

  if (group.name === 'No puede criar') {
    return (
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-[11px] text-white/55">
        No puede criar en la guardería.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 px-3 py-2.5 text-left transition hover:bg-white/5"
      >
        <Egg size={14} className="shrink-0 text-emerald-300" />
        <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-white/85">{group.name}</span>
        <span className="shrink-0 text-[10px] text-white/45">{group.pokemon.length} compatibles</span>
        <ChevronDown size={14} className={`shrink-0 text-white/45 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="border-t border-white/10 p-2">
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {group.pokemon.slice(0, limit).map((mate) => (
              <button
                key={mate.id}
                type="button"
                onClick={() => onNavigate?.(mate.id)}
                className="premium-card flex min-w-0 flex-col items-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] p-1.5 text-center transition hover:bg-white/[0.08] active:scale-[0.98]"
                aria-label={`Abrir la ficha de ${mate.name}`}
              >
                <img
                  src={spriteUrl(mate.id)}
                  alt=""
                  loading="lazy"
                  className="h-10 w-10 object-contain"
                  onError={(event) => { event.currentTarget.style.visibility = 'hidden'; }}
                />
                <span className="line-clamp-2 w-full break-words text-[10px] font-semibold leading-tight text-white/80">
                  {mate.name}
                </span>
              </button>
            ))}
          </div>
          {limit < group.pokemon.length && (
            <button
              type="button"
              onClick={() => setLimit((value) => value + 18)}
              className="mt-2 w-full rounded-lg border border-white/10 bg-white/5 py-1.5 text-[10px] font-bold text-white/70 transition hover:bg-white/10"
            >
              Mostrar más ({group.pokemon.length - limit})
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function SectionTitle({ icon: Icon, children, color = '#7dd3fc' }) {
  return (
    <div className="flex items-center gap-2.5">
      {Icon && (
        <span
          className="flex h-9 w-9 items-center justify-center rounded-2xl ring-1 ring-white/10"
          style={{
            background: `${color}1f`,
            color,
            boxShadow: `0 10px 22px -12px ${color}88`,
          }}
        >
          <Icon size={18} />
        </span>
      )}
      <h3 className="text-base font-semibold tracking-[-0.03em] text-white sm:text-lg">{children}</h3>
    </div>
  );
}

function Info({ icon: Icon, label, value, color }) {
  return (
    <div
      className="premium-card rounded-2xl border border-white/10 p-2.5 sm:p-3.5"
      style={{
        backgroundColor: 'var(--surface-strong)',
        '--card-shadow': '0 14px 30px -18px rgba(3, 10, 26, 0.85)',
      }}
    >
      <div className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.16em] text-white/50">
        {Icon && <Icon size={14} style={{ color: color || undefined }} />}
        <span>{label}</span>
      </div>
      <div className="mt-1 text-sm font-normal tracking-[0.01em] sm:text-base" style={{ color: color || undefined }}>
        {value ?? '—'}
      </div>
    </div>
  );
}

function MultiplierChip({ type }) {
  const color = typeColor(type);
  const icon = typeIconHd(type);
  return (
    <span
      className="pill inline-flex items-center gap-2 border px-3 py-1.5 text-xs text-white"
      style={{ background: `${color}33`, borderColor: `${color}aa` }}
    >
      {icon && <img src={icon} alt="" aria-hidden="true" loading="lazy" className="h-4 w-4 object-contain" />}
      <span>{typeName(type)}</span>
    </span>
  );
}

function VariantCard({ variant, active, color, onClick }) {
  return (
    <motion.button
      whileHover={{ y: -4, transition: { duration: 0.3, delay: 0 } }}
      whileTap={{ scale: 0.97, transition: { duration: 0.18, delay: 0 } }}
      onClick={onClick}
      className="premium-card min-w-0 rounded-2xl border p-3 text-left"
      style={{
        borderColor: active ? color : 'rgba(255,255,255,0.12)',
        background: active ? `${color}26` : 'rgba(255,255,255,0.04)',
        '--card-shadow': active
          ? `0 16px 34px -18px ${color}bb`
          : '0 14px 30px -18px rgba(3, 10, 26, 0.85)',
        '--card-shadow-hover': active
          ? `0 22px 44px -18px ${color}dd`
          : `0 20px 40px -18px ${color}66`,
      }}
    >
      <div className="break-words text-sm font-semibold leading-tight tracking-[-0.02em] text-white">{variant.name}</div>
      <div className="mt-1 break-words text-[11px] font-normal leading-snug tracking-[0.05em] text-white/60">{variant.label || 'Forma'}</div>
      {variant.method && variant.method !== variant.label && (
        <div className="mt-0.5 break-words text-[11px] font-normal leading-snug text-white/45">{variant.method}</div>
      )}
    </motion.button>
  );
}

function SpriteImage({ id, shiny = false, name, className = '', small = false, shinyFile = null, glow = null }) {
  const [src, setSrc] = useState(() => spriteUrl(id, shiny, shinyFile));
  React.useEffect(() => { setSrc(spriteUrl(id, shiny, shinyFile)); }, [id, shiny, shinyFile]);
  const fallbacks = spriteFallbacks(id, shiny, shinyFile);
  const spriteFilter = glow
    ? `drop-shadow(0 14px 18px rgba(2, 6, 18, 0.5)) drop-shadow(0 0 14px ${glow}66)`
    : 'drop-shadow(0 14px 18px rgba(2, 6, 18, 0.5))';
  return (
    <img
      key={`${id}-${shiny}-${shinyFile || ''}`}
      src={src}
      alt={name}
      className={`object-contain pixelated ${className}`}
      style={{ filter: spriteFilter }}
      onError={(e) => {
        const next = fallbacks.find((f) => !e.target.src.endsWith(f.split('/').pop()));
        if (next && !e.target.dataset.tried) {
          e.target.dataset.tried = '1';
          e.target.src = next;
        } else {
          e.target.style.visibility = 'hidden';
        }
      }}
    />
  );
}

export default PokemonDetail;
