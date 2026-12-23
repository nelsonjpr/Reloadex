import React, { useEffect, useMemo, useState } from 'react';
import { Check, Plus, Save, Trash2 } from 'lucide-react';
import { getDataset } from '../api/store';
import { adminFetch, refreshDatasetsAfterEdit } from '../api/auth';

const emptyRule = (number) => ({
  id: `regla-${Date.now()}`,
  number,
  group: 'ban',
  scope: 'Movimiento',
  title: '',
  text: '',
  status: 'active',
  qualifier: '',
});

export default function ConquestRulesAdmin({ onStatus }) {
  const [document, setDocument] = useState(() => getDataset('conquestRules'));
  const [selectedId, setSelectedId] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let alive = true;
    adminFetch('/admin/datasets/conquestRules')
      .then((data) => { if (alive) setDocument(data); })
      .catch((error) => { if (alive) setMessage(`No se pudieron cargar las reglas: ${error.message}`); });
    return () => { alive = false; };
  }, []);

  const rules = Array.isArray(document?.rules) ? document.rules : [];
  const selected = rules.find((rule) => rule.id === selectedId) || null;
  const sorted = useMemo(() => [...rules].sort((a, b) => Number(a.number) - Number(b.number)), [rules]);

  const patchRule = (patch) => {
    setDocument((current) => ({
      ...current,
      rules: current.rules.map((rule) => rule.id === selectedId ? { ...rule, ...patch } : rule),
    }));
    setMessage('');
  };

  const addRule = () => {
    const rule = emptyRule(Math.max(0, ...rules.map((item) => Number(item.number) || 0)) + 1);
    setDocument((current) => ({ ...current, rules: [...current.rules, rule] }));
    setSelectedId(rule.id);
    setMessage('Regla nueva. Completa sus datos y guarda el borrador.');
  };

  const removeRule = () => {
    if (!selected) return;
    setDocument((current) => ({ ...current, rules: current.rules.filter((rule) => rule.id !== selected.id) }));
    setSelectedId('');
    setMessage('Regla eliminada del borrador. Guarda para dejar pendiente el cambio.');
  };

  const save = async () => {
    if (!document || rules.some((rule) => !String(rule.id || '').trim() || !String(rule.title || '').trim() || !String(rule.text || '').trim())) {
      setMessage('Cada regla necesita identificador, título y descripción.');
      return;
    }
    const ids = rules.map((rule) => rule.id);
    const numbers = rules.map((rule) => Number(rule.number));
    if (new Set(ids).size !== ids.length || new Set(numbers).size !== numbers.length || numbers.some((number) => !Number.isInteger(number) || number < 1)) {
      setMessage('Los identificadores y números deben ser únicos; los números deben ser enteros mayores que cero.');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const clean = {
        ...document,
        rules: rules.map((rule) => ({
          ...rule,
          number: Number(rule.number),
          qualifier: String(rule.qualifier || '').trim() || undefined,
          status: rule.status === 'provisional' ? 'provisional' : 'active',
        })).sort((a, b) => a.number - b.number),
      };
      await adminFetch('/admin/datasets/conquestRules', { method: 'PATCH', body: { document: clean } });
      setDocument(clean);
      await refreshDatasetsAfterEdit(['conquestRules'], { draft: true });
      onStatus?.('Reglamento guardado como borrador. Pulsa «Publicar cambios» para actualizar Supabase y los usuarios.');
      setMessage('Borrador guardado. Usa «Publicar cambios» arriba para que lo reciban todos.');
    } catch (error) {
      setMessage(`Error al guardar: ${error.message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="glass-effect mt-4 space-y-4 p-4">
      <div>
        <h2 className="text-base font-bold text-white">Reglas de Conquistas</h2>
        <p className="mt-1 text-xs leading-5 text-white/55">Crea y edita las normas del reglamento. Guarda el borrador y publícalo desde el panel superior para actualizar la app conectada a Supabase.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-[10px] font-bold uppercase tracking-wider text-white/50">Subtítulo
          <input value={document?.subtitle || ''} onChange={(e) => setDocument((current) => ({ ...current, subtitle: e.target.value }))} className="glass-effect w-full px-3 py-2 text-sm font-normal text-white focus:outline-none" />
        </label>
        <label className="space-y-1 text-[10px] font-bold uppercase tracking-wider text-white/50">Título de la nota
          <input value={document?.notesTitle || ''} onChange={(e) => setDocument((current) => ({ ...current, notesTitle: e.target.value }))} className="glass-effect w-full px-3 py-2 text-sm font-normal text-white focus:outline-none" />
        </label>
        <label className="space-y-1 text-[10px] font-bold uppercase tracking-wider text-white/50 sm:col-span-2">Introducción
          <textarea rows={2} value={document?.description || ''} onChange={(e) => setDocument((current) => ({ ...current, description: e.target.value }))} className="glass-effect w-full resize-y px-3 py-2 text-sm font-normal text-white focus:outline-none" />
        </label>
        <label className="space-y-1 text-[10px] font-bold uppercase tracking-wider text-white/50 sm:col-span-2">Nota al final
          <textarea rows={2} value={document?.notes || ''} onChange={(e) => setDocument((current) => ({ ...current, notes: e.target.value }))} className="glass-effect w-full resize-y px-3 py-2 text-sm font-normal text-white focus:outline-none" />
        </label>
      </div>
      <div className="grid gap-4 md:grid-cols-[minmax(180px,0.8fr)_minmax(0,1.2fr)]">
        <div className="space-y-2">
          <button type="button" onClick={addRule} className="pill flex w-full items-center justify-center gap-2 !py-2 text-sm font-semibold text-white"><Plus size={16} /> Nueva regla</button>
          <div className="max-h-80 space-y-1 overflow-y-auto">
            {sorted.map((rule) => (
              <button key={rule.id} type="button" onClick={() => setSelectedId(rule.id)}
                className={`glass-effect flex w-full items-center gap-2 px-3 py-2 text-left text-xs ${selectedId === rule.id ? '!text-[#facc15]' : 'text-white/75'}`}>
                <span className="w-7 shrink-0 font-mono text-white/45">{String(rule.number).padStart(2, '0')}</span>
                <span className="min-w-0 flex-1 truncate">{rule.title || 'Regla sin título'}</span>
                <span className="shrink-0 text-[9px] uppercase text-white/40">{rule.group === 'limit' ? 'Límite' : 'Prohibición'}</span>
              </button>
            ))}
          </div>
        </div>
        {selected ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-[10px] font-bold uppercase tracking-wider text-white/50">Número
                <input type="number" min="1" value={selected.number} onChange={(e) => patchRule({ number: e.target.value })} className="glass-effect w-full px-3 py-2 text-sm font-normal text-white focus:outline-none" />
              </label>
              <label className="space-y-1 text-[10px] font-bold uppercase tracking-wider text-white/50">Tipo de regla
                <select value={selected.group} onChange={(e) => patchRule({ group: e.target.value })} className="glass-effect w-full px-3 py-2 text-sm font-normal text-white focus:outline-none">
                  <option value="ban">Prohibición</option><option value="limit">Límite por equipo</option>
                </select>
              </label>
            </div>
            <label className="block space-y-1 text-[10px] font-bold uppercase tracking-wider text-white/50">Identificador único
              <input value={selected.id} readOnly className="glass-effect w-full px-3 py-2 text-sm font-normal text-white/55 focus:outline-none" />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-[10px] font-bold uppercase tracking-wider text-white/50">Título
                <input value={selected.title} onChange={(e) => patchRule({ title: e.target.value })} className="glass-effect w-full px-3 py-2 text-sm font-normal text-white focus:outline-none" />
              </label>
              <label className="space-y-1 text-[10px] font-bold uppercase tracking-wider text-white/50">Ámbito
                <input value={selected.scope || ''} onChange={(e) => patchRule({ scope: e.target.value })} placeholder="Pokémon, Movimiento…" className="glass-effect w-full px-3 py-2 text-sm font-normal text-white focus:outline-none" />
              </label>
            </div>
            <label className="block space-y-1 text-[10px] font-bold uppercase tracking-wider text-white/50">Descripción
              <textarea rows={3} value={selected.text} onChange={(e) => patchRule({ text: e.target.value })} className="glass-effect w-full resize-y px-3 py-2 text-sm font-normal text-white focus:outline-none" />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-[10px] font-bold uppercase tracking-wider text-white/50">Estado
                <select value={selected.status || 'active'} onChange={(e) => patchRule({ status: e.target.value })} className="glass-effect w-full px-3 py-2 text-sm font-normal text-white focus:outline-none">
                  <option value="active">Vigente</option><option value="provisional">Provisional</option>
                </select>
              </label>
              <label className="space-y-1 text-[10px] font-bold uppercase tracking-wider text-white/50">Nota breve
                <input value={selected.qualifier || ''} onChange={(e) => patchRule({ qualifier: e.target.value })} placeholder="Opcional" className="glass-effect w-full px-3 py-2 text-sm font-normal text-white focus:outline-none" />
              </label>
            </div>
            <button type="button" onClick={removeRule} className="glass-effect flex items-center gap-2 px-3 py-2 text-xs text-red-300"><Trash2 size={14} /> Eliminar del borrador</button>
          </div>
        ) : <p className="self-center text-center text-sm text-white/45">Elige una regla para editarla o crea una nueva.</p>}
      </div>
      <div className="flex flex-wrap items-center gap-3 border-t border-white/10 pt-3">
        <button type="button" disabled={busy} onClick={save} className="pill cyber-panel--interactive flex items-center gap-2 !py-2 text-sm font-bold text-white disabled:opacity-50"><Save size={15} />{busy ? 'Guardando…' : 'Guardar reglas'}</button>
        <span className="text-xs text-white/50">{rules.length} reglas</span>
        {message && <p className="w-full text-xs text-emerald-300">{message}</p>}
      </div>
    </section>
  );
}
