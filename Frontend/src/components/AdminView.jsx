import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, ListChecks, LogOut, Pencil, Search, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { safeTop } from '../utils/safeArea';
import { spriteUrl, typeName } from '../utils/sprites';
import { typeTranslations } from '../data/typeMeta';
import { getDataset } from '../api/store';
import { APP_VERSION } from '../data/appInfo';
import { getNativeInfo } from '../utils/updater';
import MapLocationAdmin from './MapLocationAdmin';
import ConquestRulesAdmin from './ConquestRulesAdmin';
import {
  adminFetch,
  enterAdminMode,
  getAdminSession,
  login,
  logout,
  refreshDatasetsAfterEdit,
} from '../api/auth';

const TYPES_ES = Object.entries(typeTranslations).map(([key, label]) => ({ key, label }));
const TYPE_TO_KEY = Object.fromEntries(TYPES_ES.map(({ key, label }) => [label, key]));
const TYPE_LIST_ES = TYPES_ES.map(({ label }) => label).join(', ');

const TABLE_LABELS = {
  pokemon: 'Pokémon',
  abilities: 'Habilidad',
  moves: 'Movimiento',
  items: 'Objeto',
  quests: 'Misión',
  datasets: 'Dataset',
};

const splitList = (value) => String(value || '')
  .split(/[,;]/)
  .map((part) => part.trim())
  .filter(Boolean);

const typesToEs = (row) => (row.types || []).map((type) => typeName(type)).join(', ');
const typesFromEs = (value) => splitList(value).map((label) => TYPE_TO_KEY[label] || label);

const ENTITIES = {
  pokemon: {
    label: 'Pokémon',
    endpoint: 'pokemon',
    list: () => getDataset('reloadex'),
    idOf: (row) => row.id,
    titleOf: (row) => `${row.displayName || row.name} · #${row.id}`,
    refresh: ['reloadex', 'pokemonIndex', 'teamData', 'pokemonAreas'],
    fields: [
      { key: 'name', label: 'Nombre interno', from: (r) => r.name },
      { key: 'display_name', label: 'Nombre mostrado', from: (r) => r.displayName },
      { key: 'description', label: 'Descripción', type: 'textarea', from: (r) => r.description },
      { key: 'species', label: 'Especie', from: (r) => r.species },
      { key: 'height', label: 'Altura', type: 'number', from: (r) => r.height },
      { key: 'weight', label: 'Peso', type: 'number', from: (r) => r.weight },
      { key: 'types', label: `Tipos (${TYPE_LIST_ES})`, from: typesToEs, to: typesFromEs },
      { key: 'stats.hp', label: 'PS base', type: 'number', from: (r) => r.stats?.hp },
      { key: 'stats.attack', label: 'Ataque base', type: 'number', from: (r) => r.stats?.attack },
      { key: 'stats.defense', label: 'Defensa base', type: 'number', from: (r) => r.stats?.defense },
      { key: 'stats.sp_attack', label: 'Ataque especial base', type: 'number', from: (r) => r.stats?.spAttack },
      { key: 'stats.sp_defense', label: 'Defensa especial base', type: 'number', from: (r) => r.stats?.spDefense },
      { key: 'stats.speed', label: 'Velocidad base', type: 'number', from: (r) => r.stats?.speed },
      { key: 'form_label', label: 'Etiqueta de forma (texto que aparece en la ficha y el comparador)', from: (r) => r.formLabel },
    ],
  },
  abilities: {
    label: 'Habilidades',
    endpoint: 'abilities',
    list: () => getDataset('abilities'),
    idOf: (row) => row.id,
    titleOf: (row) => `${row.name} · ${row.key}`,
    refresh: ['abilities'],
    fields: [
      { key: 'name', label: 'Nombre', from: (r) => r.name },
      { key: 'description', label: 'Descripción', type: 'textarea', from: (r) => r.description },
      { key: 'sort_es', label: 'Orden en español', type: 'number', from: (r) => r.sortEs },
    ],
  },
  moves: {
    label: 'Movimientos',
    endpoint: 'moves',
    list: () => getDataset('moveCatalog').moves || [],
    idOf: (row) => row.id,
    titleOf: (row) => `${row.name} · ${row.id}`,
    refresh: ['moveCatalog'],
    fields: [
      { key: 'name', label: 'Nombre', from: (r) => r.name },
      { key: 'description', label: 'Descripción', type: 'textarea', from: (r) => r.description },
      { key: 'power', label: 'Potencia', type: 'number', from: (r) => r.power },
      { key: 'accuracy', label: 'Precisión', type: 'number', from: (r) => r.accuracy },
      { key: 'pp_cost', label: 'PP', type: 'number', from: (r) => r.ppCost },
      { key: 'category_key', label: 'Categoría (MO, MT, DT, TM_TUTOR, OTROS)', from: (r) => r.categoryKey },
      { key: 'item_id', label: 'ID de objeto (MT/MO)', type: 'number', from: (r) => r.itemId },
      { key: 'tutor_index', label: 'Índice de tutor', type: 'number', from: (r) => r.tutorIndex },
    ],
  },
  items: {
    label: 'Objetos',
    endpoint: 'items',
    list: () => getDataset('objectLocations').items || [],
    idOf: (row) => row.id,
    titleOf: (row) => `${row.name} · #${row.id}`,
    refresh: ['objectLocations'],
    fields: [
      { key: 'name', label: 'Nombre', from: (r) => r.name },
      { key: 'category', label: 'Categoría', from: (r) => r.category },
    ],
  },
  quests: {
    label: 'Misiones',
    endpoint: 'quests',
    list: () => getDataset('quests').quests || [],
    idOf: (row) => row.id,
    titleOf: (row) => `${row.title} · ${row.id}`,
    refresh: ['quests'],
    fields: [
      { key: 'title', label: 'Título', from: (r) => r.title },
      { key: 'description', label: 'Descripción', type: 'textarea', from: (r) => r.description },
      { key: 'resolution', label: 'Resolución', type: 'textarea', from: (r) => r.resolution },
      { key: 'group_label', label: 'Grupo', from: (r) => r.groupLabel },
      { key: 'objectives', label: 'Objetivos (JSON)', type: 'textarea', from: (r) => JSON.stringify(r.objectives || []), to: (v) => JSON.parse(v || '[]') },
    ],
  },
  conquests: {
    label: 'Reglas Conquistas',
    list: () => [],
    idOf: (row) => row.id,
    titleOf: (row) => row.title,
    fields: [],
  },
};

const normalize = (value) => String(value || '')
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .trim();

function Field({ field, value, onChange }) {
  const id = `admin-${field.key}`;
  const common = {
    id,
    value: value ?? '',
    onChange: (event) => onChange(field.key, event.target.value),
    className: field.type === 'textarea'
      ? 'glass-effect w-full resize-y px-3 py-2 text-sm text-white placeholder:text-white/35 focus:outline-none'
      : 'glass-effect w-full px-3 py-2 text-sm text-white placeholder:text-white/35 focus:outline-none',
  };
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-[11px] font-bold uppercase tracking-[0.12em] text-white/55">
        {field.label}
      </label>
      {field.type === 'textarea'
        ? <textarea {...common} rows={field.key === 'objectives' ? 4 : 3} />
        : <input {...common} type={field.type === 'number' ? 'number' : 'text'} />}
    </div>
  );
}

function PublishPanel({ pending, manifestVersion, version, description, busy, onDescription, onPublish, onDiscard }) {
  const count = Number(pending?.count || 0);
  const shownVersion = manifestVersion?.versionName || version || APP_VERSION || pending?.version || '—';
  return (
    <form onSubmit={onPublish} className="glass-effect space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#d8b4fe]">Publicación</p>
        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-white/70">
          {count} {count === 1 ? 'cambio pendiente' : 'cambios pendientes'}
        </span>
      </div>
      <p className="text-xs leading-5 text-white/60">
        Los cambios se guardan en el servidor y se publican en la versión actual de la app.
        Los dispositivos los reciben al conectar, sin cambiar de versión ni instalar otra APK.
      </p>
      <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
        <div className="space-y-1">
          <label className="block text-[11px] font-bold uppercase tracking-[0.12em] text-white/55">Versión de la app</label>
          <div className="glass-effect flex items-center justify-between gap-2 px-3 py-2">
            <span className="text-sm font-semibold text-white">v{shownVersion}</span>
            {manifestVersion?.versionCode && (
              <span className="text-[10px] text-white/50">código {manifestVersion.versionCode}</span>
            )}
          </div>
          <p className="text-[10px] text-white/40">De esta instalación · código nativo Android.</p>
        </div>
        <div className="space-y-1">
          <label htmlFor="admin-description" className="block text-[11px] font-bold uppercase tracking-[0.12em] text-white/55">Descripción (opcional)</label>
          <textarea id="admin-description" rows={2} value={description} onChange={(e) => onDescription(e.target.value)}
            placeholder="Qué incluye este cambio"
            className="glass-effect w-full resize-y px-3 py-2 text-sm text-white placeholder:text-white/35 focus:outline-none" />
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy}
          className="pill cyber-panel--interactive flex flex-1 items-center justify-center gap-2 !py-2 text-sm font-bold text-white disabled:opacity-50">
          <Upload size={16} /> {busy ? 'Subiendo…' : 'Publicar cambios'}
        </button>
        <button type="button" onClick={onDiscard} disabled={busy || count === 0}
          className="glass-effect flex items-center justify-center gap-2 px-4 py-2 text-xs text-white/70 disabled:opacity-40">
          <Trash2 size={14} /> Descartar cambios
        </button>
      </div>
      {pending?.version && (
        <p className="text-[10px] text-white/40">
          Último cambio publicado: v{pending.version}
          {pending.release?.published_at ? ` · ${new Date(pending.release.published_at).toLocaleString()}` : ''}
        </p>
      )}
    </form>
  );
}

export default function AdminView({ onBack, onNavigate }) {
  const [session, setSession] = useState(null);
  const [checking, setChecking] = useState(true);
  const [advanced, setAdvanced] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [entityKey, setEntityKey] = useState('pokemon');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({});
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(null);
  const [publishedVersion, setPublishedVersion] = useState(null);
  const [version, setVersion] = useState('');
  const [description, setDescription] = useState('');

  const loadPending = async (manifestInfo = publishedVersion) => {
    const data = await adminFetch('/admin/pending');
    setPending(data);
    setVersion((current) => current || manifestInfo?.versionName || APP_VERSION || data.version || '');
    return data;
  };

  // La sesión vive en sessionStorage. La versión corresponde a esta instalación,
  // no al último release público de GitHub (que puede ser anterior al APK local).
  useEffect(() => {
    let alive = true;
    (async () => {
      const installedVersionPromise = getNativeInfo().catch(() => null);
      try {
        const me = await getAdminSession();
        if (!alive) return;
        setSession(me);
        setChecking(false);
        if (me) {
          enterAdminMode().catch((error) => setStatus(`No se pudieron cargar los cambios pendientes: ${error.message}`));
          loadPending().catch((error) => setStatus(`No se pudo cargar el estado de publicación: ${error.message}`));
        }
        installedVersionPromise.then((installedInfo) => {
          if (!alive) return;
          setPublishedVersion({
            versionName: installedInfo?.versionName || APP_VERSION,
            versionCode: installedInfo?.versionCode ?? null,
            nativeVersionCode: installedInfo?.versionCode ?? null,
          });
        });
      } catch {
        // Sin sesión previa se muestra el formulario de acceso.
      } finally {
        if (alive) setChecking(false);
      }
    })();
    return () => { alive = false; };
  }, []);

  const entity = ENTITIES[entityKey];
  const rows = useMemo(() => {
    try { return entity?.list?.() || []; } catch { return []; }
  }, [entity]);

  const results = useMemo(() => {
    const q = normalize(query);
    if (!q || !entity) return rows;
    return rows.filter((row) => normalize(`${entity.idOf(row)} ${entity.titleOf(row)}`).includes(q));
  }, [rows, query, entity]);

  const doLogin = async (event) => {
    event.preventDefault();
    setBusy(true);
    setStatus('');
    try {
      await login(email, password);
      const me = await getAdminSession();
      setSession(me);
      enterAdminMode().catch((error) => setStatus(`No se pudieron cargar los cambios pendientes: ${error.message}`));
      try { await loadPending(publishedVersion); setStatus(''); }
      catch (error) { setStatus(`No se pudo cargar el estado de publicación: ${error.message}`); }
    } catch (error) {
      setStatus(`Error: ${error.message}`);
    } finally {
      setBusy(false);
    }
  };

  const selectRow = (row) => {
    setSelected(row);
    const next = {};
    for (const field of entity.fields) next[field.key] = field.from ? field.from(row) : row[field.key];
    setForm(next);
    setStatus('');
  };

  const changeEntity = (key) => {
    setEntityKey(key);
    setSelected(null);
    setForm({});
    setQuery('');
    setStatus('');
  };

  const save = async (event) => {
    event.preventDefault();
    if (!selected) return;
    setBusy(true);
    setStatus('');
    try {
      const patch = {};
      for (const field of entity.fields) {
        if (!(field.key in form)) continue;
        let value = form[field.key];
        if (field.to) value = field.to(value);
        else if (field.type === 'number') value = value === '' ? null : Number(value);
        else if (value === '') value = null;
        if (field.key.startsWith('stats.')) {
          patch.stats = patch.stats || {};
          patch.stats[field.key.slice(6)] = value;
        } else {
          patch[field.key] = value;
        }
      }
      // Los campos vacíos se omiten para no borrar datos al guardar.
      const clean = Object.fromEntries(
        Object.entries(patch).filter(([, value]) => value !== null && value !== '')
      );
      if (clean.stats) {
        clean.stats = Object.fromEntries(Object.entries(clean.stats).filter(([, v]) => v !== null));
        if (!Object.keys(clean.stats).length) delete clean.stats;
      }
      await adminFetch(`/admin/${entity.endpoint}/${encodeURIComponent(entity.idOf(selected))}`, {
        method: 'PATCH',
        body: clean,
      });
      await refreshDatasetsAfterEdit(entity.refresh, { draft: true });
      await loadPending();
      const updated = entity.list().find((row) => String(entity.idOf(row)) === String(entity.idOf(selected)));
      if (updated) selectRow(updated);
      setStatus('Cambio guardado como pendiente. Súbelo desde el panel.');
    } catch (error) {
      setStatus(`Error al guardar: ${error.message}`);
    } finally {
      setBusy(false);
    }
  };

  const publish = async (event) => {
    event?.preventDefault();
    setBusy(true);
    setStatus('');
    try {
      const result = await adminFetch('/admin/publish', {
        method: 'POST',
        body: {
          version: (publishedVersion?.versionName || version || APP_VERSION || pending?.version || '').trim() || undefined,
          description: description || null,
        },
      });
      setDescription('');
      setVersion('');
      await loadPending(publishedVersion);
      await refreshDatasetsAfterEdit(undefined, { draft: true });
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('reloadex:content-updated', {
          detail: { version: result.release?.version, release: result.release, silent: true },
        }));
      }
      setStatus(`Cambios publicados en v${result.release?.version || ''}.`);
    } catch (error) {
      setStatus(`Error al publicar: ${error.message}`);
    } finally {
      setBusy(false);
    }
  };

  const discard = async () => {
    setBusy(true);
    setStatus('');
    try {
      await adminFetch('/admin/pending', { method: 'DELETE' });
      setVersion('');
      await loadPending(publishedVersion);
      await refreshDatasetsAfterEdit(undefined, { draft: true });
      setStatus('Cambios pendientes descartados.');
    } catch (error) {
      setStatus(`Error al descartar: ${error.message}`);
    } finally {
      setBusy(false);
    }
  };

  const doLogout = () => {
    logout();
    setSession(null);
    setSelected(null);
    setAdvanced(false);
    setStatus('');
    setPending(null);
  };

  return (
    <div className="min-h-screen app-screen safe-bottom">
      <div className="container mx-auto max-w-3xl px-4 pb-10" style={safeTop(24)}>
        <div className="mb-5 grid grid-cols-[40px_1fr_40px] items-center gap-2">
          <button type="button" onClick={onBack} className="glass-effect flex h-10 w-10 items-center justify-center text-white" aria-label="Volver">
            <ArrowLeft size={18} />
          </button>
          <h1 className="text-center text-2xl font-bold tracking-[0.12em] text-white">Administración</h1>
          <div className="flex h-10 w-10 items-center justify-center text-[#d8b4fe]">
            <ShieldCheck size={20} />
          </div>
        </div>

        {checking ? (
          <p className="py-8 text-center text-xs text-white/50">Comprobando sesión…</p>
        ) : !session ? (
          <form onSubmit={doLogin} className="glass-effect space-y-4 p-5">
            <p className="text-sm text-white/70">Acceso protegido con contraseña. Solo usuarios con rol admin.</p>
            <div className="space-y-1">
              <label htmlFor="admin-email" className="block text-[11px] font-bold uppercase tracking-[0.12em] text-white/55">Correo</label>
              <input id="admin-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                className="glass-effect w-full px-3 py-2 text-sm text-white focus:outline-none" />
            </div>
            <div className="space-y-1">
              <label htmlFor="admin-password" className="block text-[11px] font-bold uppercase tracking-[0.12em] text-white/55">Contraseña</label>
              <input id="admin-password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
                className="glass-effect w-full px-3 py-2 text-sm text-white focus:outline-none" />
            </div>
            <button type="submit" disabled={busy} className="pill cyber-panel--interactive w-full !py-2 text-sm font-bold text-white disabled:opacity-50">
              {busy ? 'Entrando…' : 'Entrar'}
            </button>
            {status && <p className="text-xs text-white/70">{status}</p>}
          </form>
        ) : !advanced ? (
          <div className="glass-effect space-y-4 p-5">
            <p className="text-sm font-bold text-white">Modo edición activo</p>
            <p className="text-sm leading-6 text-white/70">
              La aplicación se ve igual que siempre, pero con un lápiz junto a los campos que se pueden cambiar.
              Entra en la Pokédex, abre cualquier Pokémon y edita su nombre, tipos, descripción, estadísticas o
              la pestaña Área (zonas de captura, intercambios y notas).
            </p>
            <PublishPanel
              pending={pending} manifestVersion={publishedVersion} version={version}
              description={description} busy={busy}
              onDescription={setDescription} onPublish={publish} onDiscard={discard}
            />
            <MapLocationAdmin onStatus={setStatus} />
            <button type="button" onClick={() => { setEntityKey('conquests'); setSelected(null); setAdvanced(true); setStatus(''); }}
              className="pill cyber-panel--interactive flex w-full items-center justify-center gap-2 !py-2 text-sm font-bold text-white">
              <ListChecks size={16} /> Administrar reglas de Conquistas
            </button>
            <button type="button" onClick={() => onNavigate?.('pokedex')}
              className="pill cyber-panel--interactive flex w-full items-center justify-center gap-2 !py-2 text-sm font-bold text-white">
              <Pencil size={16} /> Abrir Pokédex y editar
            </button>
            <button type="button" onClick={() => setAdvanced(true)}
              className="pill flex w-full items-center justify-center gap-2 !py-2 text-sm font-semibold text-white/70">
              <Search size={16} /> Editar habilidades, movimientos, objetos y misiones
            </button>
            <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-4">
              <p className="text-xs text-white/50">
                v{publishedVersion?.versionName || version || APP_VERSION || pending?.version || '—'} · sesión: {session.id}
              </p>
              <button type="button" onClick={doLogout} className="flex items-center gap-1.5 text-xs text-white/70">
                <LogOut size={14} /> Salir
              </button>
            </div>
            {status && <p className="text-xs text-white/70">{status}</p>}
          </div>
        ) : (
          <>
            <button type="button" onClick={() => setAdvanced(false)}
              className="mb-3 flex items-center gap-1.5 text-xs text-[#d8b4fe]">
              <ArrowLeft size={14} /> Volver al modo fichas
            </button>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(ENTITIES).map(([key, value]) => (
                  <button key={key} type="button" onClick={() => changeEntity(key)}
                    className={`pill flex items-center gap-1.5 !px-3 !py-1.5 !tracking-normal text-xs ${entityKey === key ? '!text-[#facc15]' : 'text-white/60'}`}>
                    {value.label}
                  </button>
                ))}
              </div>
              <button type="button" onClick={doLogout} className="glass-effect flex items-center gap-1.5 px-3 py-1.5 text-xs text-white/70">
                <LogOut size={14} /> Salir
              </button>
            </div>

            <PublishPanel
              pending={pending} manifestVersion={publishedVersion} version={version}
              description={description} busy={busy}
              onDescription={setDescription} onPublish={publish} onDiscard={discard}
            />

            {entityKey === 'conquests' ? <ConquestRulesAdmin onStatus={setStatus} /> : <>
            <div className="mb-3 flex items-center gap-2">
              <label className="glass-effect flex min-w-0 flex-1 items-center gap-2 px-3 py-2">
                <Search size={16} className="shrink-0 text-white/50" aria-hidden="true" />
                <input value={query} onChange={(e) => setQuery(e.target.value)}
                  placeholder={`Buscar ${entity.label.toLowerCase()} por nombre o ID`}
                  className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder:text-white/40 focus:outline-none" />
              </label>
            </div>
            <p className="mb-2 text-[10px] uppercase tracking-[0.1em] text-white/40">
              Mostrando {results.length} de {rows.length} {entity.label.toLowerCase()}
            </p>

            <div className="mb-4 grid max-h-72 gap-1.5 overflow-y-auto">
              {results.map((row) => (
                <button key={entity.idOf(row)} type="button" onClick={() => selectRow(row)}
                  className={`glass-effect flex items-center justify-between gap-2 px-3 py-2 text-left text-xs ${String(selected && entity.idOf(selected)) === String(entity.idOf(row)) ? '!text-[#facc15]' : 'text-white/85'}`}>
                  <span className="flex min-w-0 items-center gap-2">
                    {entityKey === 'pokemon' && (
                      <img src={spriteUrl(row.id)} alt="" className="h-7 w-7 shrink-0 object-contain" />
                    )}
                    <span className="truncate">{entity.titleOf(row)}</span>
                  </span>
                  <span className="shrink-0 font-mono text-white/45">#{entity.idOf(row)}</span>
                </button>
              ))}
              {!results.length && <p className="px-2 py-4 text-center text-xs text-white/50">Sin resultados.</p>}
            </div>

            {selected && (
              <form onSubmit={save} className="space-y-4">
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#d8b4fe]">
                  Editando: {entity.titleOf(selected)}
                </p>
                {entityKey === 'pokemon' && (
                  <div className="glass-effect flex items-center gap-3 p-3">
                    <img src={spriteUrl(selected.id)} alt="" className="h-12 w-12 shrink-0 object-contain" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-white">{selected.displayName || selected.name}</p>
                      <p className="mt-1 truncate text-[10px] uppercase tracking-[0.1em] text-white/50">
                        {(selected.types || []).map(typeName).join(' · ')}
                      </p>
                    </div>
                  </div>
                )}
                {entity.fields.map((field) => (
                  <Field key={field.key} field={field} value={form[field.key]}
                    onChange={(key, value) => setForm((prev) => ({ ...prev, [key]: value }))} />
                ))}
                <button type="submit" disabled={busy} className="pill cyber-panel--interactive flex w-full items-center justify-center gap-2 !py-2 text-sm font-bold text-white disabled:opacity-50">
                  <Check size={16} /> {busy ? 'Guardando…' : 'Guardar cambios'}
                </button>
              </form>
            )}
            </>}

            {status && <p className={`mt-4 text-xs ${status.startsWith('Error') ? 'text-red-300' : 'text-emerald-300'}`}>{status}</p>}
          </>
        )}
      </div>
    </div>
  );
}
