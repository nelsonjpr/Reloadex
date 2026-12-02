import React from 'react';
import { motion } from 'framer-motion';
import { pokemonData } from '../data/pokemon';
import { spriteUrl } from '../utils/sprites';

// Valores deben coincidir con los campos `generation` del dataset.
export const generations = [
  { id: 'Gen I', name: 'Generación I', region: 'Kanto', accent: '#fb7185', starters: [1, 4, 7] },
  { id: 'Gen II', name: 'Generación II', region: 'Johto', accent: '#fbbf24', starters: [152, 155, 158] },
  { id: 'Gen III', name: 'Generación III', region: 'Hoenn', accent: '#4ade80', starters: [252, 255, 258] },
  { id: 'Gen IV', name: 'Generación IV', region: 'Sinnoh', accent: '#38bdf8', starters: [387, 390, 393] },
  { id: 'Gen V', name: 'Generación V', region: 'Teselia', accent: '#818cf8', starters: [518, 521, 524] },
  { id: 'Gen VI', name: 'Generación VI', region: 'Kalos', accent: '#e879f9', starters: [745, 748, 751] },
  { id: 'Gen VII', name: 'Generación VII', region: 'Alola', accent: '#fb923c', starters: [901, 904, 907] },
  { id: 'Gen VIII', name: 'Generación VIII', region: 'Galar', accent: '#22d3ee', starters: [2067, 2070, 2073] },
  { id: 'Gen IX', name: 'Generación IX', region: 'Paldea', accent: '#fb7185', starters: [2284, 2287, 2290] },
  { id: 'Gen Star', name: 'Generación Star', region: 'Región Star', accent: '#c084fc', starters: [2037, 2040, 2043] },
];

// Usa las ternas iniciales oficiales de Reloaded; los IDs están fijados para no
// variar cuando se agreguen formas, megas u otros Pokémon al catálogo.
const pokemonById = new Map(pokemonData.map((pokemon) => [Number(pokemon.id), pokemon]));
const starterSprites = new Map(generations.map((gen) => [
  gen.id,
  gen.starters.map((id) => pokemonById.get(id)).filter(Boolean),
]));

const GenerationFilter = ({ selectedGeneration, onSelectGeneration }) => (
  <div className="grid min-w-0 grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5">
    <motion.button
      whileTap={{ scale: 0.97 }}
      onClick={() => onSelectGeneration(null)}
      aria-pressed={!selectedGeneration}
      className={`col-span-2 flex min-h-12 items-center justify-between rounded-2xl border px-4 py-2.5 text-left transition sm:col-span-3 lg:col-span-5 ${!selectedGeneration ? 'border-white/40 bg-white/[0.12] text-white shadow-lg' : 'border-white/10 bg-white/[0.04] text-white/75 hover:bg-white/[0.08]'}`}
    >
      <span className="text-sm font-semibold">Todas las generaciones</span>
      <span className="text-[11px] text-white/60">Sin filtro</span>
    </motion.button>
    {generations.map((gen) => {
      const isSelected = selectedGeneration === gen.id;
      const starters = starterSprites.get(gen.id) || [];
      return (
        <motion.button
          key={gen.id}
          whileTap={{ scale: 0.97 }}
          onClick={() => onSelectGeneration(gen.id)}
          aria-pressed={isSelected}
          aria-label={`Filtrar por ${gen.name}, ${gen.region}`}
          className="relative flex min-h-[124px] min-w-0 flex-col justify-between overflow-hidden rounded-2xl border p-2.5 text-left transition duration-200 hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
          style={{
            borderColor: isSelected ? `${gen.accent}cc` : 'rgba(255,255,255,0.12)',
            background: isSelected
              ? `linear-gradient(145deg, ${gen.accent}35, rgba(30,20,42,0.96) 78%)`
              : 'linear-gradient(145deg, rgba(255,255,255,0.08), rgba(26,18,37,0.96) 72%)',
            boxShadow: isSelected
              ? `0 10px 24px -15px ${gen.accent}cc, inset 0 1px 0 rgba(255,255,255,0.12)`
              : 'inset 0 1px 0 rgba(255,255,255,0.06)',
            outlineColor: gen.accent,
          }}
        >
          <div className="flex min-w-0 items-start justify-between gap-1">
            <span className="min-w-0 text-[11px] font-bold leading-tight text-white">{gen.name}</span>
            <span className="shrink-0 text-[9px] font-medium text-white/60">{gen.region}</span>
          </div>
          <div className="flex h-[72px] items-end justify-center gap-0.5" aria-hidden="true">
            {starters.map((pokemon) => (
              <img
                key={pokemon.id}
                src={spriteUrl(pokemon.id)}
                alt=""
                loading="lazy"
                draggable="false"
                className="h-[66px] w-[32%] min-w-0 object-contain [image-rendering:pixelated] drop-shadow-[0_3px_4px_rgba(0,0,0,0.42)]"
              />
            ))}
          </div>
        </motion.button>
      );
    })}
  </div>
);

export default React.memo(GenerationFilter);
