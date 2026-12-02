import { CapacitorHttp, registerPlugin } from '@capacitor/core';
import { APP_VERSION } from '../data/appInfo';

const Updater = registerPlugin('Updater');

const REPO = 'nelsonjpr/Reloadex';
const LATEST_API = `https://api.github.com/repos/${REPO}/releases/latest`;
const CACHE_KEY = 'reloadex.updateCheck';
const CACHE_MS = 6 * 60 * 60 * 1000; // 6 h entre comprobaciones automáticas

const cap = typeof window !== 'undefined' ? window.Capacitor : null;
export const isNative = Boolean(cap && (cap.isNativePlatform?.() || cap.platform === 'android'));

function readCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Number.isFinite(parsed.at) || parsed.appVersion !== APP_VERSION) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(result) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), appVersion: APP_VERSION, result }));
  } catch {
    // almacenamiento lleno: simplemente no cacheamos
  }
}

export function clearUpdateCache() {
  try { localStorage.removeItem(CACHE_KEY); } catch { /* noop */ }
}

// Los assets de GitHub Releases no envían cabeceras CORS: desde el WebView hay
// que leerlos con el HTTP nativo de Capacitor (ya registrado en el bridge).
async function getJson(url) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'Reloadex-Updater',
  };
  if (isNative) {
    const res = await CapacitorHttp.get({ url, headers, connectTimeout: 20000, readTimeout: 60000 });
    if (res.status < 200 || res.status >= 300) throw new Error(`HTTP ${res.status}`);
    const text = typeof res.data === 'string' ? res.data : JSON.stringify(res.data);
    return { text, json: JSON.parse(text) };
  }
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const text = await res.text();
  return { text, json: JSON.parse(text) };
}

export async function getNativeInfo() {
  if (!isNative) {
    return { versionCode: null, versionName: APP_VERSION, webVersionCode: null, canInstallApps: false, webRoot: null };
  }
  return Updater.getInfo();
}

/**
 * Versión del manifest publicado en GitHub, sin compararla con la instalada.
 * La usa el panel admin para publicar siempre en la versión de la app que
 * corresponde al release, sin obligar a subir el número en cada cambio.
 */
export async function readPublishedVersion() {
  // El manifiesto está en un asset de GitHub Releases, cuyo host no permite
  // leerlo desde fetch del navegador (CORS). La web ya conoce su versión de
  // compilación; Capacitor conserva la lectura nativa para el panel admin.
  if (!isNative) {
    return {
      versionName: APP_VERSION || '',
      versionCode: null,
      nativeVersionCode: null,
      tag: null,
      generatedAt: null,
    };
  }
  try {
    const { json: release } = await getJson(LATEST_API);
    const asset = release.assets?.find((a) => a.name === 'update-manifest.json');
    if (!asset) return null;
    const { json: manifest } = await getJson(asset.browser_download_url);
    return {
      versionName: manifest.versionName || release.tag_name || '',
      versionCode: Number(manifest.versionCode) || null,
      nativeVersionCode: Number(manifest.nativeVersionCode ?? manifest.versionCode) || null,
      tag: manifest.tag || release.tag_name || '',
      generatedAt: manifest.generatedAt || null,
    };
  } catch {
    return null;
  }
}

/** Escucha el progreso real del plugin nativo mientras se descarga. */
async function withProgress(onProgress, work) {
  if (typeof onProgress !== 'function' || !isNative) return work();
  const handle = await Updater.addListener('updateProgress', onProgress);
  try {
    return await work();
  } finally {
    await handle?.remove?.();
  }
}

/**
 * Consulta el último release de GitHub y devuelve si hay una versión nueva.
 * `force: true` ignora la cache (use para el botón "Comprobar").
 */
export async function checkForUpdate({ force = false } = {}) {
  if (!isNative) {
    return { available: false, reason: 'web', webVersionCode: null, versionCode: null, versionName: APP_VERSION };
  }

  if (!force) {
    const cached = readCache();
    if (cached && Date.now() - cached.at < CACHE_MS) return cached.result;
  }

  try {
    const { json: release } = await getJson(LATEST_API);

    const manifestAsset = release.assets?.find((a) => a.name === 'update-manifest.json');
    if (!manifestAsset) {
      return writeResult({ available: false, reason: 'no-manifest' });
    }

    const { text: manifestText, json: manifest } = await getJson(manifestAsset.browser_download_url);

    const info = await getNativeInfo();
    const assets = release.assets || [];
    const delta = assets.find((a) => a.name === manifest.deltaAsset);
    const full = assets.find((a) => a.name === manifest.fullAsset)
      || assets.find((a) => a.name.startsWith('web-full-'));
    // Los manifests nuevos nombran el APK exacto. Solo los releases antiguos
    // usan la búsqueda compatible; nunca se sustituye un asset declarado que
    // falte por otro APK distinto de la misma release.
    const apk = manifest.apkAsset
      ? assets.find((a) => a.name === manifest.apkAsset)
      : assets.find((a) => /\.apk$/i.test(a.name));

    const targetCode = Number(manifest.versionCode);
    // `versionCode` es la versión WEB del manifest. El código del APK que la
    // publicó va aparte para que una actualización solo web no descargue un APK
    // que no existe en el release (los manifests antiguos no traen el campo).
    const nativeCode = Number(manifest.nativeVersionCode ?? targetCode);
    const nativeUpdate = nativeCode > Number(info.versionCode);
    const apkApiSha = String(apk?.digest || '').replace(/^sha256:/i, '').toLowerCase();
    const apkManifestSha = String(manifest.apkSha256 || '').replace(/^sha256:/i, '').toLowerCase();
    const apkSha = apkApiSha || apkManifestSha;
    const apkSize = Number(apk?.size) || 0;
    const manifestApkSize = Number(manifest.apkSize) || 0;
    const invalidApkMetadata = Boolean(apk && (
      !apk.browser_download_url
      || !/\.apk$/i.test(apk.name)
      || !apkSize
      || !/^[a-f0-9]{64}$/i.test(apkSha)
      || (manifestApkSize > 0 && manifestApkSize !== apkSize)
      || (apkApiSha && apkManifestSha && apkApiSha !== apkManifestSha)
    ));

    if (nativeUpdate && invalidApkMetadata) {
      return writeResult({
        available: true,
        reason: 'invalid-apk',
        error: `La APK ${manifest.apkAsset || apk?.name || ''} no coincide con el tamaño o la huella SHA-256 publicados.`,
        versionCode: targetCode,
        nativeVersionCode: nativeCode,
        versionName: String(manifest.versionName || release.tag_name || ''),
        nativeUpdate: true,
        webVersionCode: Number(info.webVersionCode),
        notes: manifest.notes || release.body || '',
      });
    }
    if (nativeUpdate && !apk) {
      return writeResult({
        available: true,
        reason: 'missing-apk',
        error: `El release ${manifest.versionName || release.tag_name} requiere la APK ${manifest.apkAsset || ''}, pero ese archivo no está adjunto.`,
        versionCode: targetCode,
        nativeVersionCode: nativeCode,
        versionName: String(manifest.versionName || release.tag_name || ''),
        nativeUpdate: true,
        webVersionCode: Number(info.webVersionCode),
        notes: manifest.notes || release.body || '',
      });
    }
    const webAsset = delta || full;
    const publishedName = String(manifest.versionName || release.tag_name || '');
    // Cambios internos con el mismo nombre de versión se aplican sin aviso:
    // el usuario no ve "Actualización disponible" ni cambia el texto de la app.
    const silent = Boolean(
      publishedName && APP_VERSION && publishedName === String(APP_VERSION) && !nativeUpdate
    );

    const result = {
      available: targetCode > Number(info.webVersionCode),
      versionCode: targetCode,
      versionName: publishedName,
      silent,
      notes: manifest.notes || release.body || '',
      webVersionCode: Number(info.webVersionCode),
      canInstallApps: Boolean(info.canInstallApps),
      nativeUpdate,
      deltaUrl: delta?.browser_download_url || null,
      fullUrl: full?.browser_download_url || null,
      apkUrl: apk?.browser_download_url || null,
      apkName: apk?.name || 'Reloadex.apk',
      apkSha256: apkSha,
      nativeVersionCode: nativeCode,
      downloadBytes: Number(nativeUpdate ? apk?.size : (webAsset?.size || manifest.bundleSize)) || 0,
      downloadAsset: nativeUpdate ? (apk?.name || 'APK completo') : (webAsset?.name || 'paquete web'),
      manifestJson: manifestText,
    };
    return writeResult(result);
  } catch (error) {
    return { available: false, reason: 'error', error: String(error?.message || error) };
  }
}

function writeResult(result) {
  writeCache(result);
  return result;
}

/** Encola la descarga de APK en Android; continúa aunque se cierre Reloadex. */
export async function startFullApkDownload(result) {
  if (!isNative) throw new Error('La descarga de APK solo está disponible en Android');
  if (!result?.apkUrl) throw new Error('El release no incluye un APK descargable');
  if (!/\.apk$/i.test(result.apkName || '') || !Number(result.downloadBytes)) {
    throw new Error('El release no publicó el nombre o tamaño del APK esperado. No se iniciará una descarga insegura.');
  }
  if (!/^[a-f0-9]{64}$/i.test(result.apkSha256 || '')) {
    throw new Error('El release no publicó una huella SHA-256 válida para el APK.');
  }
  return Updater.startApkDownload({
    url: result.apkUrl,
    fileName: result.apkName || 'Reloadex.apk',
    expectedSize: Number(result.downloadBytes) || 0,
    sha256: result.apkSha256 || '',
    targetVersion: Number(result.nativeVersionCode) || 0,
  });
}

export async function getFullApkDownloadStatus() {
  if (!isNative) return { status: 'none' };
  return Updater.getApkDownloadStatus();
}

/** Verifica e instala el APK ya descargado. */
export async function installDownloadedApk(downloadId) {
  const info = await getNativeInfo();
  if (!info.canInstallApps) {
    await Updater.openInstallSettings();
    return { needSettings: true };
  }
  return Updater.installDownloadedApk(downloadId == null ? {} : { downloadId });
}

/** Compatibilidad del punto de entrada: las APK se descargan en segundo plano. */
export async function installFullApk(result) {
  return startFullApkDownload(result);
}

/** Aplica solo los archivos cambiados. El WebView se recarga automáticamente. */
export async function applyWebUpdate(result, onProgress) {
  const zipUrl = result?.deltaUrl || result?.fullUrl;
  if (!zipUrl) throw new Error('El release no incluye paquete de cambios');
  const response = await withProgress(onProgress, () => Updater.applyWebUpdate({
    zipUrl,
    manifestJson: result.manifestJson,
  }));
  clearUpdateCache();
  return response;
}

/**
 * Único punto de entrada del botón "Actualizar ahora":
 * - Si el release sube el código nativo, instala el APK completo.
 * - Si solo cambió la web, aplica el delta.
 */
export async function applyUpdate(result, onProgress) {
  if (result?.nativeUpdate) return installFullApk(result, onProgress);
  return applyWebUpdate(result, onProgress);
}
