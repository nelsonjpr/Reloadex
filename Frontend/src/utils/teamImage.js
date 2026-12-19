import { Capacitor } from '@capacitor/core';
import { spriteUrl, spriteFallbacks, typeColor, typeName } from './sprites';
import { moveLabel } from './teamMoves';
import { calculateStats } from './pokemonStats';

const W = 1120;
const ROW = 208;
const FONT = 'system-ui, -apple-system, sans-serif';

const loadImage = (src) => new Promise((resolve) => {
  const image = new Image();
  const timer = setTimeout(() => finish(null), 5000);
  function finish(value) {
    clearTimeout(timer);
    image.onload = image.onerror = null;
    resolve(value);
  }
  image.onload = () => finish(image);
  image.onerror = () => finish(null);
  image.src = src;
});

async function loadSprite(pokemon, shiny) {
  const paths = [...new Set([
    spriteUrl(pokemon.id, shiny, pokemon.shinyFile),
    ...spriteFallbacks(pokemon.id, shiny, pokemon.shinyFile),
  ])];
  for (const path of paths) {
    const image = await loadImage(path);
    if (image) return image;
  }
  return null;
}

function box(ctx, x, y, w, h, radius, fill, stroke) {
  ctx.beginPath();
  const r = Math.min(radius, w / 2, h / 2);
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke(); }
}

function text(ctx, value, x, y, size, color, weight = 500, maxWidth = Infinity) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  const str = String(value ?? '');
  let display = str;
  if (ctx.measureText(display).width > maxWidth) {
    while (display.length && ctx.measureText(display + '…').width > maxWidth) display = display.slice(0, -1);
    display += '…';
  }
  ctx.fillText(display, x, y);
}

export async function createTeamImage(team, byId) {
  const members = (team.slots || []).filter(Boolean).map(slot => ({ slot, pokemon: byId.get(slot.id) })).filter(m => m.pokemon);
  if (!members.length) throw new Error('Añade al menos un Pokémon al equipo.');
  const sprites = await Promise.all(members.map(({ pokemon, slot }) => loadSprite(pokemon, slot.shiny)));
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = 178 + ROW * members.length + 48;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo crear la imagen.');
  const gradient = ctx.createLinearGradient(0, 0, W, canvas.height);
  gradient.addColorStop(0, '#231936');
  gradient.addColorStop(0.5, '#111522');
  gradient.addColorStop(1, '#0d1018');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, W, canvas.height);
  box(ctx, 32, 29, 6, 112, 3, '#ac83ff');
  text(ctx, 'RELOADEX  /  EQUIPO', 55, 53, 15, '#c3a8ff', 750);
  text(ctx, team.name || 'Equipo', 55, 105, 39, '#ffffff', 750, 860);
  text(ctx, `${members.length} de 6 Pokémon`, 56, 137, 18, '#b8b5ca', 500);
  box(ctx, 948, 49, 136, 56, 18, '#35254f', '#654a89');
  text(ctx, `${String(members.length).padStart(2, '0')} / 06`, 966, 85, 22, '#e2d3ff', 700);

  members.forEach(({ pokemon: p, slot }, index) => {
    const y = 164 + index * ROW;
    const color = typeColor(p.types?.[0]);
    box(ctx, 30, y, 1060, ROW - 12, 22, '#1b1e2a', '#363648');
    box(ctx, 44, y + 15, 142, 166, 18, '#252536');
    box(ctx, 58, y + 163, 113, 4, 2, color);
    if (sprites[index]) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sprites[index], 52, y + 27, 126, 126);
      ctx.imageSmoothingEnabled = true;
    } else {
      text(ctx, 'Sin sprite', 61, y + 95, 16, '#aaa4ba');
    }
    text(ctx, p.name, 205, y + 40, 26, '#ffffff', 750, 345);
    text(ctx, `Nv. ${slot.level || 50}${slot.shiny ? '  ·  Shiny' : ''}`, 206, y + 67, 16, '#c1bfd2');
    text(ctx, (p.types || []).map(typeName).join(' / '), 206, y + 93, 16, color, 650, 345);
    text(ctx, `Habilidad: ${slot.ability || 'Sin elegir'}`, 206, y + 121, 15, '#d0ccdf', 500, 345);
    text(ctx, `Objeto: ${slot.item || 'Ninguno'}`, 206, y + 147, 15, '#d0ccdf', 500, 345);
    const stats = calculateStats(p, slot.level, slot.training);
    text(ctx, `PS ${stats.hp}  ·  At. ${stats.attack}  ·  Vel. ${stats.speed}`, 206, y + 173, 14, '#aaa7be', 500, 345);
    box(ctx, 568, y + 19, 1, 154, 0, '#383648');
    text(ctx, 'MOVIMIENTOS', 589, y + 40, 14, '#bca5ff', 750);
    for (let i = 0; i < 4; i++) {
      const x = 588 + (i % 2) * 242;
      const top = y + 54 + Math.floor(i / 2) * 54;
      box(ctx, x, top, 230, 44, 11, '#28283a', '#3c3a51');
      text(ctx, slot.moves?.[i] ? moveLabel(slot.moves[i]) : 'Sin elegir', x + 12, top + 28, 17, slot.moves?.[i] ? '#f4f1ff' : '#9994ac', 600, 205);
    }
  });
  text(ctx, 'Pokédex · Pokémon Reloaded', 36, canvas.height - 18, 15, '#a6a1ba');
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('No se pudo generar el PNG.')), 'image/png'));
}

export const teamImageFileName = name => `reloadex-${String(name || 'equipo').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 60) || 'equipo'}.png`;

export function downloadTeamImage(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = teamImageFileName(name);
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export async function shareTeamImage(blob, name) {
  if (!navigator.canShare || !navigator.share) return false;
  const file = new File([blob], teamImageFileName(name), { type: 'image/png' });
  if (!navigator.canShare({ files: [file] })) return false;
  try { await navigator.share({ files: [file], title: name }); }
  catch (error) { if (error.name !== 'AbortError') throw error; }
  return true;
}

export const isAndroidApp = () => Capacitor.isNativePlatform();
