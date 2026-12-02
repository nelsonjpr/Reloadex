// Valida la APK firmada, publica un artefacto con nombre estable y ata el
// manifiesto a tamaño/hash/versionCode del mismo archivo que se subirá a GitHub.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const variables = fs.readFileSync(path.join(root, 'android', 'variables.gradle'), 'utf8');
const manifestPath = path.join(root, 'release', 'update-manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const builtApk = path.join(root, 'android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
const releaseDir = path.join(root, 'release');
const expectedPackage = 'com.reloadex.pokedex';
const expectedSigner = '9b8d8883b9a302b52d54485c0ec20014097b8e1bbf9eca9228ec792e134abfda';

function fail(message) {
  throw new Error(`[apk:verify] ${message}`);
}

function findSdk() {
  const sdk = process.env.ANDROID_SDK_ROOT || process.env.ANDROID_HOME
    || path.join(os.homedir(), 'AppData', 'Local', 'Android', 'Sdk');
  if (!fs.existsSync(sdk)) fail('No se encontró Android SDK (ANDROID_SDK_ROOT).');
  const buildToolsRoot = path.join(sdk, 'build-tools');
  const versions = fs.readdirSync(buildToolsRoot).filter((name) => fs.statSync(path.join(buildToolsRoot, name)).isDirectory());
  versions.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const buildTools = versions.at(-1);
  if (!buildTools) fail('Android SDK no tiene build-tools instalados.');
  return { sdk, buildToolsRoot: path.join(buildToolsRoot, buildTools) };
}

function run(executable, args) {
  try {
    return execFileSync(executable, args, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 50 * 1024 * 1024,
    });
  } catch (error) {
    const details = [error.stdout, error.stderr, error.message].filter(Boolean).join('\n');
    fail(`Falló ${path.basename(executable)}: ${details}`);
  }
}

const expectedVersionCode = Number(packageJson.reloadex?.androidVersionCode);
const expectedVersionName = packageJson.version;
const expectedMinSdk = Number(variables.match(/minSdkVersion\s*=\s*(\d+)/)?.[1]);
const expectedTargetSdk = Number(variables.match(/targetSdkVersion\s*=\s*(\d+)/)?.[1]);
const expectedApkAsset = `Reloadex-v${packageJson.version}.apk`;

if (!fs.existsSync(builtApk)) fail(`No existe la APK compilada: ${builtApk}`);
if (!expectedVersionCode || !expectedVersionName) fail('package.json no define version/versionCode de Android.');
if (manifest.versionName !== expectedVersionName) fail('El manifiesto web no coincide con versionName de la APK.');
if (Number(manifest.nativeVersionCode) !== expectedVersionCode) fail('El manifiesto no coincide con versionCode nativo.');
if (manifest.apkAsset !== expectedApkAsset) fail(`El manifiesto debe apuntar a ${expectedApkAsset}.`);

const { sdk, buildToolsRoot } = findSdk();
const suffix = process.platform === 'win32' ? '.exe' : '';
const aapt = path.join(buildToolsRoot, `aapt${suffix}`);
const java = process.env.JAVA_HOME
  ? path.join(process.env.JAVA_HOME, 'bin', process.platform === 'win32' ? 'java.exe' : 'java')
  : 'java';
const apksignerJar = path.join(buildToolsRoot, 'lib', 'apksigner.jar');
if (!fs.existsSync(aapt) || !fs.existsSync(apksignerJar)) fail('Faltan aapt o apksigner en Android build-tools.');

const badging = run(aapt, ['dump', 'badging', builtApk]);
const packageInfo = badging.match(/^package: name='([^']+)' versionCode='(\d+)' versionName='([^']+)'/m);
const minSdk = Number(badging.match(/^sdkVersion:'(\d+)'/m)?.[1]);
const targetSdk = Number(badging.match(/^targetSdkVersion:'(\d+)'/m)?.[1]);
if (!packageInfo) fail('Android no pudo leer el manifiesto interno de la APK.');
if (packageInfo[1] !== expectedPackage) fail(`applicationId inesperado: ${packageInfo[1]}`);
if (Number(packageInfo[2]) !== expectedVersionCode || packageInfo[3] !== expectedVersionName) {
  fail(`Versión interna de APK inesperada: ${packageInfo[3]} (${packageInfo[2]}).`);
}
if (minSdk !== expectedMinSdk || targetSdk !== expectedTargetSdk) {
  fail(`SDK interno (${minSdk}/${targetSdk}) no coincide con Gradle (${expectedMinSdk}/${expectedTargetSdk}).`);
}

const signerOutput = run(java, ['-jar', apksignerJar, 'verify', '--verbose', '--print-certs', builtApk]);
if (!/Verifies\s*\n/.test(signerOutput)) fail('apksigner no considera válida la APK.');
if (!signerOutput.toLowerCase().includes(expectedSigner)) fail('La APK no está firmada con el certificado de Reloadex.');
if (!/Verified using v2 scheme \(APK Signature Scheme v2\): true/.test(signerOutput)) {
  fail('Falta la firma v2 requerida desde Android 7 (minSdk 24).');
}

const apkEntries = run(aapt, ['list', builtApk]);
const source = fs.readFileSync(path.join(root, 'src', 'api', 'store.js'), 'utf8');
const datasetBlock = source.match(/export const DATASET_NAMES = Object\.freeze\(\[([\s\S]*?)\]\);/)?.[1];
if (!datasetBlock) fail('No se pudo leer la lista de datasets requeridos.');
const datasetNames = [...datasetBlock.matchAll(/'([^']+)'/g)].map((match) => match[1]);
const missingDatasets = datasetNames.filter((name) => !apkEntries.includes(`assets/public/datasets/${name}.json`));
if (missingDatasets.length) fail(`Faltan datasets empaquetados: ${missingDatasets.join(', ')}.`);

fs.mkdirSync(releaseDir, { recursive: true });
const finalApk = path.join(releaseDir, expectedApkAsset);
fs.copyFileSync(builtApk, finalApk);
const apkBuffer = fs.readFileSync(finalApk);
manifest.apkAsset = expectedApkAsset;
manifest.apkSize = apkBuffer.length;
manifest.apkSha256 = crypto.createHash('sha256').update(apkBuffer).digest('hex');

const outputs = [
  manifestPath,
  path.join(releaseDir, `update-manifest-v${expectedVersionName}.json`),
  path.join(root, 'update-manifest.json'),
];
for (const output of outputs) fs.writeFileSync(output, JSON.stringify(manifest));

console.log(`[apk:verify] APK válida: ${expectedApkAsset}`);
console.log(`[apk:verify] ${packageInfo[1]} · v${packageInfo[3]} · code ${packageInfo[2]} · Android ${minSdk}+`);
console.log(`[apk:verify] Firma Reloadex y ${datasetNames.length} datasets incluidos`);
console.log(`[apk:verify] ${apkBuffer.length} bytes · SHA-256 ${manifest.apkSha256}`);
console.log(`[apk:verify] Manifiesto actualizado: ${outputs.map((file) => path.relative(root, file)).join(', ')}`);
