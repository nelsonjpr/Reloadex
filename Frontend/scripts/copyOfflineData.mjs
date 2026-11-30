// Copia los JSON canónicos del backend a dist/datasets para que la APK/PWA
// pueda arrancar sin conexión incluso la primera vez. Se ejecuta tras vite build.

import { copyFileSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const frontend = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = resolve(frontend, '..', 'Backend', 'data');
const target = resolve(frontend, 'dist', 'datasets');

mkdirSync(target, { recursive: true });
const files = readdirSync(source).filter((name) => name.endsWith('.json'));
for (const name of files) {
  copyFileSync(join(source, name), join(target, name));
}
console.log(`[offline] ${files.length} datasets copiados a dist/datasets`);
