import { normalizeMapZone } from './pokemonAreaMapLocations';

// Los textos de localización de los legendarios nombran el lugar del evento.
// Algunas zonas del juego usan otro nombre interno en el mapa (pisos, salas del
// Frente, etc.). Estos alias solo traducen el texto al nombre que ya existe en
// `pokemonAreas.mapLocations`; no añaden ubicaciones nuevas.
const ZONE_ALIASES = [
  { phrase: 'zona pentagonal', zones: ['retaguardia torneo'] },
  { phrase: 'torre del frente', zones: ['retaguardia torre'] },
  { phrase: 'fabrica del frente', zones: ['retaguardia fabrica'] },
  { phrase: 'palacio del frente', zones: ['retaguardia palacio'] },
  { phrase: 'zona del frente', zones: ['retaguardia zona'] },
  { phrase: 'supervivencia del frente', zones: ['retaguardia supervivencia'] },
  { phrase: 'isla remolino', zones: ['cueva remolino'] },
  {
    phrase: 'cueva helada',
    zones: ['cueva helada piso inferior', 'cueva helada piso medio', 'cueva helada piso superior'],
  },
  {
    phrase: 'cueva metal',
    zones: ['cueva metal piso inferior', 'cueva metal piso medio', 'cueva metal piso superior'],
  },
  { phrase: 'bosque silluam', zones: ['bosque siluam'] },
  { phrase: 'cueva retaguardia', zones: ['cueva retaguardia centro'] },
];

const titleCase = (value = '') =>
  String(value)
    .split(' ')
    .filter(Boolean)
    .map((word) => word.charAt(0).toLocaleUpperCase('es') + word.slice(1))
    .join(' ');

/**
 * Índice de zonas dibujables: nombre visible + nombre normalizado + mapa.
 * Se construye con las mismas claves que usa el visor (`zona:mapa:estilo`).
 */
export function buildLegendaryZoneIndex(areas) {
  const mapLocations = areas?.mapLocations || {};
  const displayNames = new Map();
  for (const entry of Object.values(areas?.ids || {})) {
    for (const wild of entry?.wild || []) {
      const key = normalizeMapZone(wild?.zone);
      if (key && !displayNames.has(key)) displayNames.set(key, String(wild.zone).trim());
    }
  }

  const byNormalizedName = new Map();
  for (const key of Object.keys(mapLocations)) {
    const value = mapLocations[key];
    if (!Array.isArray(value) ? !value : value.length === 0) continue;
    const parts = key.split(':');
    if (parts.length < 3) continue;
    const map = Number(parts[parts.length - 2]);
    const rawName = parts.slice(0, parts.length - 2).join(':');
    const normalized = normalizeMapZone(rawName);
    if (!normalized || byNormalizedName.has(normalized)) continue;
    byNormalizedName.set(normalized, {
      normalized,
      name: displayNames.get(normalized) || titleCase(rawName),
      map,
    });
  }

  return [...byNormalizedName.values()].sort((a, b) => b.normalized.length - a.normalized.length);
}

/** Zonas del mapa mencionadas en el texto de localización de un legendario. */
export function matchLegendaryZones(location, zoneIndex = []) {
  const text = ` ${normalizeMapZone(location)} `;
  const found = [];
  const seen = new Set();

  const add = (zone, position) => {
    if (!zone || seen.has(zone.normalized)) return;
    seen.add(zone.normalized);
    found.push({ ...zone, position });
  };

  for (const zone of zoneIndex) {
    if (zone.normalized.length < 3) continue;
    const position = text.indexOf(` ${zone.normalized} `);
    if (position >= 0) add(zone, position);
  }

  // Los alias traducen nombres del texto a zonas dibujables. Se aplican todos
  // los que aparezcan para no perder zonas cuando el texto menciona varias.
  for (const alias of ZONE_ALIASES) {
    const position = text.indexOf(` ${alias.phrase} `);
    if (position < 0) continue;
    for (const target of alias.zones) {
      add(zoneIndex.find((zone) => zone.normalized === target), position);
    }
  }

  return found.sort((a, b) => a.position - b.position).map((zone) => zone.name);
}

/** Estado especial que el propio texto del juego describe para el legendario. */
export function legendaryStatus(location) {
  const text = String(location || '');
  return {
    wandering: /\berrante\b/i.test(text),
    evasive: /\bevasiv[oa]\b/i.test(text),
  };
}

/** Cómo se obtiene: encuentro, evolución, cría o no disponible. */
export function legendaryObtainKind(location) {
  const text = normalizeMapZone(location);
  if (/^no disponible/.test(text)) return 'unavailable';
  if (/^se obtiene evolucionando|^evolucionar a/.test(text)) return 'evolution';
  if (/^se obtiene mediante crianza|^criar |^colocar .*guarderia/.test(text)) return 'breeding';
  return 'encounter';
}
