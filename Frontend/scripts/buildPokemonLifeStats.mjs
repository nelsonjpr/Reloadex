import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const source = path.join(here, 'game-scripts-extra');
const read = (name) => fs.readFileSync(path.join(source, `${name}.gml.txt`), 'utf8');

// Evalúa el subconjunto de GML que usa el juego para estas tablas: condiciones,
// comparaciones y retornos numéricos. Las reglas se conservan en los .gml.txt.
const conditionMatches = (raw, argument0, PK = argument0) => {
  const js = raw.replace(/\b(argument0|PK)\b/g, (key) => key)
    .replace(/(?<![<>=!])=(?!=)/g, '===');
  return Boolean(Function('argument0', 'PK', 'ex', `return (${js});`)(argument0, PK, (n) => n === 7521 ? false : 0));
};

const expressionValue = (raw, argument0, ex) => {
  const js = raw.replace(/ex\((\d+),([^()]*(?:\([^()]*\)[^()]*)*)\)/g,
    (_all, script, arg) => `ex(${script},(${arg}))`)
    .replace(/(?<![<>=!])=(?!=)/g, '===');
  return Function('argument0', 'PK', 'ex', 'ceil', 'floor', 'abs', `return (${js});`)(argument0, argument0, ex, Math.ceil, Math.floor, Math.abs);
};

function rulesFor(gml) {
  const rules = [];
  let i = 0;
  while ((i = gml.indexOf('if(', i)) >= 0) {
    let depth = 1, j = i + 3;
    for (; j < gml.length && depth; j++) {
      if (gml[j] === '(') depth++;
      else if (gml[j] === ')') depth--;
    }
    if (depth) break;
    const condition = gml.slice(i + 3, j - 1);
    let k = j;
    while (/\s/.test(gml[k] || '')) k++;
    if (gml[k] === '{') {
      const end = gml.indexOf('}', k + 1);
      if (end < 0) break;
      const body = gml.slice(k + 1, end);
      const match = body.match(/return\((.*)\)\s*;/);
      if (match) rules.push({ condition, value: match[1] });
      i = end + 1;
    } else {
      const end = gml.indexOf(';', k);
      if (end < 0) break;
      const body = gml.slice(k, end);
      const match = body.match(/return\((.*)\)/);
      if (match) rules.push({ condition, value: match[1] });
      i = end + 1;
    }
  }
  return rules;
}

const specialRules = rulesFor(read('NumeroPokemonEspecial'));
const dexRules = rulesFor(read('GetOrdenDex'));
const egg1Rules = rulesFor(read('GrupoHuevo1'));
const egg2Rules = rulesFor(read('GrupoHuevo2'));
const growthRules = rulesFor(read('GetCrecimiento'));
const rarityRules = rulesFor(read('NumRareza'));
const offspringRules = rulesFor(read('MYSON'));
const hatchSource = read('HuevoTime');

const special = (id, depth = 0) => {
  if (depth > 4) return id;
  for (const { condition, value } of specialRules) {
    if (conditionMatches(condition, id)) {
      return expressionValue(value, id, (n, arg) => n === 8811 ? special(arg, depth + 1) : arg);
    }
  }
  return id;
};
const dex = (id) => {
  for (const { condition, value } of dexRules) {
    if (conditionMatches(condition, id)) return expressionValue(value, id, (_n, arg) => arg);
  }
  return 0;
};
const group = (rules, id) => {
  const pk = special(Math.abs(id));
  for (const { condition, value } of rules) {
    if (conditionMatches(condition, pk)) return Number(value.replace(/[()]/g, ''));
  }
  // GrupoHuevo1 usa Campo como grupo predeterminado; GrupoHuevo2 devuelve false.
  return rules === egg1Rules ? 7 : 0;
};
const ordinal = (id) => dex(special(id));
const evaluateTable = (rules, id, pk) => {
  for (const { condition, value } of rules) {
    if (conditionMatches(condition, id, pk)) {
      return expressionValue(value, id, (n, arg) => n === 8811 ? special(arg) : n === 7788 ? dex(arg) : arg);
    }
  }
  // Coincide con el valor de retorno al final de cada función del juego.
  return rules === rarityRules ? 1 : rules === growthRules ? 0 : null;
};
const offspring = (id) => {
  const normalized = special(id);
  for (const { condition, value } of offspringRules) {
    if (conditionMatches(condition, normalized)) {
      return Number(expressionValue(value, normalized, (_n, arg) => arg));
    }
  }
  return normalized;
};

const cycleRules = [];
let cycleIndex = 0;
while ((cycleIndex = hatchSource.indexOf('if(', cycleIndex)) >= 0) {
  let depth = 1, end = cycleIndex + 3;
  for (; end < hatchSource.length && depth; end++) {
    if (hatchSource[end] === '(') depth++;
    else if (hatchSource[end] === ')') depth--;
  }
  if (depth) break;
  const condition = hatchSource.slice(cycleIndex + 3, end - 1);
  const tail = hatchSource.slice(end).match(/^\s*\{\s*Ciclos=(\d+);\s*\}/);
  if (tail) cycleRules.push({ condition, cycles: Number(tail[1]) });
  cycleIndex = end;
}
const hatchSteps = (id) => {
  if (!id) return null;
  const pk = special(Math.abs(offspring(id)));
  let cycles = 20;
  for (const { condition, cycles: value } of cycleRules) {
    if (conditionMatches(condition, pk)) cycles = value;
  }
  return 255 * cycles;
};

const growthLabels = ['Normal', 'Rápido', 'Lento', 'Parabólico', 'Errático', 'Fluctuante'];
const eggs = ['Planta', 'Bicho', 'Volador', 'Humanoide', 'Mineral', 'Amorfo', 'Campo', 'Agua 1', 'Agua 2', 'Agua 3', 'Monstruo', 'Hada', 'Dragón', 'Legendario', 'No puede criar', 'Especial'];

const files = [path.join(root, 'src', 'data', 'reloadex.json'), path.resolve(root, '..', 'Backend', 'data', 'reloadex.json')];
for (const file of files) {
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const p of data) {
    const id = Number(p.id);
    const group1 = group(egg1Rules, id);
    const group2 = group(egg2Rules, id);
    const growthId = evaluateTable(growthRules, id, ordinal(id));
    const rarityId = id > 1000 && id <= 4000 ? special(id) : id;
    const captureRate = evaluateTable(rarityRules, rarityId, ordinal(id));
    p.eggGroups = [group1, group2].filter((n, i, a) => n > 0 && a.indexOf(n) === i).map((n) => eggs[n - 1] || `Grupo ${n}`);
    p.eggSteps = hatchSteps(id);
    p.growthRate = Number.isInteger(growthId) ? growthLabels[growthId] : null;
    p.captureRate = Number.isFinite(captureRate) ? captureRate : null;
  }
  fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
}
const frontendData = JSON.parse(fs.readFileSync(files[0], 'utf8'));
const compactLifeStats = Object.fromEntries(frontendData.map((p) => [p.id, {
  eggGroups: p.eggGroups,
  eggSteps: p.eggSteps,
  growthRate: p.growthRate,
  captureRate: p.captureRate,
}]));
fs.writeFileSync(path.join(root, 'src', 'data', 'gameLifeStats.json'), `${JSON.stringify(compactLifeStats)}\n`);
console.log(`Crianza, crecimiento y captura agregados a ${files.length} copias de reloadex.json`);
