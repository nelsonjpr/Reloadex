// Prepara un manifiesto que enlaza la release nativa con la APK exacta que se
// generará. Se ejecuta dentro de apk:release después de preparar dist.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const baseline = JSON.parse(fs.readFileSync(path.join(root, 'tools', 'update-baseline.json'), 'utf8'));
const versionCode = Number(pkg.reloadex?.androidVersionCode);
const versionName = pkg.version;
const webVersionCode = Number(baseline.versionCode) + 1;

const compareVersions = (left, right) => {
  const a = String(left || '').split('.').map(Number);
  const b = String(right || '').split('.').map(Number);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const difference = (a[i] || 0) - (b[i] || 0);
    if (difference) return difference;
  }
  return 0;
};

if (!versionCode || !versionName) throw new Error('package.json debe definir version y reloadex.androidVersionCode.');
if (compareVersions(versionName, baseline.versionName) <= 0) {
  throw new Error(`La versión ${versionName} debe ser mayor que el último release ${baseline.versionName}.`);
}
if (versionCode < Number(baseline.nativeVersionCode || 0)) {
  throw new Error(`El versionCode nativo no puede bajar del mínimo compatible (${versionCode} < ${baseline.nativeVersionCode}).`);
}

const args = [
  path.join(root, 'scripts', 'buildUpdateBundle.mjs'),
  '--version-code', String(webVersionCode),
  '--version-name', versionName,
  '--native-version-code', String(versionCode),
  '--tag', `v${versionName}`,
  '--apk-asset', `Reloadex-v${versionName}.apk`,
  '--notes', (pkg.reloadex?.releaseNotes?.es || []).join('\n'),
];
execFileSync(process.execPath, args, { cwd: root, stdio: 'inherit' });
