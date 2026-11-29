// Catálogo completo de objetos de Pokémon Reloaded (821), no solo los que
// el juego permite equipar. Se reutiliza el mismo dataset de localizaciones.
import { getDataset } from '../api/store';

const raw = getDataset('objectLocations');

export const allItems = (raw.items || []).map((item) => ({
  id: item.id,
  name: item.name,
  category: item.category || 'Objeto',
}));
