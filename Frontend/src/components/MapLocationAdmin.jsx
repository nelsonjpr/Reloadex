import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Expand, Hand, MapPinned, Minus, Pencil, Plus, X } from 'lucide-react';
import { getDataset, hydrateDataset } from '../api/store';
import { adminFetch } from '../api/auth';
import { normalizeMapZone } from '../data/pokemonAreaMapLocations';

const VIEW = { width: 1280, height: 720 };
const normalizeGeometry = (value = {}) => Object.fromEntries(
  Object.entries(value).map(([oldKey, valueForKey]) => {
    const legacy = oldKey.match(/^([^:]+):([13])$/);
    const key = legacy ? `${legacy[1]}:1:${legacy[2]}` : oldKey;
    return [key, Array.isArray(valueForKey) ? valueForKey : valueForKey ? [valueForKey] : []];
  }),
);

export default function MapLocationAdmin({ onStatus }) {
  const areas = getDataset('pokemonAreas');
  const locations = useMemo(() => {
    const counts = new Map();
    Object.values(areas.ids || {}).forEach((entry) => (entry.wild || []).forEach(({ zone }) => {
      const key = String(zone || '').trim();
      if (key) counts.set(key, (counts.get(key) || 0) + 1);
    }));
    return [...counts].map(([zone, count]) => ({ zone, count }))
      .sort((a, b) => a.zone.localeCompare(b.zone, 'es'));
  }, [areas]);
  const pokemonRows = useMemo(() => {
    const rows = getDataset('reloadex');
    return (Array.isArray(rows) ? rows : rows?.pokemon || []).filter((pokemon) => {
      const entry = areas.ids?.[String(pokemon.id)] || {};
      const hasWildPlace = (entry.wild || []).some((item) => String(item.zone || '').trim());
      const hasTradePlace = (entry.trades || []).some((item) => String(item.place || '').trim());
      return !hasWildPlace && !hasTradePlace;
    }).sort((a, b) => String(a.displayName || a.name).localeCompare(String(b.displayName || b.name), 'es'));
  }, [areas]);
  const [geometry, setGeometry] = useState({});
  const [geometryReady, setGeometryReady] = useState(false);
  const [filter, setFilter] = useState('');
  const [selected, setSelected] = useState('');
  const [mode, setMode] = useState('locations');
  const [selectedPokemon, setSelectedPokemon] = useState(null);
  const [selectedRectIndex, setSelectedRectIndex] = useState(0);
  const [map, setMap] = useState(1);
  const [style, setStyle] = useState(1);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [drawStart, setDrawStart] = useState(null);
  const [draftRect, setDraftRect] = useState(null);
  const [gesture, setGesture] = useState(null);
  const [shape, setShape] = useState('rectangle');
  const [expanded, setExpanded] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [editorTool, setEditorTool] = useState('draw');
  const keyFor = (zone, region, mapStyle) => `${normalizeMapZone(zone)}:${region}:${mapStyle}`;
  const pokemonKeyFor = (pokemon, region, mapStyle) => `pokemon:${pokemon.id}:${region}:${mapStyle}`;
  const activeKey = mode === 'unknown' && selectedPokemon
    ? pokemonKeyFor(selectedPokemon, map, style)
    : selected ? keyFor(selected, map, style) : '';
  const rects = activeKey ? (geometry[activeKey] || []) : [];
  const area = rects[selectedRectIndex] || null;
  const filtered = locations.filter(({ zone }) => normalizeMapZone(zone).includes(normalizeMapZone(filter)));
  const filteredPokemon = pokemonRows.filter((pokemon) => normalizeMapZone(`${pokemon.displayName || pokemon.name} ${pokemon.id}`).includes(normalizeMapZone(filter)));
  useEffect(() => {
    let alive = true;
    adminFetch('/admin/map-locations')
      .then((value) => { if (alive) setGeometry(normalizeGeometry(value)); })
      .catch((error) => { if (alive) onStatus?.(`No se pudieron cargar las marcas guardadas: ${error.message}`); })
      .finally(() => { if (alive) setGeometryReady(true); });
    return () => { alive = false; };
  }, [onStatus]);
  useEffect(() => { setSelectedRectIndex(0); }, [selected, selectedPokemon, mode, map, style]);
  useEffect(() => {
    if (!dirty) return undefined;
    const warnBeforeLeaving = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warnBeforeLeaving);
    return () => window.removeEventListener('beforeunload', warnBeforeLeaving);
  }, [dirty]);
  const toPoint = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: Math.max(0, Math.min(VIEW.width, (event.clientX - rect.left) * VIEW.width / rect.width)),
      y: Math.max(0, Math.min(VIEW.height, (event.clientY - rect.top) * VIEW.height / rect.height)) };
  };
  const startDraw = (event) => {
    if ((!selected && !(mode === 'unknown' && selectedPokemon)) || !geometryReady) return;
    const point = toPoint(event);
    const handle = event.target.dataset?.handle;
    const areaIndex = Number(event.target.dataset?.areaIndex);
    const targetArea = Number.isInteger(areaIndex) ? rects[areaIndex] : null;
    if (handle && targetArea) {
      setSelectedRectIndex(areaIndex);
      setGesture({ mode: 'resize', handle, index: areaIndex, start: point, origin: targetArea });
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }
    if (event.target.dataset?.area && targetArea) {
      setSelectedRectIndex(areaIndex);
      setGesture({ mode: 'move', index: areaIndex, start: point, origin: targetArea });
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }
    if (event.target.dataset?.drawingSurface !== 'true') return;
    setDrawStart(point); setDraftRect({ x: point.x, y: point.y, width: 0, height: 0 });
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const updateDraw = (event) => {
    if (gesture) {
      const point = toPoint(event); const dx = point.x - gesture.start.x; const dy = point.y - gesture.start.y;
      const origin = gesture.origin;
      let next = origin;
      if (gesture.mode === 'move') next = { ...origin, x: Math.max(0, Math.min(VIEW.width - origin.width, origin.x + dx)), y: Math.max(0, Math.min(VIEW.height - origin.height, origin.y + dy)) };
      else {
        const left = gesture.handle.includes('w'); const top = gesture.handle.includes('n');
        const x1 = left ? Math.max(0, Math.min(origin.x + origin.width - 4, origin.x + dx)) : origin.x;
        const y1 = top ? Math.max(0, Math.min(origin.y + origin.height - 4, origin.y + dy)) : origin.y;
        const x2 = left ? origin.x + origin.width : Math.max(origin.x + 4, Math.min(VIEW.width, origin.x + origin.width + dx));
        const y2 = top ? origin.y + origin.height : Math.max(origin.y + 4, Math.min(VIEW.height, origin.y + origin.height + dy));
        next = { x: x1, y: y1, width: x2 - x1, height: y2 - y1 };
      }
      setGeometry((prev) => {
        const key = activeKey; const nextRects = [...(prev[key] || [])];
        nextRects[gesture.index] = next; return { ...prev, [key]: nextRects };
      }); setDirty(true); return;
    }
    if (!drawStart) return;
    const point = toPoint(event);
    const dx = Math.abs(point.x - drawStart.x); const dy = Math.abs(point.y - drawStart.y);
    const maxWidth = point.x < drawStart.x ? drawStart.x : VIEW.width - drawStart.x;
    const maxHeight = point.y < drawStart.y ? drawStart.y : VIEW.height - drawStart.y;
    const side = Math.min(Math.max(dx, dy), maxWidth, maxHeight);
    const width = shape === 'square' ? side : dx; const height = shape === 'square' ? side : dy;
    setDraftRect({ x: point.x < drawStart.x ? drawStart.x - width : drawStart.x,
      y: point.y < drawStart.y ? drawStart.y - height : drawStart.y, width, height });
  };
  const endDraw = () => {
    if (gesture) { setGesture(null); return; }
    if (!draftRect || draftRect.width < 3 || draftRect.height < 3) { setDrawStart(null); setDraftRect(null); return; }
    const key = activeKey; const nextRects = [...rects, draftRect];
    setGeometry((prev) => ({ ...prev, [key]: nextRects }));
    setSelectedRectIndex(nextRects.length - 1);
    setDirty(true); setDrawStart(null); setDraftRect(null);
  };
  const save = async () => {
    setSaving(true);
    try {
      await adminFetch('/admin/map-locations', { method: 'PATCH', body: { map_locations: geometry } });
      hydrateDataset('pokemonAreas', { ...getDataset('pokemonAreas'), mapLocations: geometry });
      setDirty(false); onStatus?.('Mapa guardado como borrador. Publícalo para que lo vean todos.');
      return true;
    } catch (error) { onStatus?.(`Error al guardar el mapa: ${error.message}`); return false; }
    finally { setSaving(false); }
  };
  const closeEditor = async () => {
    if (dirty && !await save()) return;
    setExpanded(false);
  };
  useEffect(() => {
    if (!expanded) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const closeOnEscape = (event) => { if (event.key === 'Escape') void closeEditor(); };
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [expanded, closeEditor]);
  const remove = () => {
    const key = activeKey; const nextRects = rects.filter((_, index) => index !== selectedRectIndex);
    const next = { ...geometry };
    if (nextRects.length) next[key] = nextRects; else delete next[key];
    setGeometry(next); setSelectedRectIndex(Math.max(0, selectedRectIndex - 1)); setDirty(true);
  };
  const hint = 'Arrastra el área para moverla; usa las esquinas blancas para cambiar su tamaño.';
  const renderMapCanvas = (large = false) => <div style={large ? { width: `${zoom}%`, minWidth: '100%' } : undefined}
    className={`rounded-lg border border-white/15 bg-[#163b56] ${large ? 'min-h-full' : 'overflow-hidden'}`}>
    <svg viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}
      className={`block h-auto w-full ${large ? 'max-w-none' : ''} ${large && editorTool === 'pan' ? 'touch-pan-x touch-pan-y cursor-grab' : 'touch-none cursor-crosshair'}`}
      onPointerDown={large && editorTool === 'pan' ? undefined : startDraw}
      onPointerMove={large && editorTool === 'pan' ? undefined : updateDraw}
      onPointerUp={large && editorTool === 'pan' ? undefined : endDraw}
      onPointerCancel={large && editorTool === 'pan' ? undefined : endDraw}>
      <image href={`/maps/mapa${map}-estilo${style}.png`} width={VIEW.width} height={VIEW.height} preserveAspectRatio="none" />
      <rect x="0" y="0" width={VIEW.width} height={VIEW.height} fill="transparent" data-drawing-surface="true" />
      {rects.map((rect, index) => <g key={`${rect.x}-${rect.y}-${index}`}>
        <rect data-area="true" data-area-index={index} x={rect.x} y={rect.y} width={rect.width} height={rect.height}
          fill="#ff172c" fillOpacity={index === selectedRectIndex ? '.42' : '.24'} stroke="#ff4052" strokeWidth={index === selectedRectIndex ? '5' : '3'} />
        {index === selectedRectIndex && [['nw', rect.x, rect.y], ['ne', rect.x + rect.width, rect.y], ['sw', rect.x, rect.y + rect.height], ['se', rect.x + rect.width, rect.y + rect.height]].map(([handle, x, y]) =>
          <circle key={handle} data-handle={handle} data-area-index={index} cx={x} cy={y} r="10" fill="#fff" stroke="#e11d48" strokeWidth="4" />)}
      </g>)}
      {draftRect && <rect x={draftRect.x} y={draftRect.y} width={draftRect.width} height={draftRect.height} fill="#ff172c" fillOpacity=".4" stroke="#fff" strokeWidth="3" strokeDasharray="8 6" />}
    </svg>
  </div>;
  const mapControls = (large = false) => <>
    <label className="sr-only" htmlFor={large ? 'map-editor-region-full' : 'map-editor-region'}>Mapa</label>
    <select id={large ? 'map-editor-region-full' : 'map-editor-region'} value={map} onChange={(event) => setMap(Number(event.target.value))}
      className="min-h-10 rounded-lg border border-white/15 bg-slate-900 px-3 text-sm text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300">
      {[1, 2, 3, 4].map((value) => <option key={value} value={value}>Mapa {value}</option>)}
    </select>
    <div className="flex gap-1" aria-label="Estilo del mapa">{[1, 2, 3].map((value) => <button type="button" key={value} onClick={() => setStyle(value)}
      className={`min-h-10 rounded-lg px-3 text-xs font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 ${style === value ? 'bg-rose-500 text-white' : 'bg-white/10 text-white/75'}`}>Estilo {value}</button>)}</div>
  </>;
  const drawingControls = (large = false) => <>
    <button type="button" onClick={() => setShape('rectangle')} disabled={!geometryReady}
      className={`min-h-10 rounded-lg px-3 text-xs font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 ${shape === 'rectangle' ? 'bg-rose-500 text-white' : 'bg-white/10 text-white/75'}`}>Rectángulo</button>
    <button type="button" onClick={() => setShape('square')} disabled={!geometryReady}
      className={`min-h-10 rounded-lg px-3 text-xs font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 ${shape === 'square' ? 'bg-rose-500 text-white' : 'bg-white/10 text-white/75'}`}>Cuadrado</button>
    {large && <button type="button" onClick={() => setEditorTool((current) => current === 'draw' ? 'pan' : 'draw')}
      aria-pressed={editorTool === 'pan'} className={`flex min-h-10 items-center gap-2 rounded-lg px-3 text-xs font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 ${editorTool === 'pan' ? 'bg-sky-500 text-white' : 'bg-white/10 text-white/75'}`}>
      {editorTool === 'pan' ? <Hand size={15} /> : <Pencil size={15} />}{editorTool === 'pan' ? 'Mover mapa' : 'Dibujar'}</button>}
    <button type="button" onClick={remove} disabled={!area}
      className="min-h-10 rounded-lg bg-white/10 px-3 text-xs font-semibold text-white/75 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 disabled:opacity-35">Borrar seleccionado</button>
  </>;
  const editorModal = expanded && createPortal(
    <div className="fixed inset-0 z-[250] flex flex-col bg-[#07111b] text-white" role="dialog" aria-modal="true" aria-labelledby="map-editor-title"
      style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
        <div className="min-w-0">
          <h2 id="map-editor-title" className="truncate text-base font-bold">Editar {selected || `${selectedPokemon?.displayName || selectedPokemon?.name} · Ubicación desconocida`}</h2>
          <p className="mt-0.5 text-xs text-white/55">Mapa {map} · Estilo {style} · {rects.length} {rects.length === 1 ? 'área marcada' : 'áreas marcadas'}</p>
        </div>
        <button type="button" onClick={closeEditor} aria-label="Guardar y cerrar editor ampliado"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"><X size={21} /></button>
      </header>
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-white/10 px-3 py-2">
        {mapControls(true)}
        {drawingControls(true)}
        <div className="ml-auto flex min-h-10 items-center gap-1 rounded-lg bg-white/10 px-1">
          <button type="button" onClick={() => setZoom((value) => Math.max(100, value - 50))} disabled={zoom <= 100} aria-label="Alejar mapa"
            className="flex h-9 w-9 items-center justify-center rounded-md text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 disabled:opacity-35"><Minus size={17} /></button>
          <span className="min-w-12 text-center text-xs tabular-nums text-white/75">{zoom}%</span>
          <button type="button" onClick={() => setZoom((value) => Math.min(300, value + 50))} disabled={zoom >= 300} aria-label="Acercar mapa"
            className="flex h-9 w-9 items-center justify-center rounded-md text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 disabled:opacity-35"><Plus size={17} /></button>
        </div>
      </div>
      <p className="shrink-0 px-4 py-2 text-xs text-white/65" aria-live="polite">
        {editorTool === 'pan' ? 'Arrastra para desplazarte por el mapa. Vuelve a «Dibujar» para marcar áreas.' : hint}
      </p>
      <div className="min-h-0 flex-1 overflow-auto overscroll-contain px-2 pb-2" aria-label="Mapa ampliado; desplázate para recorrerlo">
        {renderMapCanvas(true)}
      </div>
      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#0a1723] px-4 py-3">
        <p className={`text-xs ${dirty ? 'text-amber-200' : 'text-emerald-200'}`}>
          {dirty ? 'Cambios sin guardar' : 'Borrador sincronizado'}<span className="mt-1 block text-[11px] text-white/55">Se guarda como borrador; aún debes publicarlo desde Administración.</span>
        </p>
        <button type="button" disabled={saving || !geometryReady} onClick={closeEditor}
          className="pill cyber-panel--interactive flex min-h-11 items-center gap-2 !px-4 !py-2 text-sm font-bold text-white disabled:opacity-40">
          <Check size={16} /> {saving ? 'Guardando…' : dirty ? 'Guardar y cerrar' : 'Listo'}
        </button>
      </footer>
    </div>,
    document.body,
  );

  return <section className="glass-effect mt-4 space-y-3 p-4" aria-label="Editor de áreas del mapa">
    <header className="flex items-center gap-2"><MapPinned size={18} className="text-rose-300" /><div><h2 className="text-sm font-bold text-white">Mapas de Pokémon</h2><p className="text-xs text-white/55">Marca zonas conocidas o ubica los que aún no tienen encuentros registrados</p></div></header>
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={() => { setMode('locations'); setSelectedPokemon(null); setSelected(''); setFilter(''); }}
        className={`rounded-lg px-3 py-2 text-xs ${mode === 'locations' ? 'bg-rose-500 text-white' : 'bg-white/10 text-white/70'}`}>Zonas conocidas</button>
      <button type="button" onClick={() => { setMode('unknown'); setSelected(null); setSelectedPokemon(null); setFilter(''); }}
        className={`rounded-lg px-3 py-2 text-xs ${mode === 'unknown' ? 'bg-rose-500 text-white' : 'bg-white/10 text-white/70'}`}>Sin ubicación ({pokemonRows.length})</button>
    </div>
    <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={mode === 'unknown' ? 'Buscar Pokémon…' : 'Buscar ruta, ciudad o cueva…'} aria-label={mode === 'unknown' ? 'Buscar Pokémon sin ubicación' : 'Buscar ubicación'}
      className="glass-effect w-full px-3 py-2 text-sm text-white placeholder:text-white/40" />
    <div className="max-h-44 space-y-1 overflow-y-auto" aria-label="Ubicaciones con Pokémon">
      {mode === 'locations' && filtered.map(({ zone, count }) => <button key={zone} type="button" onClick={() => { setSelected(zone); setSelectedPokemon(null); }} aria-pressed={selected === zone}
        className={`glass-effect flex w-full items-center justify-between px-3 py-2 text-left text-xs ${selected === zone ? '!text-rose-200 ring-1 ring-rose-300/60' : 'text-white/75'}`}>
        <span>{zone}</span><span className="text-white/45">{count} encuentros</span></button>)}
      {mode === 'unknown' && filteredPokemon.map((pokemon) => <button key={pokemon.id} type="button" onClick={() => { setSelected(''); setSelectedPokemon(pokemon); }} aria-pressed={String(selectedPokemon?.id) === String(pokemon.id)}
        className={`glass-effect flex w-full items-center justify-between px-3 py-2 text-left text-xs ${String(selectedPokemon?.id) === String(pokemon.id) ? '!text-rose-200 ring-1 ring-rose-300/60' : 'text-white/75'}`}>
        <span>{pokemon.displayName || pokemon.name}</span><span className="text-white/45">#{pokemon.id}</span></button>)}
      {mode === 'locations' && !filtered.length && <p className="p-3 text-center text-xs text-white/45">No hay ubicaciones que coincidan.</p>}
      {mode === 'unknown' && !filteredPokemon.length && <p className="p-3 text-center text-xs text-white/45">No hay Pokémon que coincidan.</p>}
    </div>
    {(selected || (mode === 'unknown' && selectedPokemon)) && <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-white">{selected || `${selectedPokemon.displayName || selectedPokemon.name} · Ubicación desconocida`}</p>
        <div className="flex flex-wrap items-center gap-2">{mapControls()}</div>
      </div>
      <div className="flex flex-wrap items-center gap-2">{drawingControls()}
      <button type="button" onClick={() => { setZoom(200); setEditorTool('pan'); setExpanded(true); }} disabled={!geometryReady}
          className="ml-auto flex min-h-10 items-center gap-2 rounded-lg bg-white/10 px-3 text-xs font-semibold text-white hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 disabled:opacity-40">
          <Expand size={15} /> Ampliar editor
        </button>
      </div>
      <p className="text-[11px] text-white/65">{geometryReady ? `${hint} ${mode === 'unknown' ? 'Esta marca será exclusiva de este Pokémon.' : 'La marca se comparte con todos los Pokémon de esta ubicación.'} Puedes añadir varios rectángulos.` : 'Cargando las marcas guardadas…'}</p>
      {renderMapCanvas()}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={`text-xs ${dirty ? 'text-amber-200' : 'text-emerald-200'}`}>{dirty ? 'Cambios sin guardar' : 'Borrador sincronizado'}</span>
        <button type="button" disabled={!dirty || saving || !geometryReady} onClick={save} className="pill cyber-panel--interactive flex items-center gap-2 !py-2 text-xs font-bold text-white disabled:opacity-40">
          <Check size={15} /> {saving ? 'Guardando…' : 'Guardar borrador'}</button>
      </div>
      <p className="text-[10px] leading-4 text-white/55">Después de guardar, usa «Publicar cambios» para actualizar las fichas de todos los usuarios.</p>
    </>}
    {editorModal}
  </section>;
}
