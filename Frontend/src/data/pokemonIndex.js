// Índice ligero generado por scripts/buildReloadexData.mjs.
// Solo lo que necesitan la lista, el equipo y el árbol evolutivo:
// id, nombre, formas, tipos, generación, región, stats, sprite y evolución.
// La ficha cargará el dataset completo (reloadex.json) cuando se abra.
import { getDataset } from '../api/store';

export const pokemonData = [];

function rebuildIndex() {
  const rawIndex = getDataset('pokemonIndex');
  pokemonData.splice(
    0,
    pokemonData.length,
    ...rawIndex.map((p) => ({ ...p, id: Number(p.id) })),
  );
}

rebuildIndex();

/** Mantiene la lista de la Pokédex al día tras una edición del admin. */
export function syncPokemonIndex() {
  rebuildIndex();
}

export const getPokemonById = (id) =>
  pokemonData.find((p) => p.id === Number(id)) || null;
