// Copia los JSON canónicos a public/datasets para que Vite los sirva durante
// desarrollo y los incluya en dist para que la APK/PWA arranque sin conexión.

import { copyFileSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const frontend = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = resolve(frontend, '..', 'Backend', 'data');
const target = resolve(frontend, 'public', 'datasets');

mkdirSync(target, { recursive: true });
const files = readdirSync(source).filter((name) => name.endsWith('.json'));
for (const name of files) {
  copyFileSync(join(source, name), join(target, name));
}
console.log(`[offline] ${files.length} datasets copiados a public/datasets`);
