// Sincroniza sprites normales y variocolor desde una instalación oficial.
// Uso: RELOADEX_GAME_DATA="D:\\...\\data" node scripts/syncReloadedSprites.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = process.env.RELOADEX_GAME_DATA
  || 'D:\\Juegos\\Proyecto Reloaded The Last Beta 1.9.3 Full\\data';
const sets = [
  ['pkmn', path.join(ROOT, 'public/sprites/normal')],
  ['pkmn_shiny', path.join(ROOT, 'public/sprites/shiny')],
];
let copied = 0;
let changed = 0;

for (const [sourceName, outputDir] of sets) {
  const sourceDir = path.join(DATA, sourceName);
  if (!fs.existsSync(sourceDir)) throw new Error(`No existe la fuente: ${sourceDir}`);
  fs.mkdirSync(outputDir, { recursive: true });
  for (const name of fs.readdirSync(sourceDir)) {
    if (!/^\d+\.gif$/i.test(name)) continue;
    const source = path.join(sourceDir, name);
    const output = path.join(outputDir, name);
    const next = fs.readFileSync(source);
    const previous = fs.existsSync(output) ? fs.readFileSync(output) : null;
    if (previous?.equals(next)) continue;
    fs.writeFileSync(output, next);
    if (previous) changed++;
    else copied++;
  }
}

console.log(`[sprites] ${copied} nuevos; ${changed} actualizados desde ${DATA}`);
