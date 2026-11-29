import { loadData } from './dataLoader';

let pokemonIndex = null;
let pokemonMap = null;

/**
 * Carga el índice completo de Pokémon
 * @returns {Promise<Array>}
 */
export async function loadPokemonIndex() {
  if (pokemonIndex) return pokemonIndex;
  
  pokemonIndex = await loadData('pokemonIndex');
  
  // Crear Map para búsquedas O(1)
  pokemonMap = new Map(
    pokemonIndex.map(p => [Number(p.id), p])
  );
  
  return pokemonIndex;
}

/**
 * Obtiene un Pokémon por ID
 * @param {number|string} id
 * @returns {Promise<Object|undefined>}
 */
export async function getPokemon(id) {
  if (!pokemonMap) await loadPokemonIndex();
  return pokemonMap.get(Number(id));
}

/**
 * Obtiene todos los Pokémon
 * @returns {Promise<Array>}
 */
export async function getAllPokemon() {
  if (!pokemonIndex) await loadPokemonIndex();
  return pokemonIndex;
}

/** Tras una edición del admin se descarta la copia cacheada del índice. */
export function resetPokemonIndexCache() {
  pokemonIndex = null;
  pokemonMap = null;
}

/**
 * Busca Pokémon por nombre o ID
 * @param {string} query
 * @returns {Promise<Array>}
 */
export async function searchPokemon(query) {
  const all = await getAllPokemon();
  const normalizedQuery = query.toLowerCase().trim();
  
  return all.filter(p => 
    p.name.toLowerCase().includes(normalizedQuery) ||
    String(p.id).includes(normalizedQuery)
  );
}
