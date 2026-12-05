// =============================================================
// Reloadex — objetos que provocan evoluciones
// =============================================================
// Las evoluciones reales del juego traen su método como texto ("Piedra Día",
// "Nv: 42 + Cuchara Torcida", "Charizardita X"...). Se cruzan con los objetos
// del GML para que la ficha del objeto diga qué Pokémon evoluciona con él.
import pokemonIndex from './pokemonIndex.json';
import { objectLocations } from './objectLocations';

export const normalizeEvolutionText = (value) => String(value || '')
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/\s+/g, ' ')
  .trim();

const byId = new Map(pokemonIndex.map((pokemon) => [Number(pokemon.id), pokemon]));
const itemByName = new Map();
const aliases = new Map();

for (const item of objectLocations) {
  const name = normalizeEvolutionText(item.name);
  if (!name) continue;
  itemByName.set(name, item);
  // "Piedra Trueno" también se registra en el juego como "Trueno".
  const stone = /^piedra (.+)$/.exec(name);
  if (stone && stone[1].length >= 3 && !aliases.has(stone[1])) {
    aliases.set(stone[1], item);
  }
}

// Nombres largos primero: "Absolita Z" debe ganar a "Absolita".
const ITEM_NAMES = [...itemByName.keys()].sort((a, b) => b.length - a.length);
const hasToken = (text, token) => (
  text === token
  || text.startsWith(`${token} `)
  || text.endsWith(` ${token}`)
  || text.includes(` ${token} `)
);

const matchItem = (method) => {
  if (!method) return null;
  if (itemByName.has(method)) return itemByName.get(method);
  if (aliases.has(method)) return aliases.get(method);
  for (const name of ITEM_NAMES) {
    if (name.length < 4) continue;
    if (hasToken(method, name)) return itemByName.get(name);
  }
  return null;
};

const evolutionsByItemId = new Map();
const seen = new Set();
const displaySeen = new Set();

for (const pokemon of pokemonIndex) {
  const fromId = Number(pokemon.id);
  for (const evolution of pokemon.evolutions || []) {
    const method = normalizeEvolutionText(evolution.method);
    const item = matchItem(method);
    if (!item) continue;
    const toId = Number(evolution.id);
    const to = byId.get(toId);
    const toName = evolution.name || to?.name || `Pokémon ${toId}`;
    // Las formas regionales/megas comparten nombre y método: en la ficha del
    // objeto basta con una línea "Growlithe → Arcanine".
    const displayKey = `${item.id}|${pokemon.name}|${toName}|${method}`;
    if (displaySeen.has(displayKey)) continue;
    displaySeen.add(displayKey);
    const signature = `${item.id}|${fromId}|${toId}|${method}`;
    if (seen.has(signature)) continue;
    seen.add(signature);
    if (!evolutionsByItemId.has(item.id)) evolutionsByItemId.set(item.id, []);
    evolutionsByItemId.get(item.id).push({
      fromId,
      fromName: pokemon.name,
      toId,
      toName,
      method: evolution.method || '',
      methodText: method,
      toTypes: to?.types || [],
    });
  }
}

/** Evoluciones que usan un objeto concreto (vacío si no participa en ninguna). */
export function getItemEvolutions(itemId) {
  return evolutionsByItemId.get(Number(itemId)) || [];
}
