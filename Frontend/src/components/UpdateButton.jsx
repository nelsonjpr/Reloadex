import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, Download, RefreshCw, X } from 'lucide-react';
import {
  applyUpdate, checkForUpdate, getNativeInfo, getFullApkDownloadStatus,
  startFullApkDownload, installDownloadedApk, isNative,
} from '../utils/updater';
import { readDisplayVersion, rememberLatestVersion } from '../data/appInfo';

const LABELS = {
  checking: 'Comprobando…',
  available: 'Actualizar ahora',
  uptodate: 'Actualizado',
  working: 'Actualizando…',
  downloading: 'Descargando APK…',
  ready: 'Instalar actualización',
  error: 'Reintentar',
};

const mb = (bytes) => {
  if (!bytes || bytes <= 0) return '—';
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
};

const updateKey = (result) => [
  result?.versionCode || '',
  result?.versionName || '',
  result?.nativeUpdate ? 'apk' : 'web',
].join(':');
const isReleaseApkError = (result) => ['missing-apk', 'invalid-apk'].includes(result?.reason);
const isCheckError = (result) => result?.reason === 'error';
const checkErrorMessage = (result) => `No se pudo comprobar si hay una actualización${result?.error ? ` (${result.error})` : ''}. Comprueba tu conexión y vuelve a intentarlo.`;

// "Actualizar más tarde" vale para toda la sesión de la WebView, aunque la
// portada se desmonte al navegar a otra vista.
const DISMISSED_KEY = 'reloadex.updateDismissed';
const readDismissed = () => {
  try { return sessionStorage.getItem(DISMISSED_KEY) || ''; } catch { return ''; }
};
const writeDismissed = (key) => {
  try { sessionStorage.setItem(DISMISSED_KEY, key); } catch { /* noop */ }
};

const UpdateButton = ({ onVersion }) => {
  const [state, setState] = useState('checking');
  const [info, setInfo] = useState(null);
  const [message, setMessage] = useState('');
  const [diagnosticCopied, setDiagnosticCopied] = useState(false);
  const [modal, setModal] = useState(null); // 'prompt' | 'progress'
  const [progress, setProgress] = useState({ downloaded: 0, total: 0 });
  const [apkDownload, setApkDownload] = useState({ status: 'none' });
  const resultRef = useRef(null);
  const silentRunningRef = useRef(false);

  const publishVersion = (version) => {
    if (!version) return;
    rememberLatestVersion(version);
    // La versión consultada puede ser más vieja que el APK de prueba local.
    // Home solo refleja el bundle actual o una OTA posterior, nunca retrocede.
    onVersion?.(readDisplayVersion());
  };

  // Ambos modales se montan con un portal sobre <body>: el footer usa
  // backdrop-filter y, sin portal, cualquier z-index queda atrapado en ese
  // contexto de capas.
  useEffect(() => {
    if (!modal) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [modal]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const nativeInfo = await getNativeInfo().catch(() => null);
      if (alive) setInfo(nativeInfo);
      const savedDownload = await getFullApkDownloadStatus().catch(() => ({ status: 'none' }));
      let openSavedDownload = false;
      try {
        openSavedDownload = localStorage.getItem('reloadex.openSavedApkDownload') === '1';
        localStorage.removeItem('reloadex.openSavedApkDownload');
      } catch { /* el estado nativo aún puede recuperarse */ }
      if (alive) {
        setApkDownload(savedDownload);
        setProgress({ downloaded: Number(savedDownload.downloaded) || 0, total: Number(savedDownload.total) || 0 });
      }

      // Al abrir la app queremos ver una release publicada aunque la cache de
      // 6 h diga lo contrario. Si la red falla, sí caemos a la cache.
      let result = await checkForUpdate({ force: true });
      if (result?.reason === 'error') result = await checkForUpdate();
      if (!alive) return;

      publishVersion(result?.versionName);
      resultRef.current = result;
      if (isReleaseApkError(result)) {
        setState('error');
        setMessage(result.error || 'El release no incluye la APK necesaria para esta actualización.');
        setModal('prompt');
        return;
      }
      const hasActiveDownload = ['pending', 'running', 'paused', 'retrying'].includes(savedDownload?.status);
      const downloadIsNewer = Number(savedDownload?.targetVersion) > Number(nativeInfo?.versionCode || 0);
      const hasReadyDownload = savedDownload?.status === 'complete' && downloadIsNewer;
      const resumeDownload = hasActiveDownload && downloadIsNewer;
      if (isCheckError(result)) {
        // Un fallo de red/API no significa que la app esté al día.
        setState('error');
        setMessage(checkErrorMessage(result));
        setModal('prompt');
        return;
      }
      setState(resumeDownload ? 'downloading' : hasReadyDownload ? 'ready' : result.available ? 'available' : 'uptodate');
      if (openSavedDownload) {
        if (resumeDownload || hasReadyDownload) setModal('progress');
        else if (result.available) setModal('prompt');
      }

      if (!result.available || resumeDownload || hasReadyDownload || readDismissed() === updateKey(result)) return;

      if (result.silent && !silentRunningRef.current) {
        // Misma versión visible: se aplica en segundo plano, sin modal ni spinner.
        silentRunningRef.current = true;
        writeDismissed(updateKey(result));
        applyUpdate(result)
          .then(() => {
            if (!alive) return;
            publishVersion(result.versionName);
            setState('uptodate');
          })
          .catch(() => { if (alive) setState('error'); })
          .finally(() => { silentRunningRef.current = false; });
        return;
      }

      setModal('prompt');
    })();
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    const openSavedDownload = () => {
      try { localStorage.removeItem('reloadex.openSavedApkDownload'); } catch { /* noop */ }
      setModal(state === 'downloading' || state === 'ready' ? 'progress' : 'prompt');
    };
    window.addEventListener('reloadex:openSavedApkDownload', openSavedDownload);
    return () => window.removeEventListener('reloadex:openSavedApkDownload', openSavedDownload);
  }, [state]);

  useEffect(() => {
    if (!isNative || state !== 'downloading') return undefined;
    let alive = true;
    const poll = async () => {
      const status = await getFullApkDownloadStatus().catch(() => null);
      if (!alive || !status) return;
      setApkDownload(status);
      setProgress({ downloaded: Number(status.downloaded) || 0, total: Number(status.total) || Number(resultRef.current?.downloadBytes) || 0 });
      if (status.status === 'complete') setState('ready');
      else if (status.status === 'failed' || status.status === 'missing') {
        const reason = status.reason == null ? 'sin código' : `código Android ${status.reason}`;
        setMessage(`La descarga terminó con ${reason} tras ${status.retryAttempts || 0} reintentos. Pulsa Reintentar para iniciar una descarga nueva.`);
        setState('error');
      }
    };
    void poll();
    const timer = window.setInterval(poll, 1800);
    return () => { alive = false; window.clearInterval(timer); };
  }, [state]);

  const recheck = async () => {
    setState('checking');
    setMessage('');
    const result = await checkForUpdate({ force: true });
    publishVersion(result?.versionName);
    resultRef.current = result;
    if (isReleaseApkError(result)) {
      setState('error');
      setMessage(result.error || 'El release no incluye la APK necesaria para esta actualización.');
      setModal('prompt');
      return;
    }
    if (isCheckError(result)) {
      setState('error');
      setMessage(checkErrorMessage(result));
      setModal('prompt');
      return;
    }
    setState(result.available ? 'available' : 'uptodate');
    if (result.available) {
      writeDismissed('');
      setModal('prompt');
    } else {
      setModal(null);
    }
  };

  const dismissPrompt = () => {
    // Un error de comprobación no se guarda como "actualización descartada".
    if (!isCheckError(resultRef.current)) writeDismissed(updateKey(resultRef.current));
    setModal(null);
  };

  // Un único punto de entrada: tanto el botón inferior como el modal
  // "Actualización disponible" usan exactamente la misma descarga e
  // instalación, con la tarjeta de progreso real del plugin nativo.
  const startUpdate = async () => {
    if (silentRunningRef.current) return;
    if (state === 'checking' || state === 'working') return;
    if (state === 'downloading') {
      setModal('progress');
      return;
    }
    if (state === 'ready') {
      setModal('progress');
      try {
        const installed = await installDownloadedApk(apkDownload.downloadId);
        if (installed?.needSettings) {
          setMessage('Autoriza la instalación para Reloadex en Ajustes y vuelve a pulsar “Instalar actualización”.');
          return;
        }
        setMessage('Android abrió el instalador. Confirma allí la actualización para terminar.');
      } catch (error) {
        setMessage(error?.message || 'No se pudo validar el APK descargado.');
        setState('error');
      }
      return;
    }
    if (state === 'uptodate') {
      await recheck();
      return;
    }
    if (state === 'error' && isCheckError(resultRef.current)) {
      await recheck();
      return;
    }

    const result = resultRef.current;
    if (!result) return;
    if (isReleaseApkError(result)) {
      await recheck();
      return;
    }

    setMessage('');
    setProgress({ downloaded: 0, total: result.downloadBytes || 0 });
    setModal('progress');
    if (result.nativeUpdate) {
      try {
        const download = await startFullApkDownload(result);
        setApkDownload(download);
        setProgress({ downloaded: Number(download.downloaded) || 0, total: Number(download.total) || result.downloadBytes || 0 });
        setState('downloading');
      } catch (error) {
        setMessage(error?.message || 'No se pudo iniciar la descarga del APK.');
        setState('error');
      }
      return;
    }
    setState('working');

    try {
      const res = await applyUpdate(result, (event) => {
        if (event?.phase !== 'download') return;
        setProgress({
          downloaded: Number(event.downloaded) || 0,
          total: Number(event.total) > 0 ? Number(event.total) : (result.downloadBytes || 0),
        });
      });
      if (res?.needSettings) {
        setMessage('Activa "Instalar apps desconocidas" en Ajustes y vuelve a pulsar.');
        setState('error');
        return;
      }
      publishVersion(result.versionName);
      setModal(null);
      setState('uptodate');
    } catch (error) {
      setMessage(error?.message || 'No se pudo completar la actualización');
      setState('error');
    }
  };

  const copyUpdateDiagnostics = async () => {
    const lines = [
      'Reloadex Android update diagnostic',
      `App: ${info?.versionName || 'unknown'} (${info?.versionCode ?? 'unknown'})`,
      `Android API: ${info?.androidApi ?? 'unknown'}`,
      `Device: ${[info?.manufacturer, info?.model].filter(Boolean).join(' ') || 'unknown'}`,
      `Target: ${resultRef.current?.versionName || 'unknown'} (${resultRef.current?.nativeVersionCode ?? 'unknown'})`,
      `Download: ${apkDownload.status || 'unknown'} (${apkDownload.downloaded || 0}/${apkDownload.total || 0} bytes)`,
      `DownloadManager reason: ${apkDownload.reason ?? 'none'}`,
      `Retry attempts: ${apkDownload.retryAttempts ?? 0}`,
      `Error: ${message || 'none'}`,
    ];
    const text = lines.join('\n');
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const input = document.createElement('textarea');
        input.value = text;
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.appendChild(input);
        input.select();
        const copied = document.execCommand('copy');
        input.remove();
        if (!copied) throw new Error('clipboard unavailable');
      }
      setDiagnosticCopied(true);
      window.setTimeout(() => setDiagnosticCopied(false), 2200);
    } catch {
      setMessage((current) => `${current}${current ? ' ' : ''}No se pudo copiar el diagnóstico; envía una captura del error.`);
    }
  };

  const busy = state === 'checking' || state === 'working';
  const result = resultRef.current;
  const total = progress.total || result?.downloadBytes || 0;
  const percent = total > 0 ? Math.min(100, Math.round((progress.downloaded * 100) / total)) : 0;
  const notes = String(result?.notes || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 5)
    .join('\n');

  let Icon = Check;
  if (state === 'checking' || state === 'working') Icon = RefreshCw;
  else if (state === 'available' || state === 'error') Icon = Download;
  const checkError = isCheckError(result);

  return (
    <>
      <button
        type="button"
        onClick={startUpdate}
        disabled={busy}
        aria-label={`Actualizaciones: ${LABELS[state]}`}
        className={`pill inline-flex items-center gap-1.5 px-2.5 py-1 font-semibold transition-colors ${
          state === 'available'
            ? 'bg-sky-400/20 text-sky-200 hover:bg-sky-400/30'
            : state === 'error'
              ? 'bg-amber-400/15 text-amber-200 hover:bg-amber-400/25'
              : 'bg-white/10 text-white/75 hover:bg-white/15'
        } disabled:opacity-70`}
      >
        <Icon size={13} className={busy ? 'animate-spin' : ''} />
        <span>{LABELS[state]}</span>
      </button>

      {modal === 'prompt' && result && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-end justify-center bg-[#040812]/95 p-3 sm:items-center sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label="Actualización disponible"
          onClick={dismissPrompt}
        >
          <div
            className="w-full max-w-[430px] rounded-[28px] border border-white/10 bg-[var(--surface-strong)] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.7)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/15 sm:hidden" />

            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-300">
                <Download size={19} />
              </div>
              <div>
                <h2 className="text-base font-semibold text-white">
                  {checkError ? 'No se pudo comprobar la actualización' : result.reason === 'missing-apk' ? 'Falta la APK del release' : result.reason === 'invalid-apk' ? 'APK incompleta o inconsistente' : 'Actualización disponible'}
                </h2>
                <p className="mt-0.5 text-xs text-white/50">
                  {checkError
                    ? (info?.versionName ? `instalada v${info.versionName}` : 'Sin conexión con el servidor de actualizaciones')
                    : `v${result.versionName || 'nueva'}${info?.versionName ? ` · instalada v${info.versionName}` : ''}`}
                </p>
              </div>
            </div>

            {isReleaseApkError(result) && (
              <p className="mt-4 rounded-2xl border border-amber-300/20 bg-amber-300/[0.07] p-3 text-xs leading-relaxed text-amber-100/90">
                {result.error} El administrador del release debe adjuntar una APK válida antes de que puedas instalar esta versión.
              </p>
            )}

            {checkError && (
              <p className="mt-4 rounded-2xl border border-amber-300/20 bg-amber-300/[0.07] p-3 text-xs leading-relaxed text-amber-100/90">
                {message}
              </p>
            )}

            {notes && !isReleaseApkError(result) && !checkError && (
              <div className="mt-4 rounded-2xl bg-[var(--surface-strong)] p-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-white/40">Cambios</p>
                <p
                  tabIndex={0}
                  role="region"
                  aria-label="Descripción de los cambios"
                  className="mt-1 max-h-28 overflow-y-auto overscroll-contain pr-2 text-xs leading-relaxed text-white/60 whitespace-pre-line focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60"
                >
                  {notes}
                </p>
              </div>
            )}

            <div className="mt-5 flex flex-col gap-2 sm:flex-row-reverse">
              <button
                type="button"
                onClick={startUpdate}
                className="rounded-2xl bg-sky-400 px-4 py-2.5 text-sm font-bold text-[#04101f] transition-colors hover:bg-sky-300"
              >
                {checkError ? 'Volver a comprobar' : isReleaseApkError(result) ? 'Volver a comprobar' : 'Actualizar ahora'}
              </button>
              <button
                type="button"
                onClick={dismissPrompt}
                className="rounded-2xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white/75 transition-colors hover:bg-white/10"
              >
                {checkError || isReleaseApkError(result) ? 'Cerrar' : 'Actualizar más tarde'}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}

      {modal === 'progress' && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-end justify-center bg-[#040812]/95 p-3 sm:items-center sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label="Actualizando Reloadex"
          onClick={() => state !== 'working' && setModal(null)}
        >
          <div
            className="w-full max-w-[430px] rounded-[28px] border border-white/10 bg-[var(--surface-strong)] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.7)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/15 sm:hidden" />

            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-300">
                  <Download size={19} />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-white">
                    {state === 'error' ? 'Descarga detenida' : state === 'ready' ? 'APK listo para instalar' : 'Descarga de Reloadex'}
                  </h2>
                  <p className="mt-0.5 text-xs text-white/50">
                    {result?.versionName || 'Nueva versión'}
                    {info?.versionName ? ` · instalada v${info.versionName}` : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModal(null)}
                disabled={state === 'working'}
                className="rounded-full p-1.5 text-white/45 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-40"
                aria-label={state === 'downloading' ? 'Seguir usando Reloadex' : 'Cerrar'}
              >
                <X size={17} />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="rounded-2xl border border-white/5 bg-[var(--surface)] p-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-white/40">Descarga</p>
                <p className="mt-1 text-sm font-semibold text-white">~{mb(result?.downloadBytes)}</p>
              </div>
              <div className="rounded-2xl border border-white/5 bg-[var(--surface)] p-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-white/40">Paquete</p>
                <p className="mt-1 text-sm font-semibold text-white">
                  {result?.nativeUpdate ? 'APK completo' : 'Solo cambios'}
                </p>
              </div>
            </div>

            {notes && (
              <div className="mt-4 max-h-24 overflow-hidden rounded-2xl bg-[var(--surface-strong)] p-3 text-xs leading-relaxed text-white/60 whitespace-pre-line">
                {notes}
              </div>
            )}

            <div className="mt-4 rounded-2xl border border-sky-400/20 bg-sky-400/[0.06] p-3">
              <div className="flex items-center justify-between text-xs font-semibold text-white/75">
                <span>{state === 'ready' ? 'Descarga completada' : state === 'error' ? 'Descarga interrumpida' : apkDownload.status === 'retrying' ? 'Conexión inestable · reintentando' : apkDownload.status === 'paused' ? 'En pausa · Android reanudará al conectar' : 'Descargando en segundo plano'}</span>
                <span>{percent}%</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-sky-400 transition-[width] duration-150"
                  style={{ width: `${percent}%` }}
                />
              </div>
              <p className="mt-2 text-[11px] text-white/45">
                {mb(progress.downloaded)} de {mb(total)}
              </p>
            </div>

            {message && (
              <p className="mt-3 text-xs leading-relaxed text-amber-200/90">{message}</p>
            )}
            {state === 'error' && isNative && (
              <button
                type="button"
                onClick={copyUpdateDiagnostics}
                className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-white/60 transition hover:text-white"
              >
                <Copy size={14} /> {diagnosticCopied ? 'Diagnóstico copiado' : 'Copiar diagnóstico'}
              </button>
            )}
            {state === 'downloading' && (
              <button
                type="button"
                onClick={() => setModal(null)}
                className="mt-4 w-full rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-2.5 text-sm font-semibold text-white/80 transition hover:bg-white/10"
              >
                Seguir usando Reloadex
              </button>
            )}
            {(state === 'ready' || state === 'error') && (
              <button
                type="button"
                onClick={startUpdate}
                className="mt-4 w-full rounded-2xl bg-sky-400 px-4 py-2.5 text-sm font-bold text-[#04101f] transition-colors hover:bg-sky-300"
              >
                {state === 'ready' ? 'Validar e instalar APK' : 'Reintentar descarga'}
              </button>
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
};

export default UpdateButton;
