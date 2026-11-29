import { getDataset } from '../api/store';
// GENERADO desde los DLL del juego y PokemonHabilidad.gml.txt. No editar a mano.
// Regenerar con: node scripts/buildAbilities.mjs
import { abilityId } from './abilityNames.es';

const reloadexData = getDataset('reloadex');
const POKEMON = Array.isArray(reloadexData)
  ? reloadexData
  : (reloadexData.pokemon || reloadexData.data || []);

export const abilities = getDataset('abilities');

const ABILITY_BY_ID = new Map(abilities.map((a) => [a.id, a]));

export const getAbility = (value) => {
  const id = abilityId(value);
  return id ? (ABILITY_BY_ID.get(id) || null) : null;
};

export const getPokemonByAbility = (value) => {
  const id = abilityId(value);
  if (!id) return [];
  const names = POKEMON
    .filter((p) => Array.isArray(p.abilities) && p.abilities.some((a) => {
      if (typeof a === 'object' && a != null) {
        return (a.id != null ? Number(a.id) : abilityId(a.key || a.name)) === id;
      }
      return abilityId(a) === id;
    }))
    .map((p) => (/unown/i.test(p.name) ? 'Unown' : p.name))
    .filter(Boolean);
  // Las formas alternativas comparten nombre (Unown, Rotom, ...): se muestra una sola vez.
  return [...new Set(names)];
};

export const searchAbilities = (query) => {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return abilities;
  return abilities.filter((a) => (
    a.name.toLowerCase().includes(q)
    || a.key.toLowerCase().includes(q)
    || a.description.toLowerCase().includes(q)
  ));
};

export const getAbilitiesByLetter = () => {
  const grouped = {};
  for (const ability of abilities) {
    const firstLetter = ability.name[0].toUpperCase();
    if (!grouped[firstLetter]) grouped[firstLetter] = [];
    grouped[firstLetter].push(ability);
  }
  return grouped;
};
