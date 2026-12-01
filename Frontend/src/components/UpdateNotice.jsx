import React, { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import { fetchLatestRelease } from '../api/client';

const SEEN_KEY = 'reloadex.last.release';

/** Aviso discreto de la última versión publicada por el admin. */
export default function UpdateNotice() {
  const [release, setRelease] = useState(null);

  useEffect(() => {
    let alive = true;
    const markSeen = (version) => {
      try { localStorage.setItem(SEEN_KEY, version); } catch { /* noop */ }
    };
    const show = (next) => {
      if (!alive || !next?.version) return;
      setRelease(next);
      markSeen(next.version);
    };
    const onUpdate = (event) => {
      if (event?.detail?.silent) return;
      if (event?.detail?.release) show(event.detail.release);
    };

    window.addEventListener('reloadex:content-updated', onUpdate);
    fetchLatestRelease()
      .then((next) => {
        if (!alive || !next?.version) return;
        let seen = null;
        try { seen = localStorage.getItem(SEEN_KEY); } catch { /* noop */ }
        if (seen === null) markSeen(next.version);
        else if (seen !== next.version) show(next);
      })
      .catch(() => { /* sin conexión: se comprobará al volver */ });

    return () => {
      alive = false;
      window.removeEventListener('reloadex:content-updated', onUpdate);
    };
  }, []);

  if (!release) return null;

  return (
    <div className="fixed left-1/2 top-3 z-[110] w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 rounded-2xl border border-[#d8b4fe]/40 bg-[#1b1430]/95 p-3 text-white shadow-2xl backdrop-blur">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#d8b4fe]/15 text-[#d8b4fe]">
          <Download size={16} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#d8b4fe]">
            Actualización {release.version}
          </p>
          {release.description && (
            <p className="mt-1 text-xs leading-5 text-white/80">{release.description}</p>
          )}
          {!release.description && (
            <p className="mt-1 text-xs leading-5 text-white/60">Datos actualizados.</p>
          )}
        </div>
        <button type="button" onClick={() => setRelease(null)} aria-label="Cerrar aviso"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white">
          <X size={15} />
        </button>
      </div>
    </div>
  );
}
