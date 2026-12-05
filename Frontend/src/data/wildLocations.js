// =============================================================
// Reloadex: una ficha de captura por zona y método
// =============================================================
// El GML del juego registra por separado el encuentro normal y el
// "super raro" de la misma zona (y a veces el mismo encuentro para Día y
// Noche). En la ficha eso se ve como la misma ubicación repetida.
//
// Regla acordada: dejar una sola entrada por zona + método y, si en esa
// zona hay un encuentro raro / muy raro / super raro, conservar ese para
// que el jugador sepa si merece la pena usar Colonia. Los horarios Día y
// Noche del mismo encuentro se unifican en "Día y noche".

const RARITY_RANK = (detail) => {
  const value = String(detail || '').toLowerCase();
  if (value.includes('super raro')) return 3;
  if (value.includes('muy raro')) return 2;
  if (/·\s*raro\s*$/.test(value)) return 1;
  return 0;
};

const baseMethod = (detail) => String(detail || '').split('·')[0].trim();

const parseLevel = (level) => {
  const match = /^(\d+)\s*-\s*(\d+)$/.exec(String(level || '').trim());
  return match ? { min: Number(match[1]), max: Number(match[2]) } : null;
};

const mergeWhens = (whens) => {
  const values = [...new Set(whens.map((when) => String(when || '').trim()).filter(Boolean))];
  if (!values.length) return '';
  if (values.includes('Día y noche')) return 'Día y noche';
  if (values.includes('Día') && values.includes('Noche')) return 'Día y noche';
  return values.join(' · ');
};

const mergeLevels = (entries) => {
  const levels = entries.map((entry) => entry.level).filter(Boolean);
  if (levels.length <= 1) return levels[0] || '';
  if (levels.every((level) => level === levels[0])) return levels[0];
  const ranges = levels.map(parseLevel).filter(Boolean);
  if (!ranges.length) return levels[0];
  const min = Math.min(...ranges.map((range) => range.min));
  const max = Math.max(...ranges.map((range) => range.max));
  return `${min}-${max}`;
};

/**
 * Agrupa las capturas por zona y método. Dentro, se queda con la rareza más
 * alta (super raro > muy raro > raro > normal) y fusiona los horarios.
 */
export function dedupeWildLocations(items) {
  const groups = new Map();
  for (const item of items) {
    const key = `${String(item.zone || '').trim().toLowerCase()}|${baseMethod(item.detail).toLowerCase()}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }

  const result = [];
  for (const group of groups.values()) {
    const best = Math.max(...group.map((item) => RARITY_RANK(item.detail)));
    const kept = group.filter((item) => RARITY_RANK(item.detail) === best);
    const weights = kept
      .map((item) => Number(item.weight))
      .filter((value) => Number.isFinite(value) && value > 0);
    result.push({
      ...kept[0],
      when: mergeWhens(kept.map((item) => item.when)),
      level: mergeLevels(kept),
      // La franja puede variar entre día y noche; se conserva la mayor para no
      // infravalorar la probabilidad real del encuentro. Los encuentros sin
      // franja (super raro) conservan weight:null y su etiqueta en `detail`.
      weight: weights.length ? Math.max(...weights) : null,
    });
  }
  return result;
}
