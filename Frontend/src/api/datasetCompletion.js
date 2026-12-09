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
