/**
 * Complementa las zonas generadas desde el GML con la «Guía de Obtención de
 * cada Pokémon disponible en Pokémon Reloaded». Solo añade zonas que el
 * Pokémon todavía no tiene; los métodos que no son una zona (evolución,
 * crianza, cambio de ropa, misiones) se guardan como nota de localización.
 */
import fs from 'node:fs';

const ZONE_PREFIXES = [
  'abismo', 'bosque', 'calle', 'campo', 'carril', 'cementerio', 'central', 'ciudad', 'cloaca',
  'costa', 'cueva', 'desierto', 'granja', 'guarida', 'isla', 'lago', 'laguna',
  'lab.', 'laboratorio', 'mansión', 'monte', 'pantano', 'parque', 'paraíso', 'playa', 'pozo',
  'pueblo', 'puerto', 'retaguardia', 'rio', 'río', 'ruinas', 'ruta',
  'santuario', 'superviv', 'teatro', 'templo', 'torre', 'tunel', 'túnel',
  'valle', 'volcán', 'zona',
];

const DIRECTIONS = ['norte', 'sur', 'este', 'oeste'];

const norm = (value) => String(value || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/´/g, "'")
  .toLowerCase()
  .replace(/\s+/g, ' ')
  .trim()
  .replace(/\.$/, '');

const ZONE_PREFIXES_NORMALIZED = ZONE_PREFIXES.map(norm);

const capitalize = (value) => String(value || '').charAt(0).toUpperCase()
  + String(value || '').slice(1);

function splitTop(text) {
  const parts = [];
  let current = '';
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);

    const connector = depth === 0 && (ch === 'y' || ch === 'e' || ch === 'o')
      && /\s$/.test(current) && /\s/.test(text[i + 1] || '');
    const nextZone = depth === 0 && /[A-ZÁÉÍÓÚÑ]/.test(ch)
      && /\)\s$/.test(current);
    if (depth === 0 && (ch === ',' || connector || nextZone)) {
      const segment = current.trim();
      if (segment) parts.push(segment);
      current = nextZone ? ch : '';
      continue;
    }
    current += ch;
  }
  const last = current.trim();
  if (last) parts.push(last);
  return parts;
}

function looksLikeZone(segment) {
  const value = norm(segment).replace(/^(en|de)\s+/, '');
  return value.startsWith('lab. ')
    || ZONE_PREFIXES_NORMALIZED.some((prefix) => value === prefix || value.startsWith(`${prefix} `));
}

function buildZoneCatalog(ids) {
  const catalog = new Map();
  const prefixes = new Map();
  const zones = [...new Set(Object.values(ids).flatMap((entry) => entry.wild.map((item) => item.zone)))];
  for (const zone of zones) {
    catalog.set(norm(zone), zone);
    const match = /^(.*?)\s*\(/.exec(norm(zone));
    if (match) {
      const key = match[1].trim();
      if (!prefixes.has(key)) prefixes.set(key, []);
      prefixes.get(key).push(zone);
    }
  }
  return { catalog, prefixes };
}

function zoneVariants(segment) {
  let value = segment.trim().replace(/^(en|de)\s+/i, '');
  if (/^granja\s+mu-?mu$/i.test(value)) value = 'Granja Mu-Mu';
  const trailing = /\s+los\s+(martes|miércoles|jueves|viernes|sábado|domingo)\s*$/i.exec(value);
  if (trailing) value = value.slice(0, trailing.index).trim();
  const match = /^(.*?)\s*\(([^)]*)\)\s*$/.exec(value);
  const base = match ? match[1].trim() : value;
  let qualifier = match ? match[2].trim() : '';
  if (trailing) qualifier = [qualifier, trailing[0].trim()].filter(Boolean).join(', ');
  const q = norm(qualifier);
  const directions = DIRECTIONS.filter((direction) =>
    new RegExp(`(^|[^a-z])${direction}([^a-z]|$)`).test(q));

  if (directions.length > 1) {
    return directions.map((direction) => ({
      zone: `${base} (${capitalize(direction)})`,
      qualifier,
      direction,
    }));
  }
  if (directions.length === 1) {
    return [{
      zone: `${base} (${capitalize(directions[0])})`,
      qualifier,
      direction: directions[0],
    }];
  }
  return [{ zone: value, qualifier, direction: '' }];
}

function canonicalize(variant, { catalog, prefixes }) {
  const normal = norm(variant.zone);
  if (catalog.has(normal)) return [catalog.get(normal)];

  const base = norm(variant.zone.replace(/\(.*$/, '').trim());
  if (catalog.has(base)) return [catalog.get(base)];

  if (base.startsWith('cueva retaguardia')) {
    const suffix = /^([^),]+)/.exec(variant.qualifier)?.[1]
      || /,\s*([^),]+)/.exec(variant.qualifier)?.[1]
      || '';
    const alt = `Retaguardia (${capitalize(suffix.trim())})`;
    if (catalog.has(norm(alt))) return [catalog.get(norm(alt))];
  }

  if (prefixes.has(base)) return prefixes.get(base);
  return [variant.zone];
}

function qualifierInfo(qualifier, direction = '') {
  const q = norm(qualifier);
  let when = '';
  if (/en todo momento/.test(q)) when = 'Día y noche';
  else if (/norte sale de dia/.test(q) && /este de noche/.test(q)) {
    when = direction === 'norte' ? 'Día' : 'Noche';
  } else if (/sur, noche/.test(q) && /oeste, dia/.test(q)) {
    when = direction === 'sur' ? 'Noche' : 'Día';
  } else if (/noche/.test(q)) when = 'Noche';
  else if (/dia/.test(q)) when = 'Día';

  let detail = '';
  if (qualifier) {
    const directionalDayNight = /norte sale de dia/.test(q) && /este de noche/.test(q)
      || /sur, noche/.test(q) && /oeste, dia/.test(q);
    const generic = directionalDayNight
      || /en todas las mencionadas|en todo momento|solamente de dia|solamente de noche|solo de dia|solo de noche/.test(q);
    const onlyDirection = DIRECTIONS.some((item) => q === item)
      || /^(sur|norte|este|oeste), (dia|noche)$/.test(q);
    if (!generic && !onlyDirection) {
      detail = capitalize(qualifier.replace(/^(sur|norte|este|oeste),\s*/i, ''));
    }
  }
  return { when, detail };
}

const NAME_ALIASES = new Map([
  ['victreebell', 'victreebel'],
]);

function resolveId(name, pokemonIndex, ids) {
  const value = NAME_ALIASES.get(norm(name))
    || norm(name).replace(' y sus aspectos', '');
  const names = new Map();
  for (const pokemon of pokemonIndex) {
    const key = norm(pokemon.name);
    if (!names.has(key)) names.set(key, []);
    names.get(key).push(Number(pokemon.id));
  }
  const keys = [...names.keys()].sort((a, b) => b.length - a.length);
  for (const key of keys) {
    if (value === key || value.startsWith(`${key} `)) {
      const candidates = names.get(key).sort((a, b) => a - b);
      const direct = candidates.find((id) => ids[String(id)]);
      if (direct) return direct;
    }
  }
  return null;
}

export function mergeGuideAreas({ ids, pokemonIndex, guidePath }) {
  const guide = fs.readFileSync(guidePath, 'utf8');
  const { catalog, prefixes } = buildZoneCatalog(ids);
  const stats = { entries: 0, addedZones: 0, addedNotes: 0, unresolved: 0, unresolvedNames: [] };

  for (const line of guide.split(/\r?\n/)) {
    const match = /^(\d+(?:\.\d+)?)\s*-\s*([^:]+):\s*(.*)$/.exec(line.trim());
    if (!match) continue;
    const [, num, name, rawText] = match;
    const text = rawText.trim().replace(/^[:;\s]+/, '');
    if (!text) continue;

    const id = resolveId(name, pokemonIndex, ids);
    if (!id) {
      stats.unresolved++;
      stats.unresolvedNames.push(`${num} ${name}`);
      continue;
    }
    const entry = ids[String(id)];
    stats.entries++;

    const found = [];
    const extras = [];

    for (const segment of splitTop(text)) {
      const clean = segment.trim().replace(/^[:;\s]+/, '');
      if (!clean) continue;

      // Un paréntesis aislado matiza las zonas ya mencionadas.
      if (/^\(.*\)$/.test(clean)) {
        if (/en todas las (mencionadas|anteriores)/.test(norm(clean))) {
          const targetWhen = /noche/.test(norm(clean)) ? 'Noche' : 'Día';
          for (const item of found) if (!item.when) item.when = targetWhen;
        }
        continue;
      }

      if (!looksLikeZone(clean)) {
        extras.push(clean);
        continue;
      }

      const variants = zoneVariants(clean);
      for (const variant of variants) {
        const { when, detail } = qualifierInfo(variant.qualifier, variant.direction);
        for (const zone of canonicalize(variant, { catalog, prefixes })) {
          found.push({ zone, when, detail });
        }
      }

      // «En todas las mencionadas...» afecta a las zonas ya leídas.
      if (/en todas las mencionadas/.test(norm(clean))) {
        const globalWhen = /noche/.test(norm(clean)) ? 'Noche' : 'Día';
        for (const item of found) if (!item.when) item.when = globalWhen;
      }
    }

    const existing = new Set(entry.wild.map((item) => norm(item.zone)));
    for (const item of found) {
      const key = norm(item.zone);
      if (existing.has(key)) continue;
      entry.wild.push({
        zone: item.zone,
        detail: item.detail,
        when: item.when,
        level: '',
        weight: 0,
        source: 'guia',
      });
      existing.add(key);
      stats.addedZones++;
    }

    if (extras.length) {
      const note = extras.join(' ').replace(/\s+/g, ' ').trim();
      if (note && !entry.notes.includes(note)) {
        entry.notes.push(note);
        stats.addedNotes++;
      }
    }
  }

  return stats;
}
