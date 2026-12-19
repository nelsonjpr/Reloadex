// Learnsets reales extraídos del gamedata de Pokémon Reloaded.
// Generado por scripts/buildLearnsets.mjs. Se importa bajo demanda en la ficha.
import { getDataset } from '../api/store';
import tamborCompatibility from './tamborCompatibility.json';
import { getFormGroupBase } from '../utils/formGroups';

const raw = getDataset('learnsets');

export const learnsets = raw.byPokemon;
export const moveName = (id) => raw.moves[Number(id) - 1] || `Ataque ${id}`;
export const moveDescription = (id) => raw.moveDesc[Number(id) - 1] || '';
export const moveItemName = (id) => raw.items[Number(id)] || `Objeto ${id}`;
export const tutorName = (index) => raw.tutors[Number(index) - 1]?.name || '';
export const learnsetMethods = [
  { key: 'level', label: 'Por nivel', short: 'Nivel' },
  { key: 'tm', label: 'MT / MO', short: 'MT/MO' },
  { key: 'tutor', label: 'Tutores', short: 'Tutor' },
  { key: 'dt', label: 'Discos técnicos', short: 'DT' },
  { key: 'egg', label: 'Movimientos huevo', short: 'Huevo' },
  { key: 'compat', label: 'Compatibilidad interna sin disco listado', short: 'Compat. GML' },
];

// Las formas y megas comparten learnset con su base; el juego usa el ID base en
// sus tablas interiores (ex(9888, PK, ...)). Además de `baseForm`, se consulta
// el grupo de formas de la Pokédex para cubrir formas especiales (por ejemplo,
// Groudon Primigenio 882 → Groudon 383) que no traen un learnset completo.
//
// En los scripts de la 1.9.3 (Ataque_Nivel, Ataque_MT, Ataque_Tutor,
// Ataque_DT y AprendeAtaqueHuevo) no existe ningún bloque para estos IDs y
// tampoco tienen forma base en formGroups.json, así que se dejan sin learnset
// en vez de inventar movimientos:
//   1000 Missigno · 2382 Chi-Yu · 2416, 2417, 2418 Ogerpon ·
//   2419 y 2421 Terapagos.
export function pokemonLearnsetIds(pokemon) {
  const id = Number(pokemon?.id);
  const base = Number(pokemon?.baseForm);
  const normalized = id > 200000 ? id - 200000 : id > 100000 ? id - 100000 : id;
  const candidates = [id, base, normalized].filter((value) => Number.isFinite(value));
  // La forma base del grupo también aporta su learnset; el propio se conserva.
  for (const candidate of [...candidates]) {
    const groupBase = getFormGroupBase(candidate);
    if (Number.isFinite(groupBase)) candidates.push(groupBase);
  }
  const ids = [];
  for (const candidate of candidates) {
    if (learnsets[candidate] && !ids.includes(candidate)) ids.push(candidate);
  }
  return ids;
}

export function getLearnset(pokemon) {
  const ids = pokemonLearnsetIds(pokemon);
  if (!ids.length) return null;
  const result = { level: [], tm: [], tutor: [], dt: [], egg: [], compat: [], ids };
  for (const id of ids) {
    const source = learnsets[id];
    for (const key of ['level', 'tm', 'tutor', 'dt', 'egg']) {
      result[key].push(...(source[key] || []));
    }
  }
  const seen = { level: new Set(), tm: new Set(), tutor: new Set(), dt: new Set(), egg: new Set() };
  for (const key of ['level', 'tm', 'tutor', 'dt', 'egg']) {
    result[key] = result[key].filter((entry) => {
      const signature = JSON.stringify(entry);
      if (seen[key].has(signature)) return false;
      seen[key].add(signature);
      return true;
    });
  }
  // El GML permite Tambor en su tabla interna. La lista de discos del juego
  // no contiene un DT de Tambor, por lo que se muestra como compatibilidad.
  const baseId = ids[ids.length - 1];
  if (!tamborCompatibility.excluded.includes(baseId) && !['level', 'tm', 'tutor', 'dt', 'egg'].some(key => result[key].some(entry => entry[0] === tamborCompatibility.moveId))) {
    result.compat.push([tamborCompatibility.moveId]);
  }
  result.level.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  result.tm.sort((a, b) => a[1] - b[1]);
  result.tutor.sort((a, b) => (a[1] ?? 999) - (b[1] ?? 999));
  result.dt.sort((a, b) => a[0] - b[0]);
  result.egg.sort((a, b) => a[0] - b[0]);
  return result;
}
