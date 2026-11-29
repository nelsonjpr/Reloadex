// Regenera los splash.png nativos de Android SIN logo: fondo cyberpunk rojo/negro.
// El logo debe aparecer solo en el splash web (index.html), en el centro de la
// animación roja. No toca iconos ni ningún otro recurso.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const resDir = path.join(root, 'android', 'app', 'src', 'main', 'res');
const dirs = (await fs.readdir(resDir)).filter((dir) => dir.startsWith('drawable'));
let generated = 0;

for (const dir of dirs) {
  const target = path.join(resDir, dir, 'splash.png');
  try {
    await fs.access(target);
  } catch {
    continue;
  }

  const { width, height } = await sharp(target).metadata();
  if (!width || !height) continue;

  const svg = Buffer.from(
    `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">` +
      '<defs>' +
      '<radialGradient id="glow" cx="50%" cy="50%" r="70%">' +
      '<stop offset="0%" stop-color="#DC143C" stop-opacity="0.18"/>' +
      '<stop offset="100%" stop-color="#DC143C" stop-opacity="0"/>' +
      '</radialGradient>' +
      '<pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">' +
      '<path d="M 40 0 L 0 0 0 40" fill="none" stroke="#DC143C" stroke-opacity="0.12" stroke-width="1"/>' +
      '</pattern>' +
      '</defs>' +
      '<rect width="100%" height="100%" fill="#0A0A0A"/>' +
      '<rect width="100%" height="100%" fill="url(#grid)"/>' +
      '<rect width="100%" height="100%" fill="url(#glow)"/>' +
      '</svg>',
  );

  await sharp(svg).png().toFile(target);
  generated += 1;
}

console.log(`[Reloadex] splash nativos regenerados: ${generated} (fondo cyberpunk rojo/negro, sin logo)`);
