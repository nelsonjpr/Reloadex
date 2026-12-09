// Mantiene los metadatos públicos alineados con package.json antes de cada
// ejecución local o build, evitando versiones visibles y cachés desfasadas.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const version = String(packageJson.version || '').trim();
const versionCode = Number(packageJson.reloadex?.androidVersionCode);
const notes = packageJson.reloadex?.releaseNotes;

if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('package.json debe declarar una versión semántica X.Y.Z.');
if (!Number.isSafeInteger(versionCode) || versionCode < 1) throw new Error('package.json debe declarar reloadex.androidVersionCode.');
if (!Array.isArray(notes?.es) || !Array.isArray(notes?.en)) throw new Error('package.json debe incluir notas es/en en reloadex.releaseNotes.');
const [major, minor, patch] = version.split('.').map(Number);
const legacyBuildNumber = major * 1_000_000 + minor * 1_000 + patch;

const updatePath = path.join(root, 'public', 'update.json');
const update = JSON.parse(fs.readFileSync(updatePath, 'utf8'));
const versionChanged = update.version !== version;
update.version = version;
update.build = String(legacyBuildNumber);
if (versionChanged || !update.releaseDate) {
  update.releaseDate = new Date().toISOString().slice(0, 10);
}
update.changelog = { es: notes.es, en: notes.en };
fs.writeFileSync(updatePath, `${JSON.stringify(update, null, 2)}\n`);

const webManifestPath = path.join(root, 'public', 'manifest.webmanifest');
const webManifest = JSON.parse(fs.readFileSync(webManifestPath, 'utf8'));
webManifest.version = version;
fs.writeFileSync(webManifestPath, `${JSON.stringify(webManifest, null, 2)}\n`);

const serviceWorkerPath = path.join(root, 'public', 'sw.js');
const serviceWorker = fs.readFileSync(serviceWorkerPath, 'utf8');
const cacheGeneration = serviceWorker.match(/const VERSION = 'reloadex-v\d+\.\d+\.\d+-(cache\d+)'/)?.[1] || 'cache1';
const updatedServiceWorker = serviceWorker.replace(
  /const VERSION = 'reloadex-v[^']+';/,
  `const VERSION = 'reloadex-v${version}-${cacheGeneration}';`,
);
if (updatedServiceWorker === serviceWorker && !serviceWorker.includes(`reloadex-v${version}-${cacheGeneration}`)) {
  throw new Error('No se encontró la constante de caché VERSION en public/sw.js.');
}
fs.writeFileSync(serviceWorkerPath, updatedServiceWorker);

console.log(`[metadata] Versión ${version} · Android code ${versionCode} sincronizados.`);
