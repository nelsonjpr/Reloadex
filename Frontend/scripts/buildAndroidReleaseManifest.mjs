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

if (!versionCode || !versionName) throw new Error('package.json debe definir version y reloadex.androidVersionCode.');
if (versionCode <= Number(baseline.nativeVersionCode || 0)) {
  throw new Error(`La APK debe aumentar el versionCode nativo (${versionCode} <= ${baseline.nativeVersionCode}).`);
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
