// Crea un borrador de GitHub Release y adjunta la APK completa, el delta web y
// el manifiesto. Verifica local y remotamente los tres assets antes de dejarlo
// listo para publicar. Usa las credenciales existentes de Git Credential Manager.
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const owner = 'nelsonjpr';
const repository = 'Reloadex';
const api = `https://api.github.com/repos/${owner}/${repository}`;
const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const manifestPath = path.join(root, 'release', 'update-manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const version = packageJson.version;
const tag = `v${version}`;

if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('La versión no tiene formato X.Y.Z.');
if (manifest.versionName !== version || manifest.tag !== tag) throw new Error('El manifiesto no corresponde a la versión actual.');
if (Number(manifest.nativeVersionCode) !== Number(packageJson.reloadex?.androidVersionCode)) {
  throw new Error('El versionCode del manifiesto no coincide con package.json.');
}

const files = [
  { name: manifest.apkAsset, path: path.join(root, 'release', manifest.apkAsset), contentType: 'application/vnd.android.package-archive' },
  { name: manifest.deltaAsset, path: path.join(root, 'release', manifest.deltaAsset), contentType: 'application/zip' },
  { name: 'update-manifest.json', path: manifestPath, contentType: 'application/json' },
];
if (files.some((file) => !file.name || !fs.existsSync(file.path))) throw new Error('Falta la APK, el delta web o el manifiesto del release.');

const localAssets = files.map((file) => {
  const data = fs.readFileSync(file.path);
  return {
    ...file,
    data,
    size: data.length,
    sha256: crypto.createHash('sha256').update(data).digest('hex'),
  };
});
const apk = localAssets.find((asset) => asset.name === manifest.apkAsset);
const delta = localAssets.find((asset) => asset.name === manifest.deltaAsset);
if (apk.size !== Number(manifest.apkSize) || apk.sha256 !== manifest.apkSha256) {
  throw new Error('El tamaño o SHA-256 de la APK no coincide con el manifiesto.');
}
if (delta.size !== Number(manifest.bundleSize)) throw new Error('El tamaño del delta no coincide con el manifiesto.');

const credential = spawnSync('git', ['credential', 'fill'], {
  input: `protocol=https\nhost=github.com\npath=${owner}/${repository}\n\n`,
  encoding: 'utf8',
  windowsHide: true,
});
if (credential.status !== 0) throw new Error('Git Credential Manager no pudo entregar las credenciales de GitHub.');
const credentials = Object.fromEntries(String(credential.stdout || '').split(/\r?\n/).map((line) => {
  const separator = line.indexOf('=');
  return separator < 0 ? ['', ''] : [line.slice(0, separator), line.slice(separator + 1)];
}));
if (!credentials.password) throw new Error('No hay una credencial de GitHub guardada en Git Credential Manager.');
const auth = `Bearer ${credentials.password}`;

async function request(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: auth,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'Reloadex-Release-Builder',
      ...options.headers,
    },
  });
  if (!response.ok) {
    const details = await response.text();
    throw new Error(`GitHub respondió HTTP ${response.status}: ${details.slice(0, 500)}`);
  }
  return response;
}

const releaseNotes = packageJson.reloadex.releaseNotes.es.map((line) => `- ${line}`).join('\n');
const response = await fetch(`${api}/releases/tags/${tag}`, {
  headers: { Accept: 'application/vnd.github+json', Authorization: auth, 'X-GitHub-Api-Version': '2022-11-28' },
});
let release;
if (response.ok) {
  release = await response.json();
  if (!release.draft) throw new Error(`El release ${tag} ya está publicado; no se modificará.`);
} else if (response.status === 404) {
  release = await (await request(`${api}/releases`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      tag_name: tag,
      target_commitish: 'main',
      name: `Reloadex ${version}`,
      body: `Actualización Android completa ${version}.\n\n${releaseNotes}\n\nLa APK completa se adjunta para instalación directa y actualización desde versiones anteriores compatibles. El manifiesto incluye el tamaño y SHA-256 verificados.`,
      draft: true,
      prerelease: false,
      make_latest: 'false',
    }),
  })).json();
} else {
  throw new Error(`No se pudo consultar el release ${tag}: HTTP ${response.status}.`);
}

const uploadBase = release.upload_url.replace(/\{.*$/, '');
for (const asset of localAssets) {
  const existing = release.assets?.find((item) => item.name === asset.name);
  if (existing) {
    if (Number(existing.size) !== asset.size) throw new Error(`El asset remoto ${asset.name} ya existe con otro tamaño.`);
    if (existing.digest && existing.digest.toLowerCase() !== `sha256:${asset.sha256}`) {
      throw new Error(`El hash remoto de ${asset.name} no coincide con el archivo local.`);
    }
    if (!existing.digest) {
      const remote = await request(`${api}/releases/assets/${existing.id}`, {
        headers: { Accept: 'application/octet-stream' },
      });
      const remoteHash = crypto.createHash('sha256').update(Buffer.from(await remote.arrayBuffer())).digest('hex');
      if (remoteHash !== asset.sha256) throw new Error(`El contenido remoto de ${asset.name} no coincide con el archivo local.`);
    }
    continue;
  }

  const uploadUrl = `${uploadBase}?name=${encodeURIComponent(asset.name)}`;
  const uploaded = await (await request(uploadUrl, {
    method: 'POST',
    headers: { 'Content-Type': asset.contentType },
    body: asset.data,
  })).json();
  if (Number(uploaded.size) !== asset.size) throw new Error(`GitHub reportó un tamaño distinto para ${asset.name}.`);
  if (uploaded.digest && uploaded.digest.toLowerCase() !== `sha256:${asset.sha256}`) {
    throw new Error(`GitHub reportó un SHA-256 distinto para ${asset.name}.`);
  }
  release.assets = [...(release.assets || []), uploaded];
  console.log(`[release] Asset cargado y comprobado: ${asset.name} (${asset.size} bytes)`);
}

const refreshed = await (await request(`${api}/releases/${release.id}`)).json();
for (const asset of localAssets) {
  const remote = refreshed.assets?.find((item) => item.name === asset.name);
  if (!remote || Number(remote.size) !== asset.size) throw new Error(`No se pudo verificar el asset remoto ${asset.name}.`);
}
if (!refreshed.draft) throw new Error('El release dejó de ser borrador inesperadamente.');

console.log(`[release] Borrador ${tag} listo para revisar: ${refreshed.html_url}`);
console.log(`[release] APK: ${apk.size} bytes · SHA-256 ${apk.sha256}`);
console.log(`[release] Código Android ${manifest.nativeVersionCode} · ${manifest.files.length} archivos web en el manifiesto`);
