// Cálculo de estadísticas por nivel usando las fórmulas REALES de Pokémon
// Reloaded, extraídas del GML del juego (scripts/game-scripts-extra):
//   PSPokemon / ATPokemon / DEFPokemon / ATSpPokemon / DEFSpPokemon / ShowStatVel
// El juego usa dígitos IV 0-9 y un dígito de naturaleza 0-9 (el GML le suma 1:
// ntv = dígito + 1). Con IV 9 y dígito 0 el multiplicador es exactamente 1,0:
// es el perfil "IV máximo, naturaleza neutral" que usa la Pokédex.
export const STAT_KEYS = ['hp', 'attack', 'defense', 'spAttack', 'spDefense', 'speed'];

export const STAT_LABELS = {
  hp: 'PS',
  attack: 'Ataque',
  defense: 'Defensa',
  spAttack: 'At. Esp.',
  spDefense: 'Def. Esp.',
  speed: 'Velocidad',
};

export const defaultTraining = () => Object.fromEntries(STAT_KEYS.map(key => [key, { iv: 9, ntv: 1 }]));
export const normalizeTraining = (training) => Object.fromEntries(STAT_KEYS.map(key => {
  const clamp = (n, min, max, fallback) => Number.isFinite(Number(n)) && n != null ? Math.min(max, Math.max(min, Math.round(Number(n)))) : fallback;
  return [key, { iv: clamp(training?.[key]?.iv, 0, 9, 9), ntv: clamp(training?.[key]?.ntv, 1, 10, 1) }];
}));

const clampLevel = (level) => {
  const n = Number(level);
  if (!Number.isFinite(n)) return 50;
  return Math.min(100, Math.max(1, Math.round(n)));
};

const gameStat = (base, level, isHp, iv, ntv) => {
  const nv = clampLevel(level);
  if (isHp) {
    let ps = 10 + (nv / 100) * (2 * base + ((ntv - 1) * 31) / 9 + (iv * 63) / 9 + 100);
    if (nv > 100) ps += (nv - 100) * ps * 0.2;
    return Math.floor(ps);
  }
  const value = (0.9 + ((ntv - 1 + iv) / 90))
    * (5 + (nv / 100) * (base * 2 + (iv * 31) / 9 + ((ntv - 1) * 63) / 9));
  return Math.floor(value);
};

export const calculateStats = (pokemon, level = 50, training = null) => {
  const profile = normalizeTraining(training);
  const base = pokemon?.stats || {};
  const out = {};
  for (const key of STAT_KEYS) {
    out[key] = gameStat(Number(base[key]) || 0, level, key === 'hp', profile[key].iv, profile[key].ntv);
  }
  return out;
};

export const statsTotal = (stats) => STAT_KEYS.reduce(
  (sum, key) => sum + (Number(stats?.[key]) || 0),
  0,
);
