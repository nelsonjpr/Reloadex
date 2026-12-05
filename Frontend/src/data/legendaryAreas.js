import { getDataset } from '../api/store';
import { legendaries } from './legendaries';
import {
  buildLegendaryZoneIndex,
  legendaryObtainKind,
  legendaryStatus,
  matchLegendaryZones,
} from './legendaryAreaIndex';

let cachedAreas = null;
let cachedZoneIndex = [];

function zoneIndex() {
  const areas = getDataset('pokemonAreas');
  if (areas !== cachedAreas) {
    cachedAreas = areas;
    cachedZoneIndex = buildLegendaryZoneIndex(areas);
  }
  return cachedZoneIndex;
}

/**
 * Información de mapa de un legendario a partir de los textos reales de
 * `legendaries.json`. Devuelve `null` para cualquier Pokémon que no sea
 * legendario o singular.
 */
export function getLegendaryArea(spriteId) {
  const entry = legendaries.find((item) => String(item.spriteId) === String(spriteId));
  if (!entry) return null;
  const kind = legendaryObtainKind(entry.location);
  return {
    ...entry,
    ...legendaryStatus(entry.location),
    kind,
    zones: kind === 'encounter' ? matchLegendaryZones(entry.location, zoneIndex()) : [],
  };
}
