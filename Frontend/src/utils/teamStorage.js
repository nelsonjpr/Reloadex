// Persistencia de equipos por dispositivo. En la APK usa Capacitor Preferences
// (SharedPreferences nativo: sobrevive a actualizaciones de la WebView y no
// depende de la red). En navegador/PWA usa localStorage como fallback.

import { getItem, removeItem, setItem } from './deviceStorage';
import { normalizeTraining } from './pokemonStats';

const TEAMS_KEY = 'reloadex:teams:v1';
const LEGACY_KEY = 'pokemonTeam';
const SLOTS = 6;

// Se define aquí (sin importar datasets) porque este módulo se carga en el boot,
// antes de que la app hidrate learnsets/moveCatalog.
export const MAX_MOVES = 4;

const normalizeMoveIds = (value) => {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const result = [];
  for (const raw of value) {
    const id = Number(raw);
    if (!Number.isInteger(id) || id < 1 || seen.has(id)) continue;
    seen.add(id);
    result.push(id);
    if (result.length === MAX_MOVES) break;
  }
  return result;
};

let current = null;

const clampLevel = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return 50;
  return Math.min(100, Math.max(1, Math.round(n)));
};

export const createSlot = (pokemon, overrides = {}) => (
  pokemon
    ? {
      id: Number(pokemon.id),
      name: String(pokemon.name || ''),
      level: clampLevel(overrides.level ?? 50),
      shiny: Boolean(overrides.shiny),
      ability: overrides.ability || null,
      item: overrides.item || null,
      moves: normalizeMoveIds(overrides.moves),
      training: normalizeTraining(overrides.training),
    }
    : null
);

const normalizeSlot = (slot) => {
  if (!slot || !Number(slot.id)) return null;
  return {
    id: Number(slot.id),
    name: String(slot.name || ''),
    level: clampLevel(slot.level),
    shiny: Boolean(slot.shiny),
    ability: slot.ability || null,
    item: slot.item || null,
    moves: normalizeMoveIds(slot.moves),
    training: normalizeTraining(slot.training),
  };
};

export const createTeam = (number) => ({
  id: `equipo-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  name: `Equipo ${number}`,
  slots: Array(SLOTS).fill(null),
});

const normalizeTeam = (team, index) => ({
  id: String(team?.id || `equipo-${index + 1}`),
  name: String(team?.name || `Equipo ${index + 1}`),
  slots: Array.from({ length: SLOTS }, (_, slotIndex) => normalizeSlot(team?.slots?.[slotIndex])),
});

const defaultState = () => {
  const first = createTeam(1);
  return { activeId: first.id, teams: [first] };
};

/** Normaliza un estado venido de storage o de un archivo importado. */
export const normalizeState = (state) => {
  if (!state || !Array.isArray(state.teams) || !state.teams.length) return null;
  const teams = state.teams.map(normalizeTeam);
  const activeId = teams.some((team) => team.id === state.activeId)
    ? String(state.activeId)
    : teams[0].id;
  return { activeId, teams };
};

// Migra el formato antiguo: un array de hasta 6 IDs guardado en "pokemonTeam".
const migrateLegacy = async () => {
  const raw = await getItem(LEGACY_KEY);
  if (!raw) return null;
  try {
    const ids = JSON.parse(raw);
    if (!Array.isArray(ids)) return null;
    const team = createTeam(1);
    team.slots = Array.from({ length: SLOTS }, (_, i) => {
      const id = Number(ids[i]);
      return id ? createSlot({ id }) : null;
    });
    await removeItem(LEGACY_KEY);
    return { activeId: team.id, teams: [team] };
  } catch {
    return null;
  }
};

/** Lectura síncrona: el estado se hidrata en el boot, antes de montar React. */
export const loadTeams = () => current || defaultState();

/** Actualiza la memoria y persiste en el dispositivo sin bloquear la UI. */
export const saveTeams = (state) => {
  current = state;
  void setItem(TEAMS_KEY, JSON.stringify({
    version: 1,
    activeId: state.activeId,
    teams: state.teams,
  }));
  return true;
};

/** Se llama en el boot, antes de importar App.jsx. */
export async function hydrateTeams() {
  const raw = await getItem(TEAMS_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      const normalized = normalizeState(parsed);
      if (normalized) {
        current = normalized;
        return current;
      }
    } catch {
      // Datos corruptos: se intenta recuperar el formato anterior.
    }
  }
  current = (await migrateLegacy()) || defaultState();
  return current;
}
