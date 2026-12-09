export function completeMissingPokemonTypes(document, bundledDocument) {
  if (!Array.isArray(document) || !Array.isArray(bundledDocument)) return document;

  const bundledTypesById = new Map(
    bundledDocument
      .filter((pokemon) => pokemon && Array.isArray(pokemon.types) && pokemon.types.length > 0)
      .map((pokemon) => [String(pokemon.id), pokemon.types]),
  );

  return document.map((pokemon) => {
    if (!pokemon || typeof pokemon !== 'object') return pokemon;
    if (Array.isArray(pokemon.types) && pokemon.types.length > 0) return pokemon;

    const types = bundledTypesById.get(String(pokemon.id));
    return types ? { ...pokemon, types: [...types] } : pokemon;
  });
}

export function completeCanonicalMoveData(name, document, bundledDocument) {
  if (name === 'moveCatalog' && Array.isArray(document?.moves) && Array.isArray(bundledDocument?.moves)) {
    const canonicalDrum = bundledDocument.moves.find((move) => move.internalId === 238);
    if (!canonicalDrum || canonicalDrum.id !== 'AT238' || canonicalDrum.categoryKey !== 'OTROS') {
      return document;
    }

    let changed = false;
    const moves = document.moves.map((move) => {
      if (move.internalId !== 238) return move;
      if (move.id === canonicalDrum.id && move.categoryKey === canonicalDrum.categoryKey) return move;
      changed = true;
      return { ...move, id: canonicalDrum.id, categoryKey: canonicalDrum.categoryKey };
    });
    return changed ? { ...document, moves } : document;
  }

  if (name === 'learnsets' && document?.byPokemon && bundledDocument?.byPokemon) {
    let changed = false;
    const byPokemon = Object.fromEntries(
      Object.entries(document.byPokemon).map(([pokemonId, learnset]) => {
        const canonical = bundledDocument.byPokemon[pokemonId];
        if (!canonical || !Array.isArray(learnset?.dt) || !Array.isArray(canonical.dt)) {
          return [pokemonId, learnset];
        }

        const hasDrum = (entries) => entries.some(([moveId]) => Number(moveId) === 238);
        const remoteHasDrum = hasDrum(learnset.dt);
        const canonicalDrum = canonical.dt.find(([moveId]) => Number(moveId) === 238);
        if (remoteHasDrum === Boolean(canonicalDrum)) return [pokemonId, learnset];

        changed = true;
        const dt = learnset.dt.filter(([moveId]) => Number(moveId) !== 238);
        if (canonicalDrum) dt.push(canonicalDrum);
        return [pokemonId, { ...learnset, dt }];
      }),
    );
    return changed ? { ...document, byPokemon } : document;
  }

  return document;
}
