// Metadatos de tipos. Se mantienen en un módulo SIN datos de Pokémon para que
// la lista, los filtros y los sprites no arrastren el dataset completo.

// Tipos (español). Coincide con los tipos de Reloaded; claves internas en inglés.
// Orden y nombres solicitados para la interfaz (español sin tildes).
export const typeColors = {
  rock: '#B8A038',
  ground: '#E0C068',
  ghost: '#705898',
  bug: '#A8B820',
  psychic: '#F85888',
  electric: '#F8D030',
  dragon: '#7038F8',
  ice: '#98D8D8',
  grass: '#78C850',
  steel: '#B8B8D0',
  fire: '#F08030',
  water: '#6890F0',
  fairy: '#EE99AC',
  dark: '#705848',
  normal: '#A8A878',
  poison: '#A040A0',
  fighting: '#C03028',
  flying: '#A890F0',
  // Tipo 19 del juego (??? / desconocido), exclusivo de Reloaded.
  unknown: '#68A090',
};

export const typeTranslations = {
  rock: 'roca',
  ground: 'tierra',
  ghost: 'fantasma',
  bug: 'bicho',
  psychic: 'psiquico',
  electric: 'electrico',
  dragon: 'dragon',
  ice: 'hielo',
  grass: 'planta',
  steel: 'acero',
  fire: 'fuego',
  water: 'agua',
  fairy: 'hada',
  dark: 'siniestro',
  normal: 'normal',
  poison: 'veneno',
  fighting: 'lucha',
  flying: 'volador',
  unknown: 'desconocido',
};
