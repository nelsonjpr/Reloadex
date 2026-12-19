import React, { useMemo, useState } from 'react';
import { BarChart3, ChevronDown, Plus, Shield, Sparkles, Swords, Target, LayoutGrid, Pencil } from 'lucide-react';
import { ALL_TYPES, effectivenessFor } from '../data/typeChart';
import { typeColor, typeIcon, typeName } from '../utils/sprites';
import PokemonSprite from './PokemonSprite';
import { moveType, getMoveEntryByInternalId } from '../utils/teamMoves';
import { calculateStats, STAT_KEYS, STAT_LABELS } from '../utils/pokemonStats';

const TYPES = [...ALL_TYPES, 'unknown'];
const chart = Object.fromEntries(ALL_TYPES.map(target => [target, effectivenessFor([target])]));
const defense = types => effectivenessFor(types);
const attackCoverage = types => ALL_TYPES.filter(target => types.some(type => type === 'unknown' || (chart[target]?.[type] || 0) > 1));
const analyze = members => {
  const rows = members.map(member => ({ ...member, defense: defense(member.pokemon.types || []) }));
  const weaknesses = ALL_TYPES.map(type => ({ type, members: rows.filter(m => m.defense[type] > 1) }))
    .filter(row => row.members.length).sort((a,b) => b.members.length-a.members.length);
  const moveTypes = [...new Set(members.flatMap(m => (m.slot.moves || []).filter(id => { const move = getMoveEntryByInternalId(id); return move && (Number(move.power) > 0 || /physical|special|fisic|especial/i.test(move.category || '')); }).map(moveType).filter(Boolean)))];
  return { rows, weaknesses, moveTypes, coverage: attackCoverage(moveTypes) };
};
const TypeTag = ({ type }) => <span className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-semibold text-white" style={{ backgroundColor: `${typeColor(type)}38`, border: `1px solid ${typeColor(type)}88` }}>
  {typeIcon(type) && <img src={typeIcon(type)} alt="" className="h-4 w-4 object-contain" />}{typeName(type)}
</span>;
const Tags = ({ types, empty = 'Ninguno' }) => types.length ? <div className="flex flex-wrap gap-1.5">{types.map(t => <TypeTag key={t} type={t} />)}</div> : <span className="text-xs text-white/50">{empty}</span>;
const tabs = [['summary','Resumen',LayoutGrid],['defense','Defensa',Shield],['attack','Ataque',Swords],['stats','Estadísticas',BarChart3],['options','Opciones',Target]];

export default function TeamAnalysis({ slots, byId, pokemonList, onEdit, onAdd }) {
  const [tab, setTab] = useState('summary');
  const [allWeak, setAllWeak] = useState(false);
  const [allCoverage, setAllCoverage] = useState(false);
  const [allOptions, setAllOptions] = useState(false);
  const [replace, setReplace] = useState('auto');
  const [comparing, setComparing] = useState(null);
  const members = useMemo(() => slots.flatMap((slot,index) => slot && byId.has(slot.id) ? [{slot,index,pokemon:byId.get(slot.id)}] : []), [slots,byId]);
  const result = useMemo(() => analyze(members), [members]);
  const shared = result.weaknesses.filter(row => row.members.length > 1);
  const defaultSlot = slots.findIndex(slot => !slot);
  const targetIndex = replace === 'auto' ? (defaultSlot >= 0 ? defaultSlot : 0) : Number(replace);
  const options = useMemo(() => {
    if (!members.length) return [];
    const remaining = members.filter(m => m.index !== targetIndex);
    const base = analyze(remaining);
    const current = result;
    const oldWeak = Object.fromEntries(ALL_TYPES.map(t => [t, current.rows.filter(m => m.defense[t] > 1).length]));
    const existing = new Set(members.map(m => m.pokemon.id));
    return pokemonList.filter(p => !existing.has(p.id) && p.types?.length && p.types.every(t => TYPES.includes(t)))
      .map(p => {
        const d = defense(p.types);
        const nextWeak = ALL_TYPES.map(t => ({type:t, count:base.rows.filter(m => m.defense[t] > 1).length + (d[t] > 1 ? 1 : 0)}));
        const improved = nextWeak.filter(r => r.count < oldWeak[r.type]).map(r => r.type);
        const worsened = nextWeak.filter(r => r.count > oldWeak[r.type] && r.count > 1).map(r => r.type);
        const potential = attackCoverage(p.types);
        const added = potential.filter(t => !current.coverage.includes(t));
        const score = nextWeak.reduce((sum,r) => sum - Math.max(0,r.count-1)**2,0) + added.length * 1.5 - worsened.length;
        return {pokemon:p, improved, worsened, potential, added, score};
      }).sort((a,b) => b.score-a.score || a.pokemon.name.localeCompare(b.pokemon.name,'es')).slice(0, 24);
  }, [members, result, targetIndex, pokemonList]);
  const recommendedTypes = useMemo(() => ALL_TYPES.map(type => {
    const resist = shared.filter(row => (chart[type]?.[row.type] ?? 1) < 1).length;
    const covers = attackCoverage([type]).filter(t => !result.coverage.includes(t));
    const risk = ALL_TYPES.filter(t => (chart[type]?.[t] ?? 1) > 1 && result.weaknesses.some(r => r.type === t && r.members.length > 1)).length;
    return { type, covers, score: resist * 2 + covers.length - risk * 2 };
  }).sort((a,b) => b.score-a.score).slice(0,3), [shared, result]);
  const selectedOption = options.find(o => o.pokemon.id === comparing);
  const missing = ALL_TYPES.filter(t => !result.coverage.includes(t));
  const weakList = allWeak ? result.weaknesses : shared.slice(0,4);
  const weakSection = <section className="analysis-section">
    <h2>Debilidades compartidas</h2>
    {weakList.length ? <div className="analysis-list">{weakList.map(({type,members: affected}) => <div key={type} className="analysis-row">
      <TypeTag type={type} /><div className="flex flex-1 items-center justify-end gap-1">{affected.map(m => <PokemonSprite key={m.index} pokemon={m.pokemon} title={m.pokemon.name} className="h-7 w-7 object-contain" />)}</div><b className="text-sm tabular-nums">{affected.length}/6</b>
    </div>)}</div> : <p className="analysis-note">{members.length ? 'No hay debilidades compartidas entre los miembros actuales.' : 'Añade Pokémon para analizar sus debilidades.'}</p>}
    {(shared.length > 4 || result.weaknesses.some(r => r.members.length === 1)) && <button className="analysis-more" onClick={() => setAllWeak(!allWeak)}>{allWeak ? 'Ver solo compartidas' : 'Ver todas las debilidades'} <ChevronDown size={15} /></button>}
  </section>;
  const attackSection = <section className="analysis-section"><h2>Cobertura ofensiva</h2>
    <div className="analysis-list p-3"><p className="text-2xl font-bold tabular-nums">{result.coverage.length}/{ALL_TYPES.length}</p><p className="analysis-note">Tipos defensores con daño supereficaz según los movimientos elegidos.</p>
      <div className="my-3 flex gap-1">{ALL_TYPES.map(t => <span key={t} className="h-1.5 min-w-0 flex-1 rounded-full" style={{background:result.coverage.includes(t) ? '#65c998' : '#ffffff24'}} />)}</div>
      <p className="analysis-note mb-2">Sin cobertura supereficaz</p><Tags types={missing} empty="Todos cubiertos" />
      <button className="analysis-more" onClick={() => setAllCoverage(!allCoverage)}>{allCoverage ? 'Ocultar detalle' : 'Ver todos los tipos'} <ChevronDown size={15} /></button>
      {allCoverage && <div className="mt-2"><Tags types={result.coverage} empty="Selecciona movimientos para calcular cobertura" /></div>}
    </div></section>;
  const optionsSection = <section className="analysis-section"><h2>Opciones por tipos</h2>
    <p className="analysis-note mb-3">Se comparan debilidades y cobertura potencial de los tipos. Los movimientos, habilidades y objetos del candidato pueden cambiar el resultado.</p>
    {members.length > 0 && <div className="mb-3"><p className="analysis-note mb-1">Tipos sugeridos para resistir amenazas y ampliar cobertura</p><Tags types={recommendedTypes.map(r => r.type)} /></div>}
    <label className="analysis-note mb-3 flex items-center gap-2">Puesto a evaluar <select value={replace} onChange={e => {setReplace(e.target.value);setComparing(null);}} className="rounded-lg bg-[var(--surface)] p-2 text-white"><option value="auto">{defaultSlot >= 0 ? `Añadir en ${defaultSlot+1}` : 'Sustituir puesto 1'}</option>{slots.map((s,i) => <option key={i} value={i}>{i+1} · {s?.name || 'Vacío'}</option>)}</select></label>
    {(allOptions ? options : options.slice(0,3)).map(o => <div key={o.pokemon.id} className="analysis-list mb-2 p-3"><div className="flex items-center gap-3"><PokemonSprite pokemon={o.pokemon} alt="" className="h-12 w-12 object-contain" /><div className="min-w-0 flex-1"><b>{o.pokemon.name}</b><Tags types={o.pokemon.types} /></div><button className="rounded-lg bg-violet-500/25 px-3 py-2 text-xs font-bold" onClick={() => setComparing(comparing === o.pokemon.id ? null : o.pokemon.id)}>Comparar</button></div>
      <p className="analysis-note mt-2">Reduce debilidades frente a</p><Tags types={o.improved} empty="Ninguna" />
      {selectedOption?.pokemon.id === o.pokemon.id && <div className="mt-3 border-t border-white/10 pt-3"><p className="analysis-note">Cobertura potencial por tipos</p><Tags types={o.potential} /><p className="analysis-note mt-2">Nuevos tipos cubiertos</p><Tags types={o.added} /><p className="analysis-note mt-2">Debilidades compartidas que aumentan</p><Tags types={o.worsened} /><button onClick={() => onAdd(targetIndex, o.pokemon)} className="mt-3 rounded-lg bg-violet-600 px-3 py-2 text-xs font-bold">Configurar candidato</button></div>}
    </div>)}
    {options.length > 3 && <button className="analysis-more" onClick={() => setAllOptions(!allOptions)}>{allOptions ? 'Ver menos' : 'Otras opciones'} <ChevronDown size={15} /></button>}
  </section>;
  return <div className="team-analysis">
    <div className="grid grid-cols-6 gap-1.5 sm:gap-3">{slots.map((slot,i) => {
      const p = slot && byId.get(slot.id);
      return <button key={i} onClick={() => p ? onEdit(i) : onAdd(i)} aria-label={p ? `Editar ${p.name}` : `Añadir Pokémon al puesto ${i+1}`} className="relative flex min-w-0 flex-col items-center justify-center rounded-xl border border-white/10 bg-[var(--surface)] p-1 sm:p-2">
        {p ? <PokemonSprite pokemon={p} shiny={slot.shiny} alt="" className="h-10 w-full object-contain sm:h-16" /> : <Plus size={20} className="my-3 text-white/40" />}
        <span className="mt-1 h-1 w-4/5 rounded-full" style={{background:p ? typeColor(p.types?.[0]) : '#ffffff20'}} />
        <span className="hidden max-w-full truncate text-[10px] sm:block">{p?.name || 'Vacío'}</span>
      </button>;
    })}</div>
    <h2 className="mt-3 text-lg font-bold">Análisis del equipo <span className="ml-1 text-xs font-medium text-white/50">{members.length}/6</span></h2>
    <nav aria-label="Análisis del equipo" className="my-3 flex gap-1 overflow-x-auto pb-1">{tabs.map(([key,label,Icon]) => <button key={key} onClick={() => setTab(key)} aria-pressed={tab===key} className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold ${tab===key ? 'bg-violet-500/25 text-violet-100' : 'text-white/60'}`}><Icon size={16} />{(tab===key || key==='summary') && label}</button>)}</nav>
    {tab==='summary' && <>{weakSection}{attackSection}<button onClick={() => setTab('options')} className="analysis-more mt-3">Ver recomendaciones para el equipo <Target size={16} /></button></>}
    {tab==='defense' && <>{weakSection}<section className="analysis-section"><h2>Resistencias e inmunidades</h2><div className="analysis-list">{ALL_TYPES.map(t => ({type:t, resistant:result.rows.filter(m => m.defense[t] < 1)})).filter(r => r.resistant.length).map(r => <div key={r.type} className="analysis-row"><TypeTag type={r.type} /><div className="ml-auto flex flex-wrap gap-1">{r.resistant.map(m => <span key={m.index} title={m.pokemon.name + ' ×' + m.defense[r.type]} className="flex items-center text-[10px]"><PokemonSprite pokemon={m.pokemon} className="h-7 w-7 object-contain" />{m.defense[r.type] === 0 ? '0×' : ''}</span>)}</div></div>)}</div></section></>}{tab==='attack' && attackSection}{tab==='options' && optionsSection}
    {tab==='stats' && <section className="analysis-section"><h2>Estadísticas del equipo</h2><div className="analysis-list p-3">{STAT_KEYS.map(key => {const values=members.map(m => calculateStats(m.pokemon,m.slot.level,m.slot.training)[key]); const avg=values.length ? Math.round(values.reduce((a,b)=>a+b,0)/values.length) : 0; return <div key={key} className="analysis-row"><span>{STAT_LABELS[key]}</span><b className="ml-auto">{avg} media</b></div>;})}</div></section>}
    <p className="analysis-note mt-3"><Pencil size={12} className="mr-1 inline" />Toca un sprite para editar su configuración.</p>
  </div>;
}
