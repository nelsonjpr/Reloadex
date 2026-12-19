import { allItems } from './allItems';

// IDs del catálogo de Reloaded. Se excluyen MT, MO, medicinas y objetos clave
// de uso directo. Las piedras y cristales incluyen las formas de la 1.9.3.
const range = (first, last) => Array.from({ length: last - first + 1 }, (_, i) => first + i);
const groups = {
  'Tabla': [...range(91, 108), 410, 740],
  'Baya': [...range(109, 151), ...range(741, 765)],
  'Piedra Mega': [...range(414, 440), ...range(444, 449), ...range(452, 464), 672, 673, ...range(775, 821)],
  'Cristal Z': range(487, 521),
  'Objeto equipado': [
    ...range(303, 305), ...range(310, 326), ...range(330, 344), 346,
    ...range(348, 406), ...range(413, 440), 442, 443, ...range(444, 449), 450, 451, ...range(452, 464),
    ...range(487, 521), ...range(532, 534), ...range(539, 545),  ...range(564, 566),
    ...range(569, 577), 583, 594, ...range(645, 646), ...range(649, 657),
    ...range(661, 664), 671, 672, 673, 680, 688, ...range(693, 697),
    ...range(727, 733), 739, ...range(766, 774),
  ],
};

const groupById = new Map(Object.entries(groups).flatMap(([group, ids]) => ids.map(id => [id, group])));
export const heldItems = allItems.filter(item => groupById.has(Number(item.id)))
  .map(item => ({ ...item, heldGroup: groupById.get(Number(item.id)) }));
