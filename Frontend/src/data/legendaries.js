import { getDataset } from '../api/store';
// =============================================================
// Reloadex — Legendarios y Pokémon singulares de Pokémon Reloaded
// =============================================================
// Orden y textos: «Localización de Pokémon Legendarios y Singulares»
// (wiki de Pokémon Reloaded). `dex` es el número mostrado en la guía;
// `spriteId` es el ID real del sprite dentro de /sprites/normal, que en
// Reloaded NO coincide con la Pokédex oficial en muchas especies.

const entry = (dex, name, spriteId, types, location, level = null) => ({
  dex,
  name,
  spriteId,
  types,
  location,
  level,
});

export const legendaries = getDataset('legendaries');

export const getLegendariesByGeneration = (gen) => {
  const ranges = {
    1: [144, 151],
    2: [243, 251],
    3: [377, 386],
    4: [480, 493],
    5: [638, 649],
    6: [716, 721],
    7: [772, 808],
    8: [888, 905],
    9: [1007, 1008],
  };
  const range = ranges[gen];
  if (!range) return [];
  return legendaries.filter((l) => {
    const dex = Number(String(l.dex).replace('-2', ''));
    return dex >= range[0] && dex <= range[1];
  });
};

export const getLegendariesByType = (type) =>
  legendaries.filter((l) => l.types.includes(type));
