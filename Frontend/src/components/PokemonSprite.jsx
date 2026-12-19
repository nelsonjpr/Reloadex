import React, { useState } from 'react';
import { ImageOff } from 'lucide-react';
import { spriteUrl, spriteFallbacks } from '../utils/sprites';

// Reinicia los intentos cuando cambia la forma o la opción shiny.
function SpriteImage({ sources, name, className, title }) {
  const [attempt, setAttempt] = useState(0);
  if (attempt >= sources.length) {
    return <span role="img" aria-label={name} title={title || name} className={`inline-flex items-center justify-center text-white/35 ${className}`}><ImageOff size="45%" /></span>;
  }
  return <img src={sources[attempt]} alt={name} title={title} loading="lazy" decoding="async"
    className={className} onError={() => setAttempt(n => n + 1)} />;
}

export default function PokemonSprite({ pokemon, shiny = false, className = '', alt, title }) {
  const sources = [...new Set([
    spriteUrl(pokemon?.id, shiny, pokemon?.shinyFile),
    ...spriteFallbacks(pokemon?.id, shiny, pokemon?.shinyFile),
  ].filter(Boolean))];
  return <SpriteImage key={sources.join('|')} sources={sources} name={alt ?? pokemon?.name ?? ''} className={className} title={title} />;
}
