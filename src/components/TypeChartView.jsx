import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Grid3x3, Info, Plus, Shield, Sword, X } from 'lucide-react';
import { ALL_TYPES, effectivenessFor } from '../data/typeChart';
import { typeColor, typeIcon, typeName } from '../utils/sprites';
import { safeTop } from '../utils/safeArea';

const TABS = [
  { id: 'consultar', label: 'Consultar' },
  { id: 'tabla', label: 'Tabla' },
];

// Datos reales de la tabla: una sola vez por tipo defensor, reutilizada por
// la matriz y el consultor. No se inventa ninguna efectividad.
const DEFENSE = Object.fromEntries(
  ALL_TYPES.map((type) => [type, effectivenessFor([type])]),
);

const RESULTS = {
  0: { text: 'Sin efecto', symbol: '0', color: '#374151' },
  0.5: { text: 'Poco efectivo', symbol: '½', color: '#7f1d1d' },
  1: { text: 'Neutro', symbol: '', color: 'transparent' },
  2: { text: 'Muy efectivo', symbol: '2', color: '#14532d' },
};

const infoFor = (multiplier) => {
  if (Object.prototype.hasOwnProperty.call(RESULTS, multiplier)) return RESULTS[multiplier];
  // Solo aparece al combinar dos tipos defensores (p. ej. ×0,25 o ×4).
  return {
    text: multiplier > 1 ? 'Muy efectivo' : 'Poco efectivo',
    symbol: String(multiplier),
    color: multiplier > 1 ? '#14532d' : '#7f1d1d',
  };
};

const badgeStyle = (color) => ({
  background: color === 'transparent' ? 'rgba(255, 255, 255, 0.07)' : color,
  borderColor: 'rgba(255, 255, 255, 0.18)',
});

// Icono oficial del juego sobre el color característico del tipo.
const TypeBadge = ({ type, large = false, solid = false, fill = false }) => {
  const color = typeColor(type);
  if (fill) {
    // Cabeceras de la matriz: el círculo ocupa toda la celda y se encoge con ella.
    return (
      <span
        className="block h-full w-full min-w-0 overflow-hidden rounded-full"
        style={{
          background: `${color}26`,
          border: `1px solid ${color}99`,
          boxShadow: `0 0 6px ${color}55`,
        }}
      >
        <img src={typeIcon(type)} alt="" className="h-full w-full min-w-0 rounded-full object-contain" />
      </span>
    );
  }
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full ${large ? 'h-10 w-10' : 'h-7 w-7'}`}
      style={{
        background: solid ? color : `${color}26`,
        border: `1px solid ${solid ? 'rgba(255,255,255,0.4)' : `${color}99`}`,
        boxShadow: solid
          ? `0 0 10px ${color}88, inset 0 1px 0 rgba(255,255,255,0.3)`
          : `0 0 8px ${color}55`,
      }}
    >
      <img src={typeIcon(type)} alt="" className="h-[76%] w-[76%] object-contain" />
    </span>
  );
};

// ---------- Matriz ----------
const Matrix = ({ selection, onSelect }) => (
  <div className="cyber-panel w-full p-1.5 sm:p-2">
    <div
      role="grid"
      aria-label="Tabla de efectividad: filas atacantes, columnas defensoras"
      className="w-full"
      style={{
        display: 'grid',
        // 1 cabecera + 18 tipos. Todas las columnas comparten el mismo fr.
        gridTemplateColumns: `repeat(${ALL_TYPES.length + 1}, 1fr)`,
        gap: 2,
      }}
    >
      <div
        className="flex min-w-0 items-center justify-center"
        style={{ aspectRatio: '1 / 1', background: '#08080b' }}
      >
        <Grid3x3 className="h-[70%] w-[70%] text-white/30" aria-hidden="true" />
      </div>

      {ALL_TYPES.map((defender) => (
        <div
          key={`col-${defender}`}
          title={`Defensor: ${typeName(defender)}`}
          className="flex min-w-0 items-center justify-center p-px"
          style={{ aspectRatio: '1 / 1', background: '#08080b' }}
        >
          <TypeBadge type={defender} fill />
        </div>
      ))}

      {ALL_TYPES.map((attacker) => (
        <React.Fragment key={attacker}>
          <div
            title={`Atacante: ${typeName(attacker)}`}
            className="flex min-w-0 items-center justify-center p-px"
            style={{ aspectRatio: '1 / 1', background: '#08080b' }}
          >
            <TypeBadge type={attacker} fill />
          </div>

          {ALL_TYPES.map((defender) => {
            const multiplier = DEFENSE[defender][attacker];
            const info = infoFor(multiplier);
            const selected = selection?.attacker === attacker && selection?.defender === defender;
            return (
              <button
                key={`${attacker}-${defender}`}
                type="button"
                role="gridcell"
                onClick={() => onSelect({ attacker, defender, multiplier })}
                aria-label={`${typeName(attacker)} contra ${typeName(defender)}: ${info.text}${info.symbol ? ` (${info.symbol})` : ''}`}
                className={`flex min-w-0 items-center justify-center rounded-[3px] font-bold leading-none text-white transition hover:brightness-125 ${
                  info.symbol ? '' : 'hover:bg-white/5'
                }`}
                style={{
                  aspectRatio: '1 / 1',
                  fontSize: 'clamp(8px, 1.5vw, 12px)',
                  background: info.color,
                  border: '1px solid rgba(255, 255, 255, 0.06)',
                  outline: selected ? '1px solid #d8b4fe' : 'none',
                  outlineOffset: '-1px',
                }}
              >
                {info.symbol}
              </button>
            );
          })}
        </React.Fragment>
      ))}
    </div>
  </div>
);

// ---------- Detalle de la casilla tocada ----------
const SelectionDetail = ({ selection }) => {
  if (!selection) {
    return (
      <div className="cyber-panel mt-3 flex items-center justify-center gap-2 p-3 text-center text-[11px] text-white/45">
        <Info size={14} aria-hidden="true" />
        Toca una casilla para ver un ataque contra un tipo
      </div>
    );
  }

  const info = infoFor(selection.multiplier);
  return (
    <div className="cyber-panel mt-3 flex flex-wrap items-center justify-center gap-3 p-3 text-center">
      <span className="flex items-center gap-2">
        <TypeBadge type={selection.attacker} large />
        <span className="text-xs font-bold uppercase text-white">{typeName(selection.attacker)}</span>
      </span>
      <span className="text-xs font-black text-[var(--crimson)]">VS</span>
      <span className="flex items-center gap-2">
        <TypeBadge type={selection.defender} large />
        <span className="text-xs font-bold uppercase text-white">{typeName(selection.defender)}</span>
      </span>
      <span
        className="pill !text-[10px]"
        style={badgeStyle(info.color)}
      >
        {info.symbol ? `${info.symbol} · ` : '×1 · '}{info.text}
      </span>
    </div>
  );
};

// ---------- Consulta por tipos ----------
const symbolFor = (m) => {
  if (m === 0) return '0';
  if (m === 0.25) return '¼';
  if (m === 0.5) return '½';
  if (m === 1) return '×1';
  return `x${m}`;
};

const GROUPS = [
  { id: 'x4', label: 'x4', title: 'Cuádruple efectivo', color: '#166534', border: 'rgba(74,222,128,0.6)' },
  { id: 'x2', label: 'x2', title: 'Muy efectivo', color: '#14532d', border: 'rgba(74,222,128,0.35)' },
  { id: 'low', label: '½', title: 'Poco efectivo', color: '#7f1d1d', border: 'rgba(248,113,113,0.45)' },
  { id: 'none', label: '0', title: 'Sin efecto', color: '#374151', border: 'rgba(156,163,175,0.5)' },
];

const MODES = [
  { id: 'defiende', label: 'Cuando defiende', hint: 'Daño que recibe', Icon: Shield },
  { id: 'ataca', label: 'Cuando ataca', hint: 'Daño que causa', Icon: Sword },
];

const groupEntries = (entries) => {
  const buckets = { x4: [], x2: [], low: [], none: [] };
  for (const [type, multiplier] of entries) {
    if (multiplier === 0) buckets.none.push([type, multiplier]);
    else if (multiplier < 1) buckets.low.push([type, multiplier]);
    else if (multiplier === 1) continue;
    else if (multiplier > 2) buckets.x4.push([type, multiplier]);
    else buckets.x2.push([type, multiplier]);
  }
  for (const key of Object.keys(buckets)) {
    buckets[key].sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0], 'es'));
  }
  const neutral = ALL_TYPES.length - Object.values(buckets)
    .reduce((sum, items) => sum + items.length, 0);
  return { buckets, neutral };
};

const Consultar = () => {
  const [selected, setSelected] = useState([]);
  const [mode, setMode] = useState('defiende');
  const [pickerOpen, setPickerOpen] = useState(false);

  const toggleType = (type) => {
    setSelected((current) => {
      if (current.includes(type)) return current.filter((item) => item !== type);
      if (current.length >= 2) return current;
      const next = [...current, type];
      if (next.length === 2) setPickerOpen(false);
      return next;
    });
  };

  // Defender combina multiplicativamente ambos tipos (x4, x¼...).
  // Atacar toma el mejor de los dos tipos disponibles, como en el juego:
  // DEFENSE[defensor][atacante] ya contiene el multiplicador correcto.
  const entries = useMemo(() => {
    if (!selected.length) return [];
    if (mode === 'defiende') return Object.entries(effectivenessFor(selected));
    return ALL_TYPES.map((defender) => [
      defender,
      Math.max(...selected.map((attacker) => DEFENSE[defender][attacker])),
    ]);
  }, [selected, mode]);

  const { buckets, neutral } = useMemo(() => groupEntries(entries), [entries]);

  return (
    <div className="space-y-4">
      <div className="cyber-panel p-3 sm:p-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="eyebrow text-[10px]">Tipos seleccionados</span>
          <span className="font-mono text-[10px] text-white/45">{selected.length}/2</span>
        </div>

        <div className="flex min-h-[44px] flex-wrap items-center gap-2">
          {!selected.length && (
            <span className="text-xs text-white/40">Seleccionar tipo...</span>
          )}

          {selected.map((type) => (
            <span
              key={type}
              className="pill !flex !items-center !gap-1.5 !px-2 !py-1 !tracking-normal"
              style={{
                background: `linear-gradient(135deg, ${typeColor(type)} 0%, #050505 160%)`,
                borderColor: `${typeColor(type)}aa`,
              }}
            >
              <TypeBadge type={type} solid />
              <span className="!text-[11px] !normal-case">{typeName(type)}</span>
              <button
                type="button"
                onClick={() => toggleType(type)}
                aria-label={`Quitar ${typeName(type)}`}
                className="flex h-4 w-4 items-center justify-center rounded-sm text-white/80 transition hover:bg-white/15 hover:text-white"
              >
                <X size={12} />
              </button>
            </span>
          ))}

          <button
            type="button"
            onClick={() => setPickerOpen((open) => !open)}
            disabled={selected.length >= 2}
            aria-expanded={pickerOpen}
            className="pill cyber-panel--interactive flex items-center gap-1 !px-2 !py-1 !tracking-normal text-white/80 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus size={13} /> Añadir tipo
          </button>
        </div>

        {pickerOpen && selected.length < 2 && (
          <div className="mt-3 grid grid-cols-4 gap-1.5 border-t border-white/10 pt-3 sm:grid-cols-6 md:grid-cols-9">
            {ALL_TYPES.map((type) => {
              const active = selected.includes(type);
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => toggleType(type)}
                  title={typeName(type)}
                  aria-label={`${active ? 'Quitar' : 'Elegir'} ${typeName(type)}`}
                  aria-pressed={active}
                  className={`cyber-panel cyber-panel--interactive flex flex-col items-center gap-1 px-1 py-1.5 ${
                    active ? '!border-[#d8b4fe]' : ''
                  }`}
                  style={active
                    ? { boxShadow: '0 0 12px rgba(192, 38, 211, 0.45)' }
                    : undefined}
                >
                  <TypeBadge type={type} solid />
                  <span className="w-full truncate text-center text-[8px] font-semibold uppercase text-white/70">
                    {typeName(type)}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {selected.length === 2 && (
          <p className="mt-2 text-[10px] text-white/40">Quita un tipo para elegir otro.</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Modo de consulta">
        {MODES.map(({ id, label, hint, Icon }) => {
          const active = mode === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setMode(id)}
              aria-pressed={active}
              className={`cyber-panel cyber-panel--interactive flex flex-col items-center gap-1 px-2 py-3 transition ${
                active ? 'cyber-panel--active' : ''
              }`}
              style={active
                ? {
                  background: 'linear-gradient(135deg, #6d28d9 0%, #a21caf 100%)',
                  borderColor: '#d8b4fe',
                  boxShadow: '0 0 18px rgba(192, 38, 211, 0.45)',
                }
                : undefined}
            >
              <Icon size={20} className={active ? 'text-white' : 'text-white/60'} aria-hidden="true" />
              <span className={`text-xs font-bold uppercase tracking-wider sm:text-sm ${active ? 'text-white' : 'text-white/65'}`}>
                {label}
              </span>
              <span className={`text-[9px] ${active ? 'text-white/75' : 'text-white/35'}`}>{hint}</span>
            </button>
          );
        })}
      </div>

      {!selected.length ? (
        <div className="cyber-panel flex items-center justify-center gap-2 p-4 text-center text-[11px] text-white/45">
          <Info size={14} aria-hidden="true" />
          Elige uno o dos tipos para ver la efectividad
        </div>
      ) : (
        <>
          {GROUPS.filter((group) => buckets[group.id].length > 0).map((group) => (
            <section
              key={group.id}
              className="cyber-panel p-3 sm:p-4"
              style={{ background: group.color, borderColor: group.border }}
            >
              <div className="mb-2.5 flex items-center gap-2">
                <span
                  className="pill !px-2 !py-0.5 !text-[11px] !tracking-normal"
                  style={{ background: 'rgba(0,0,0,0.4)', borderColor: 'rgba(255,255,255,0.25)' }}
                >
                  {group.label}
                </span>
                <h2 className="text-[11px] font-bold uppercase tracking-[0.12em] text-white/90">
                  {group.title}
                </h2>
              </div>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {buckets[group.id].map(([type, multiplier]) => (
                  <div
                    key={type}
                    className="flex min-w-0 items-center gap-2 rounded-md bg-black/30 px-2 py-1.5"
                  >
                    <TypeBadge type={type} solid />
                    <span className="min-w-0 flex-1 truncate text-[11px] font-semibold uppercase text-white">
                      {typeName(type)}
                    </span>
                    {group.id === 'low' && multiplier !== 0.5 && (
                      <span className="text-[10px] font-bold text-white/80">{symbolFor(multiplier)}</span>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}

          <p className="text-center text-[11px] text-white/45">
            Daño normal: {neutral} tipos
          </p>
        </>
      )}
    </div>
  );
};

// ---------- Leyenda de la matriz ----------
const Legend = () => (
  <div className="cyber-panel mt-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 p-3">
    {[
      { color: '#14532d', label: '2 = Muy efectivo' },
      { color: '#7f1d1d', label: '½ = Poco efectivo' },
      { color: '#374151', label: '0 = Sin efecto' },
    ].map((item) => (
      <span key={item.label} className="flex items-center gap-2 text-[10px] font-semibold text-white/70">
        <span className="h-4 w-4 rounded-[3px] border border-white/15" style={{ background: item.color }} />
        {item.label}
      </span>
    ))}
    <p className="w-full text-center text-[10px] text-white/40">
      Toca una casilla para ver un ataque contra un tipo
    </p>
  </div>
);

// ---------- Vista principal ----------
export default function TypeChartView({ onBack }) {
  const [tab, setTab] = useState('consultar');
  const [selection, setSelection] = useState(null);

  return (
    <div className="min-h-screen app-screen safe-bottom">
      <div className="container mx-auto max-w-5xl px-4 pb-8" style={safeTop(28)}>
        <div className="mb-5 grid grid-cols-[40px_1fr_40px] items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Volver"
            className="glass-effect flex h-10 w-10 items-center justify-center text-white transition hover:text-white active:scale-95"
          >
            <ArrowLeft size={19} />
          </button>
          <div className="min-w-0 text-center">
            <h1 className="text-xl font-bold uppercase tracking-[0.14em] text-white sm:text-2xl">
              Tabla de Tipos
            </h1>
            <p className="truncate text-[10px] text-white/45 sm:text-[11px]">
              Efectividad de los 18 tipos de Pokémon Reloaded
            </p>
          </div>
          <img
            src="/logo-ui.png?v=2"
            alt="Reloadex"
            className="h-10 w-10 justify-self-end rounded-2xl object-cover ring-1 ring-white/25"
          />
        </div>

        <div role="tablist" aria-label="Secciones de la tabla de tipos" className="mb-4 grid grid-cols-2 gap-2">
          {TABS.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`cyber-panel cyber-panel--interactive px-2 py-2.5 text-xs font-bold uppercase tracking-[0.1em] sm:text-sm ${
                  active ? '' : 'text-white/45'
                }`}
                style={active
                  ? {
                    background: 'linear-gradient(135deg, #7c3aed 0%, #c026d3 100%)',
                    borderColor: 'rgba(216, 180, 254, 0.85)',
                    boxShadow: '0 0 18px rgba(192, 38, 211, 0.45)',
                    color: '#fff',
                  }
                  : undefined}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            role="tabpanel"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
          >
            {tab === 'consultar' && <Consultar />}
            {tab === 'tabla' && (
              <>
                <Matrix selection={selection} onSelect={setSelection} />
                <SelectionDetail selection={selection} />
                <Legend />
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
