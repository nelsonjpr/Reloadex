// =============================================================
// Reloadex — rareza de encuentros salvajes
// =============================================================
// El GML de AparicionSalvajes decide la especie con `Valor = random(1000)`.
// Cada bloque `if (Valor ...)` ocupa una franja; `weight` es la anchura de esa
// franja (1–1000). Por eso la probabilidad real es weight / 1000.
//
// Los encuentros marcados como "super raro" en el juego no usan franja: se
// sortean dentro de un pool aparte (Colonia). Se muestran como rareza máxima y
// sin porcentaje para no inventar una probabilidad que el juego no da.

export const RARITY_LEVELS = {
  comun: { key: 'comun', label: 'Común', color: '#4ade80', rank: 1 },
  frecuente: { key: 'frecuente', label: 'Frecuente', color: '#38bdf8', rank: 2 },
  'poco-comun': { key: 'poco-comun', label: 'Poco común', color: '#fbbf24', rank: 3 },
  raro: { key: 'raro', label: 'Raro', color: '#fb923c', rank: 4 },
  'muy-raro': { key: 'muy-raro', label: 'Muy raro', color: '#f472b6', rank: 5 },
  'super-raro': { key: 'super-raro', label: 'Super raro', color: '#a78bfa', rank: 6 },
};

const isSuperRare = (detail) => /super\s*raro/i.test(String(detail || ''));

/** Rareza deducida de la franja real del encuentro (no inventa datos). */
export function encounterRarity(weight, detail) {
  if (isSuperRare(detail)) return RARITY_LEVELS['super-raro'];
  const value = Number(weight);
  if (!Number.isFinite(value) || value <= 0) return null;
  // La franja se mide sobre 1000, así que 100 ya es un 10 % por encuentro.
  if (value >= 100) return RARITY_LEVELS.comun;
  if (value >= 50) return RARITY_LEVELS.frecuente;
  if (value >= 25) return RARITY_LEVELS['poco-comun'];
  if (value >= 10) return RARITY_LEVELS.raro;
  return RARITY_LEVELS['muy-raro'];
}

/** Probabilidad aproximada por encuentro: franja / 1000. */
export function encounterChance(weight) {
  const value = Number(weight);
  if (!Number.isFinite(value) || value <= 0) return '';
  // 150 -> 15 %, 50 -> 5 %, 2.5 -> 2,5 %, 0.1 -> 0,1 %.
  const text = Number((value / 10).toFixed(2)).toString();
  return `${text.replace('.', ',')}%`;
}
