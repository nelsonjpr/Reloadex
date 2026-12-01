import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Expand, MapPinned, X } from 'lucide-react';
import { normalizeMapZone } from '../data/pokemonAreaMapLocations';
import { getDataset } from '../api/store';

const MAPS = [
  { id: 1, name: 'Mapa 1' },
  { id: 2, name: 'Mapa 2' },
  { id: 3, name: 'Mapa 3' },
  { id: 4, name: 'Mapa 4' },
];

function imageFor(map, style, hidden) {
  const suffix = map === 3 && hidden ? '-con-zonas-ocultas' : '';
  return `/maps/mapa${map}-estilo${style}${suffix}.png`;
}

/** Visor regional. Los mapas no incluyen una capa de coordenadas oficial. */
export default function PokemonAreaMap({ zones = [], pokemonId, unknownFallback = false }) {
  const [map, setMap] = useState(1);
  const [style, setStyle] = useState(2);
  const [hidden, setHidden] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const zoneNames = useMemo(
    () => [...new Set(zones.map((zone) => String(zone || '').trim()).filter(Boolean))],
    [zones],
  );
  // En el fallback las zonas están vacías para todos; incluye el Pokémon para
  // reiniciar el mapa al abrir otra ficha sin ubicación.
  const zoneSignature = `${unknownFallback ? pokemonId : ''}|${zoneNames.join('|')}`;
  const lastZoneSignature = useRef(zoneSignature);
  const [mapManuallySelected, setMapManuallySelected] = useState(false);
  const availableMaps = useMemo(() => {
    const stored = getDataset('pokemonAreas').mapLocations || {};
    const wanted = zoneNames.map((zone) => normalizeMapZone(zone));
    const maps = new Set();
    Object.entries(stored).forEach(([key, value]) => {
      if (!Array.isArray(value) ? !value : value.length === 0) return;
      const parts = key.split(':');
      const unknownKey = unknownFallback && parts[0] === 'pokemon' && String(parts[1]) === String(pokemonId);
      if (!unknownKey && !wanted.includes(parts[0])) return;
      const mapNumber = unknownKey ? Number(parts[2]) : parts.length >= 3 ? Number(parts[1]) : 1;
      if (mapNumber >= 1 && mapNumber <= MAPS.length) maps.add(mapNumber);
    });
    return [...maps].sort((a, b) => a - b);
  }, [zoneNames, unknownFallback, pokemonId]);
  const activeLocations = useMemo(() => {
    const stored = getDataset('pokemonAreas').mapLocations || {};
    if (unknownFallback) {
      const area = stored[`pokemon:${pokemonId}:${map}:${style}`]
        || stored[`pokemon:${pokemonId}:${map}:1`]
        || stored[`pokemon:${pokemonId}:${map}:2`]
        || stored[`pokemon:${pokemonId}:${map}:3`];
      if (!area) return [];
      return [{ zone: 'Desconocida', drawnAreas: Array.isArray(area) ? area : [area] }];
    }
    return zoneNames.flatMap((zone) => {
      const normalized = normalizeMapZone(zone);
      const area = stored[`${normalized}:${map}:${style}`]
        || stored[`${normalized}:${map}:1`]
        || stored[`${normalized}:${map}:2`]
        || stored[`${normalized}:${map}:3`]
        || (map === 1
          ? stored[`${normalized}:1`] || stored[`${normalized}:2`] || stored[`${normalized}:3`]
          : null);
      if (!area) return [];
      const rectangles = Array.isArray(area) ? area : [area];
      return [{ zone, map, x: 0, y: 0, drawnAreas: rectangles }];
    });
  }, [zoneNames, map, style, unknownFallback, pokemonId]);
  const hasAnyDrawnArea = availableMaps.length > 0 || unknownFallback;
  const activeMarkers = useMemo(() => {
    return activeLocations;
  }, [activeLocations]);
  useEffect(() => {
    if (lastZoneSignature.current !== zoneSignature) {
      lastZoneSignature.current = zoneSignature;
      setMapManuallySelected(false);
      if (availableMaps.length) setMap(availableMaps[0]);
      else if (unknownFallback) setMap(1);
      return;
    }
    if (!mapManuallySelected && !activeLocations.length && availableMaps.length && !availableMaps.includes(map)) {
      setMap(availableMaps[0]);
    }
  }, [zoneSignature, availableMaps, mapManuallySelected, activeLocations.length, map]);

  useEffect(() => {
    if (!expanded) return undefined;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setExpanded(false);
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [expanded]);

  const mapImage = (
    <>
      <img src={imageFor(map, style, hidden)} alt={`Vista general del ${MAPS[map - 1].name}, estilo ${style}`}
        className="block h-auto w-full" loading="lazy" decoding="async" />
      {activeLocations.length > 0 && (
        <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 1280 720" preserveAspectRatio="none" aria-hidden="true">
          {activeMarkers.map((location) => (
            <g key={location.zone}>
                {(location.drawnAreas || []).map((area, index) => (
                  <rect key={`drawn-${index}`} x={area.x} y={area.y} width={area.width} height={area.height}
                    className="area-map-place-area" />
                ))}
            </g>
          ))}
        </svg>
      )}
      {unknownFallback && <span className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 border-2 border-slate-800/70 bg-slate-100/75 px-6 py-3 text-center text-xl font-bold tracking-wide text-slate-800 shadow-lg sm:px-8 sm:py-4 sm:text-3xl">Desconocida</span>}
    </>
  );

  if (!hasAnyDrawnArea) return null;

  return (
    <section className="mt-5 border-t border-white/10 pt-5" aria-label="Mapas de Reloaded">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <MapPinned size={18} className="text-rose-300" />
          <h4 className="text-sm font-semibold text-white">{unknownFallback ? 'Mapa de ubicación desconocida' : 'Mapa del juego'}</h4>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="sr-only" htmlFor="area-map-region">Región</label>
          <select id="area-map-region" value={map} onChange={(event) => { setMap(Number(event.target.value)); setMapManuallySelected(true); }}
            className="rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-rose-300">
            {MAPS.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          <label className="sr-only" htmlFor="area-map-style">Estilo del mapa</label>
          <select id="area-map-style" value={style} onChange={(event) => setStyle(Number(event.target.value))}
            className="rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-rose-300">
            {[1, 2, 3].map((value) => <option key={value} value={value}>Estilo {value}</option>)}
          </select>
        </div>
      </div>

      {map === 3 && (
        <label className="mt-3 flex w-fit items-center gap-2 text-xs text-white/75">
          <input type="checkbox" checked={hidden} onChange={(event) => setHidden(event.target.checked)}
            className="accent-rose-400" /> Mostrar zonas ocultas
        </label>
      )}

      <div className="relative mt-3 overflow-hidden rounded-xl border border-white/10 bg-[#163b56]">
        <button type="button" onClick={() => setExpanded(true)} aria-label={`Ampliar ${MAPS[map - 1].name}`}
          className="group relative block w-full cursor-zoom-in text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-rose-300">
          {mapImage}
          <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-slate-950/85 px-3 py-1.5 text-xs font-semibold text-white opacity-90 shadow-lg transition group-hover:bg-rose-700">
            <Expand size={14} /> Toca para ampliar
          </span>
        </button>
      </div>

      {expanded && createPortal(
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/95 p-2 sm:p-5" role="dialog" aria-modal="true" aria-label={`${MAPS[map - 1].name} ampliado`}
          onMouseDown={(event) => { if (event.target === event.currentTarget) setExpanded(false); }}>
          <div className="relative max-h-full w-full max-w-[min(96vw,1600px)] overflow-auto rounded-xl border border-white/15 bg-[#10283a] shadow-2xl">
            <button type="button" onClick={() => setExpanded(false)} aria-label="Cerrar mapa ampliado"
              className="absolute right-2 top-2 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/75 text-white ring-1 ring-white/20 hover:bg-rose-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300">
              <X size={21} />
            </button>
            <div className="relative">{mapImage}</div>
            <p className="px-3 py-2 text-center text-xs text-white/70">{MAPS[map - 1].name} · Estilo {style} · Toca fuera del mapa o pulsa Esc para cerrar</p>
          </div>
        </div>,
        document.body,
      )}

      {zoneNames.length > 0 ? (
        <div className="mt-3">
          <p className="text-xs font-semibold text-white/80">Zonas registradas para este Pokémon</p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {zoneNames.map((name) => <li key={name} className="rounded-full border border-rose-300/25 bg-rose-400/10 px-2.5 py-1 text-[11px] text-rose-100">{name}</li>)}
          </ul>
        </div>
      ) : !unknownFallback ? (
        <p className="mt-3 text-xs text-white/60">Este Pokémon no tiene zonas de captura registradas.</p>
      ) : null}

    </section>
  );
}
