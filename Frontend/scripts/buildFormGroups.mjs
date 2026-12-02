// Genera los grupos reales de formas de Pokémon Reloaded.
// Fuentes (todas del juego, no de Wikipedia ni estimaciones):
//   - NumeroPokemonEspecial: agrupación canónica de IDs por especie.
//   - PaginasInfoPokemonDex: páginas de formas de la Pokédex del juego.
//   - NameEspecialPokemon + txt_menu/txt_battle: nombres en español.
//   - CambioObjectForma / CambioForma:条件 reales de cambio (objeto, PS, nivel...).
// Salida: src/data/formGroups.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeFile } from './decodeReloaded.mjs';
import { numeroPokemonEspecial } from './dexTextMap.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EXTRA = path.join(HERE, 'game-scripts-extra');
const INDEX = path.join(HERE, '..', 'src', 'data', 'pokemonIndex.json');
const RELOADEX = path.join(HERE, '..', 'src', 'data', 'reloadex.json');
const OUT = path.join(HERE, '..', 'src', 'data', 'formGroups.json');
const GAME_TEXT = 'D:/Juegos/Reloaded/data/text';
const MENU = decodeFile(`${GAME_TEXT}/es/txt_menu.dll`);
const BATTLE = decodeFile(`${GAME_TEXT}/es/txt_battle.dll`);
const ITEMS = decodeFile(`${GAME_TEXT}/es/txt_obj.dll`);
const ATTACKS = decodeFile(`${GAME_TEXT}/es/txt_attack.dll`);

const read = (name) => fs.readFileSync(path.join(EXTRA, `${name}.gml.txt`), 'utf8');
const line = (arr, n) => String(arr[Number(n) - 1] || '').replace(/^#/, '').trim();
const itemName = (n) => line(ITEMS, n) || `Objeto ${n}`;
const attackName = (n) => line(ATTACKS, n) || `Ataque ${n}`;
const typeName = (n) => (Number(n) === 19 ? line(BATTLE, 297) : line(BATTLE, Number(n) + 4)) || 'Desconocido';

// ---------- intérprete mínimo de las reglas `if(...)return(...)` del GML ----------
const closeAt = (src, open, a, b) => {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === a) depth++;
    else if (src[i] === b) { depth--; if (!depth) return i; }
  }
  return -1;
};

function parseRules(src) {
  const rules = [];
  const walk = (text, prefix) => {
    let i = 0;
    while (i < text.length) {
      if (text.startsWith('if(', i)) {
        const end = closeAt(text, i + 2, '(', ')');
        const cond = text.slice(i + 3, end);
        let j = end + 1;
        while (/\s/.test(text[j] || '')) j++;
        if (text[j] === '{') {
          const close = closeAt(text, j, '{', '}');
          walk(text.slice(j + 1, close), [...prefix, cond]);
          i = close + 1;
          continue;
        }
        if (text.startsWith('return(', j)) {
          const rend = closeAt(text, j + 6, '(', ')');
          rules.push({ conds: [...prefix, cond], expr: text.slice(j + 7, rend) });
          i = rend + 1;
          continue;
        }
        i = j;
        continue;
      }
      if (text.startsWith('return(', i)) {
        const end = closeAt(text, i + 6, '(', ')');
        rules.push({ conds: prefix, expr: text.slice(i + 7, end) });
        i = end + 1;
        continue;
      }
      i++;
    }
  };
  walk(src, []);
  return rules;
}

const cmp = /^([A-Za-z_][\w.]*)\s*(>=|<=|>|<|=)\s*(\d+)$/;
function matchCond(cond, env) {
  const alt = cond.replace(/^\(|\)$/g, '').split('||');
  return alt.some((branch) => branch.split('&&').every((part) => {
    const m = part.trim().replace(/^\(|\)$/g, '').match(cmp);
    if (!m || !(m[1] in env)) return false;
    const a = Number(env[m[1]]);
    const b = Number(m[3]);
    if (m[2] === '=') return a === b;
    if (m[2] === '>') return a > b;
    if (m[2] === '<') return a < b;
    if (m[2] === '>=') return a >= b;
    return a <= b;
  }));
}
const runRules = (rules, env) => {
  for (const rule of rules) {
    if (rule.conds.every((c) => matchCond(c, env))) return rule.expr.trim();
  }
  return null;
};
const evalExpr = (expr, env) => {
  const e = String(expr || '').trim().replace(/^\(|\)$/g, '');
  if (/^-?\d+$/.test(e)) return Number(e);
  try {
    const fn = new Function(...Object.keys(env), `"use strict";return (${e});`);
    const value = fn(...Object.values(env));
    return Number.isFinite(value) ? value : null;
  } catch { return null; }
};

const pagesRules = parseRules(read('PaginasInfoPokemonDex'));
// Solo la rama `pag>0` enumera las páginas de formas; la rama `pag=false`
// devuelve el número de páginas y no debe confundirse con una forma.
const formPageRules = pagesRules.filter(
  (r) => r.conds.some((c) => /\bPK\b/.test(c)) && r.conds[0] === 'pag>0',
);
const typeRules = parseRules(read('TypeAPokemon'));

// Se evalúan todas las páginas posibles porque el GML usa tanto `pag=2`
// como rangos `pag>=2 && pag<=18` (Arceus, Silvally, Vivillon...).
const formPages = new Map();
const bases = new Set();
for (const rule of formPageRules) {
  const m = rule.conds.map((c) => c.match(/\bPK\s*=\s*(\d+)/)).find(Boolean);
  if (m) bases.add(Number(m[1]));
}
for (const base of bases) {
  const rules = formPageRules.filter((r) => r.conds.some((c) => new RegExp(`\\bPK\\s*=\\s*${base}\\b`).test(c)));
  const seen = new Set();
  for (let pag = 2; pag <= 64; pag++) {
    const expr = runRules(rules, { PK: base, pag });
    if (!expr) continue;
    const to = evalExpr(expr, { PK: base, pag });
    if (to != null && to > 0 && !seen.has(to)) {
      seen.add(to);
      if (!formPages.has(base)) formPages.set(base, []);
      formPages.get(base).push({ pag, id: to });
    }
  }
}
for (const list of formPages.values()) list.sort((a, b) => a.pag - b.pag);

// ---------- nombres reales de formas ----------
const specialLabels = new Map();
const dynamicLabelIds = new Set();
for (const rule of parseRules(read('NameEspecialPokemon'))) {
  const expr = rule.expr;
  const staticMatch = expr.match(/^ex\(9868,(\d+)\)$/);
  if (!staticMatch) {
    if (expr.startsWith('ex(9876,ex(9868,1723')) {
      for (const cond of rule.conds) {
        const eq = cond.match(/argument0=(\d+)/);
        if (eq) dynamicLabelIds.add(Number(eq[1]));
        const range = cond.match(/argument0>=(\d+)\s*&&\s*argument0<=(\d+)/);
        if (range) for (let id = Number(range[1]); id <= Number(range[2]); id++) dynamicLabelIds.add(id);
      }
    }
    continue;
  }
  const text = line(MENU, staticMatch[1]);
  if (!text) continue;
  for (const cond of rule.conds) {
    const eq = cond.match(/argument0=(\d+)/);
    if (eq) specialLabels.set(Number(eq[1]), text);
    const range = cond.match(/argument0>=(\d+)\s*&&\s*argument0<=(\d+)/);
    if (range) for (let id = Number(range[1]); id <= Number(range[2]); id++) specialLabels.set(id, text);
  }
}

const labelFor = (id, baseName) => {
  if (specialLabels.has(id)) return specialLabels.get(id);
  if (dynamicLabelIds.has(id)) {
    const t = evalExpr(runRules(typeRules, { argument0: id }), { argument0: id });
    return `${baseName} ${typeName(t || 0)}`;
  }
  return null;
};

// ---------- condiciones reales de cambio ----------
const methods = new Map();
const addMethod = (id, text) => {
  if (!text) return;
  if (!methods.has(id)) methods.set(id, new Set());
  methods.get(id).add(text);
};

// Objetos que cambian la forma (Arceus, Silvally y susequivalent shiny).
const itemSwitchSrc = read('CambioObjectForma');
for (const m of itemSwitchSrc.matchAll(/if\(OB=(\d+)\)global\.pkmn1\[POS\]=(\d+)/g)) {
  addMethod(Number(m[2]), `Con ${itemName(Number(m[1]))}`);
}
for (const base of [493, 1493, 957]) {
  const offset = base === 1493 ? 1000 : 0;
  for (let ob = 92; ob <= 108; ob++) addMethod(701 + ob - 92 + offset, `Con ${itemName(ob)}`);
  addMethod(807 + offset, `Con ${itemName(410)}`);
  addMethod(700 + offset, 'Sin objeto');
}

// Cambios dinámicos (PS, nivel, objeto equipado, movimiento o medalla).
const changeSrc = read('CambioForma');
const changeBlocks = [...changeSrc.matchAll(/if\(argument1=(\d+)\)\{/g)].map((m, i, all) => ({
  id: Number(m[1]),
  src: changeSrc.slice(m.index, all[i + 1]?.index ?? changeSrc.length),
}));
for (const { src } of changeBlocks) {
  const targets = [...src.matchAll(/\bPOKE=(\d+)/g)].map((m) => Number(m[1]));
  const conditions = [];
  const held = [...src.matchAll(/global\.objpoke1\[ACTUAL\]=(\d+)/g)].map((m) => Number(m[1]));
  for (const ob of held) conditions.push(`Con ${itemName(ob)}`);
  if (/global\.PS_1\[ACTUAL\]\*2<global\.MAX_PS_1\[ACTUAL\]/.test(src)) conditions.push('Con menos de la mitad de PS');
  if (/global\.PS_1\[ACTUAL\]<global\.MAX_PS_1\[ACTUAL\]\/4/.test(src)) conditions.push('Con menos de un cuarto de PS');
  const level = src.match(/global\.indexnivel\[ACTUAL\]>=(\d+)/);
  if (level) conditions.push(`Nivel ${level[1]} o más`);
  const move = src.match(/global\.attack1\[ACTUAL,[1-4]\]=(\d+)/);
  if (move) conditions.push(`Con ${attackName(Number(move[1]))}`);
  if (/MEDALLA_STAR\[7\]/.test(src)) conditions.push('Con la medalla necesaria');
  for (const id of targets) for (const c of conditions) addMethod(id, c);
}

// Métodos que el juego ya registra en las evoluciones de la ficha.
const reloadex = JSON.parse(fs.readFileSync(RELOADEX, 'utf8'));
for (const p of Object.values(reloadex)) {
  for (const e of p.evolutions || []) {
    if (e.method && Number(e.id) < 100000) addMethod(Number(e.id), e.method);
  }
}

// Algunos cambios de forma solo ocurren con un objeto identificable en el GML.
const heldItemForms = new Map([
  [821, 442], [249, null], [822, 443], [483, null],
  [2158, 657], [2162, null], [2159, 656], [2163, null],
  [881, 451], [382, null], [882, 450], [383, null],
]);
for (const [id, ob] of heldItemForms) if (ob) addMethod(id, `Con ${itemName(ob)}`);

// CambioForma agrupa varias operaciones en un mismo bloque: la extracción por
// regex puede mezclar objetos que cambian forma con el ajuste de habilidad al
// llevar la Tabla Prohibida (objeto 108). Fijamos los métodos confirmados en
// el GML extraído de 1.9.2.2; la 1.9.3 no incluye GML editable. La Tabla
// Prohibida sí cambia a Arceus Descon.
methods.set(821, new Set([`Con ${itemName(442)}`]));
methods.set(822, new Set([`Con ${itemName(443)}`]));
methods.set(881, new Set([`Con ${itemName(451)}`]));
methods.set(882, new Set([`Con ${itemName(450)}`]));
methods.set(717, new Set([`Con ${itemName(108)}`]));
// El GML de 1.9.2.2 confirma los objetos oxidados y el cambio de Cabeza de
// hierro (444) a los ataques característicos mientras están coronados.
methods.set(2162, new Set([
  `Con ${itemName(657)}; Cabeza de hierro pasa a Tajo supremo en combate`,
]));
methods.set(2163, new Set([
  `Con ${itemName(656)}; Cabeza de hierro pasa a Embate supremo en combate`,
]));

// ---------- construcción de grupos ----------
const index = JSON.parse(fs.readFileSync(INDEX, 'utf8'));
const byId = new Map(index.map((p) => [Number(p.id), p]));
const groups = new Map();
for (const p of index) {
  const id = Number(p.id);
  if (!Number.isFinite(id) || id <= 0 || id >= 100000) continue;
  const canonical = numeroPokemonEspecial(id);
  if (!canonical || canonical === id) continue;
  if (!groups.has(canonical)) groups.set(canonical, new Set());
  groups.get(canonical).add(id);
}
for (const [canonical, ids] of groups) {
  if (byId.has(canonical)) ids.add(canonical);
}

const output = {};
for (const [base, ids] of groups) {
  // La Pokédex del juego solo tiene varias páginas cuando son formas reales;
  // NumeroPokemonEspecial también agrupa some fases evolutivas, que no se
  // deben mostrar aquí como «formas».
  if (ids.size < 2 || !byId.has(base) || !formPages.has(base)) continue;
  const baseName = byId.get(base).displayName || byId.get(base).name;
  const ordered = [...ids].sort((a, b) => {
    if (a === base) return -1;
    if (b === base) return 1;
    const pa = formPages.get(base)?.find((x) => x.id === a)?.pag ?? 1000 + a;
    const pb = formPages.get(base)?.find((x) => x.id === b)?.pag ?? 1000 + b;
    return pa - pb;
  });
  const forms = ordered.map((id) => {
    const realLabel = labelFor(id, baseName);
    const methodSet = methods.get(id);
    return {
      id,
      name: id === base ? baseName : (realLabel || byId.get(id)?.displayName || byId.get(id)?.name || baseName),
      label: id === base ? 'Forma base' : realLabel,
      method: id === base ? null : (methodSet ? [...methodSet].join(' / ') : null),
    };
  });
  output[String(base)] = forms;
}

fs.writeFileSync(OUT, JSON.stringify(output, null, 2) + '\n');
console.log(`formGroups: ${Object.keys(output).length} grupos, ${Object.values(output).reduce((n, f) => n + f.length, 0)} formas`);
