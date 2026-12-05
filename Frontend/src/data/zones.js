// =============================================================
// Reloadex — índice inverso de zonas (zona -> Pokémon)
// =============================================================
// La ficha de cada Pokémon ya guarda sus capturas. Para la vista Zonas y para
// "También aparecen aquí" hace falta el recorrido contrario. Se construye una
// sola vez a partir del dataset de áreas y se reutiliza mientras no cambie.
import { getDataset } from '../api/store';
import pokemonIndex from './pokemonIndex.json';
import { dedupeWildLocations } from './wildLocations';
import { encounterRarity } from './encounterRarity';

const INDEX = new Map(pokemonIndex.map((pokemon) => [Number(pokemon.id), pokemon]));

const rarityRank = (encounter) => encounterRarity(encounter?.weight, encounter?.detail)?.rank || 0;
// El resumen de una zona debe enseñar el encuentro más raro, no el primero que
// aparezca en el GML.
export const pickBestEncounter = (encounters) => encounters.reduce((best, encounter) => {
  const rank = rarityRank(encounter);
  const bestRank = rarityRank(best);
  if (rank !== bestRank) return rank > bestRank ? encounter : best;
  return Number(encounter.weight || 0) > Number(best.weight || 0) ? encounter : best;
}, encounters[0]);

const speciesFor = (id) => {
  const numericId = Number(id);
  const pokemon = INDEX.get(numericId);
  return {
    id: numericId,
    name: pokemon?.name || `Pokémon ${numericId}`,
    displayName: pokemon?.displayName || pokemon?.name || `Pokémon ${numericId}`,
    types: Array.isArray(pokemon?.types) ? pokemon.types : [],
  };
};

const tradeKey = (trade) => [
  trade.npc, trade.place, trade.wants, trade.gives, trade.when, trade.detail,
].join('|');

let cache = null;

function buildIndex() {
  const raw = getDataset('pokemonAreas');
  if (cache && cache.raw === raw) return cache;

  const zones = new Map();

  const zoneFor = (name) => {
    const key = String(name || '').trim() || 'Sin zona';
    if (!zones.has(key)) zones.set(key, { name: key, pokemon: new Map(), trades: [], tradeKeys: new Set() });
    return zones.get(key);
  };

  for (const [key, entry] of Object.entries(raw?.ids || {})) {
    if (!entry) continue;
    const id = Number(key);
    if (!Number.isFinite(id)) continue;
    const species = speciesFor(id);

    for (const encounter of dedupeWildLocations(Array.isArray(entry.wild) ? entry.wild : [])) {
      const zoneName = String(encounter.zone || '').trim();
      if (!zoneName) continue;
      const zone = zoneFor(zoneName);
      if (!zone.pokemon.has(id)) {
        zone.pokemon.set(id, { ...species, encounters: [] });
      }
      zone.pokemon.get(id).encounters.push(encounter);
    }

    for (const trade of Array.isArray(entry.trades) ? entry.trades : []) {
      const zoneName = String(trade.place || '').trim();
      if (!zoneName) continue;
      const zone = zoneFor(zoneName);
      const signature = tradeKey(trade);
      if (zone.tradeKeys.has(signature)) continue;
      zone.tradeKeys.add(signature);
      zone.trades.push({ ...trade, pokemonId: id, pokemonName: species.name });
    }
  }

  const list = [...zones.values()]
    .map((zone) => {
      const pokemon = [...zone.pokemon.values()]
        .map((entry) => ({ ...entry, bestEncounter: pickBestEncounter(entry.encounters) }))
        .sort((a, b) => a.displayName.localeCompare(b.displayName, 'es'));
      return {
        name: zone.name,
        isRoute: /^ruta\b/i.test(zone.name),
        pokemon,
        trades: zone.trades,
        count: pokemon.length,
        encounterCount: pokemon.reduce((sum, p) => sum + p.encounters.length, 0),
      };
    })
    .sort((a, b) => (
      Number(b.isRoute) - Number(a.isRoute)
      || a.name.localeCompare(b.name, 'es')
    ));

  cache = { raw, zones, list };
  return cache;
}

/** Todas las zonas, con sus Pokémon y sus intercambios. */
export function getAllZones() {
  return buildIndex().list;
}

/** Busca una zona concreta por nombre exacto. */
export function getZone(name) {
  return buildIndex().zones.get(String(name || '').trim()) || null;
}

/**
 * Pokémon de una o varias zonas, sin repetir y excluyendo el Pokémon abierto.
 * Se usa en "También aparecen aquí" dentro de la pestaña Área.
 */
export function getZoneMates(zoneNames, excludeId) {
  const { zones } = buildIndex();
  const result = [];
  const seen = new Set();
  const excluded = Number(excludeId);
  for (const name of zoneNames || []) {
    const zone = zones.get(String(name || '').trim());
    if (!zone) continue;
    for (const pokemon of zone.pokemon.values()) {
      if (Number(pokemon.id) === excluded || seen.has(pokemon.id)) continue;
      seen.add(pokemon.id);
      result.push({ ...pokemon, zone: zone.name });
    }
  }
  return result.sort((a, b) => a.displayName.localeCompare(b.displayName, 'es'));
}
