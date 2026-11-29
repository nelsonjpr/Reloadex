import React, { useState } from 'react';
import { Check, Plus, Trash2, X } from 'lucide-react';
import { typeTranslations } from '../data/typeMeta';
import { typeName } from '../utils/sprites';
import { saveAdminEdit } from '../api/auth';

const TYPE_OPTIONS = Object.entries(typeTranslations).map(([key, label]) => ({ key, label }));
// [clave de la UI, etiqueta, clave que acepta la API]
const STAT_FIELDS = [
  ['hp', 'PS', 'hp'], ['attack', 'Ataque', 'attack'], ['defense', 'Defensa', 'defense'],
  ['spAttack', 'At. Esp.', 'sp_attack'], ['spDefense', 'Def. Esp.', 'sp_defense'],
  ['speed', 'Velocidad', 'speed'],
];
const WILD_KEYS = ['zone', 'detail', 'when', 'level', 'weight'];
const TRADE_KEYS = ['npc', 'place', 'wants', 'gives', 'when', 'detail'];

const clone = (value) => JSON.parse(JSON.stringify(value ?? []));
const pick = (row, keys) => Object.fromEntries(
  keys.filter((key) => row?.[key] !== undefined && row[key] !== null && row[key] !== '')
    .map((key) => [key, row[key]]),
);

const inputClass = 'glass-effect w-full px-3 py-2 text-sm text-white placeholder:text-white/35 focus:outline-none';
const labelClass = 'block text-[10px] font-bold uppercase tracking-[0.12em] text-white/50';
const smallButton = 'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-white/70 transition hover:bg-white/15';

function ListEditor({ title, items, keys, onChange, placeholders = {} }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-white/55">{title}</p>
        <button type="button" onClick={() => onChange([...items, {}])}
          className="flex items-center gap-1 text-[11px] font-semibold text-[#d8b4fe]">
          <Plus size={13} /> Añadir
        </button>
      </div>
      {items.map((item, index) => (
        <div key={index} className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[10px] text-white/40">#{index + 1}</span>
            <button type="button" aria-label={`Borrar ${title} ${index + 1}`}
              onClick={() => onChange(items.filter((_, i) => i !== index))} className={smallButton}>
              <Trash2 size={13} />
            </button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {keys.map((key) => (
              <label key={key} className="space-y-1">
                <span className={labelClass}>{key === 'npc' ? 'NPC' : key.charAt(0).toUpperCase() + key.slice(1)}</span>
                <input value={item[key] ?? ''} type={key === 'weight' ? 'number' : 'text'}
                  placeholder={placeholders[key] || ''} className={inputClass}
                  onChange={(event) => onChange(items.map((row, i) => (
                    i === index ? { ...row, [key]: event.target.value } : row
                  )))} />
              </label>
            ))}
          </div>
        </div>
      ))}
      {!items.length && <p className="text-xs text-white/45">Sin entradas. Pulsa «Añadir».</p>}
    </div>
  );
}

export default function PokemonEditModal({ mode, pokemon, area, onClose, onSaved }) {
  const [value, setValue] = useState(() => {
    if (mode === 'nombre') return pokemon.displayName || '';
    if (mode === 'descripcion') return pokemon.description || '';
    if (mode === 'fisicos') return { species: pokemon.species || '', height: pokemon.height ?? '', weight: pokemon.weight ?? '' };
    if (mode === 'forma') return pokemon.formLabel || '';
    if (mode === 'tipos') return (pokemon.types || []).slice(0, 2);
    if (mode === 'stats') return Object.fromEntries(STAT_FIELDS.map(([key]) => [key, pokemon.stats?.[key] ?? 0]));
    if (mode === 'area') {
      return {
        wild: clone(area?.entry?.wild),
        trades: clone(area?.entry?.trades),
        notes: (area?.entry?.notes || []).map((note) => (typeof note === 'string' ? note : note?.text || '')).join('\n'),
      };
    }
    return '';
  });
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');

  const titles = {
    nombre: 'Editar nombre',
    descripcion: 'Editar descripción',
    fisicos: 'Editar datos físicos',
    forma: 'Editar etiqueta de forma',
    tipos: 'Editar tipos',
    stats: 'Editar estadísticas base',
    area: 'Editar área de captura',
  };

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setStatus('');
    try {
      let patch;
      let datasets;
      if (mode === 'nombre') {
        const nextName = String(value || '').trim();
        patch = { name: nextName, display_name: nextName };
      }
      else if (mode === 'descripcion') patch = { description: String(value || '').trim() };
      else if (mode === 'fisicos') patch = {
        species: String(value.species || '').trim(),
        height: value.height === '' ? null : Number(value.height),
        weight: value.weight === '' ? null : Number(value.weight),
      };
      else if (mode === 'forma') patch = { form_label: String(value || '').trim() };
      else if (mode === 'tipos') patch = { types: value.filter(Boolean) };
      else if (mode === 'stats') patch = {
        stats: Object.fromEntries(STAT_FIELDS.map(([key, , apiKey]) => [apiKey, Number(value[key]) || 0])),
      };
      else if (mode === 'area') patch = {
        area: {
          wild: value.wild.map((row) => pick(row, WILD_KEYS)),
          trades: value.trades.map((row) => pick(row, TRADE_KEYS)),
          notes: String(value.notes || '').split('\n').map((line) => line.trim()).filter(Boolean),
        },
      };
      if (mode === 'area') {
        datasets = ['pokemonAreas'];
      } else {
        datasets = ['reloadex', 'pokemonIndex', 'teamData'];
        if (mode === 'stats') datasets.push('pokemonAreas');
      }
      await saveAdminEdit({ id: mode === 'area' ? (area?.key || pokemon.id) : pokemon.id, patch, datasets });
      onSaved?.(patch, mode);
      onClose();
    } catch (error) {
      setStatus(`Error al guardar: ${error.message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm"
      role="dialog" aria-modal="true" aria-label={titles[mode]} onMouseDown={onClose}>
      <form onSubmit={save} onMouseDown={(event) => event.stopPropagation()}
        className="app-card max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-[22px] p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#d8b4fe]">Modo edición</p>
            <h2 className="mt-1 text-lg font-bold text-white">{titles[mode]}</h2>
            <p className="mt-0.5 text-xs text-white/50">{pokemon.displayName || pokemon.name} · #{pokemon.id}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className={smallButton}>
            <X size={16} />
          </button>
        </div>

        <div className="space-y-4">
          {(mode === 'nombre' || mode === 'descripcion' || mode === 'forma') && (
            <label className="block space-y-1">
              <span className={labelClass}>
                {mode === 'nombre' ? 'Nombre mostrado' : mode === 'descripcion' ? 'Descripción' : 'Etiqueta de forma'}
              </span>
              {mode === 'descripcion'
                ? <textarea rows={5} value={value} onChange={(e) => setValue(e.target.value)} className={`${inputClass} resize-y`} />
                : <input value={value} onChange={(e) => setValue(e.target.value)} className={inputClass} />}
            </label>
          )}

          {mode === 'fisicos' && (
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="space-y-1">
                <span className={labelClass}>Categoría</span>
                <input value={value.species} onChange={(e) => setValue((prev) => ({ ...prev, species: e.target.value }))} className={inputClass} />
              </label>
              {[['height', 'Altura (m)'], ['weight', 'Peso (kg)']].map(([key, label]) => (
                <label key={key} className="space-y-1">
                  <span className={labelClass}>{label}</span>
                  <input type="number" step="0.1" min="0" value={value[key]}
                    onChange={(e) => setValue((prev) => ({ ...prev, [key]: e.target.value }))} className={inputClass} />
                </label>
              ))}
            </div>
          )}

          {mode === 'tipos' && (
            <div className="grid grid-cols-2 gap-3">
              {[0, 1].map((index) => (
                <label key={index} className="space-y-1">
                  <span className={labelClass}>Tipo {index + 1}</span>
                  <select value={TYPE_OPTIONS.find((option) => option.key === value[index])?.key || ''}
                    onChange={(e) => setValue((prev) => {
                      const next = [...prev];
                      next[index] = e.target.value;
                      return next;
                    })} className={inputClass}>
                    <option value="">— Sin tipo —</option>
                    {TYPE_OPTIONS.map((option) => (
                      <option key={option.key} value={option.key} className="bg-[var(--surface)] text-white">{option.label}</option>
                    ))}
                  </select>
                  {value[index] && <span className="text-[10px] text-white/40">Se muestra como «{typeName(value[index])}»</span>}
                </label>
              ))}
            </div>
          )}

          {mode === 'stats' && (
            <div className="grid gap-3 sm:grid-cols-2">
              {STAT_FIELDS.map(([key, label]) => (
                <label key={key} className="space-y-1">
                  <span className={labelClass}>{label}</span>
                  <input type="number" min="0" max="255" value={value[key]}
                    onChange={(e) => setValue((prev) => ({ ...prev, [key]: e.target.value }))} className={inputClass} />
                </label>
              ))}
            </div>
          )}

          {mode === 'area' && (
            <div className="space-y-5">
              <p className="text-xs leading-6 text-white/55">
                Editas la entrada del área compartida por esta forma (clave #{area?.key || '—'}).
                Los cambios aparecen en la pestaña Área de la ficha.
              </p>
              <ListEditor title="Zonas de captura" items={value.wild} keys={WILD_KEYS}
                placeholders={{ zone: 'Bosque Centauri', detail: 'Caminando', when: 'Día y noche', level: '2-80' }}
                onChange={(next) => setValue((prev) => ({ ...prev, wild: next }))} />
              <ListEditor title="Intercambios" items={value.trades} keys={TRADE_KEYS}
                placeholders={{ npc: 'Nombre del NPC', place: 'Pueblo', wants: 'Qué pide', gives: 'Qué da' }}
                onChange={(next) => setValue((prev) => ({ ...prev, trades: next }))} />
              <label className="block space-y-1">
                <span className={labelClass}>Notas de localización (una por línea)</span>
                <textarea rows={4} value={value.notes} onChange={(e) => setValue((prev) => ({ ...prev, notes: e.target.value }))}
                  className={`${inputClass} resize-y`} />
              </label>
            </div>
          )}
        </div>

        {status && <p className={`mt-4 text-xs ${status.startsWith('Error') ? 'text-red-300' : 'text-emerald-300'}`}>{status}</p>}

        <div className="mt-5 flex gap-2">
          <button type="button" onClick={onClose}
            className="pill flex-1 !py-2 text-sm font-semibold text-white/70">Cancelar</button>
          <button type="submit" disabled={busy}
            className="pill cyber-panel--interactive flex flex-1 items-center justify-center gap-2 !py-2 text-sm font-bold text-white disabled:opacity-50">
            <Check size={16} /> {busy ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </form>
    </div>
  );
}
