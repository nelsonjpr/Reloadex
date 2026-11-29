#!/usr/bin/env node
/**
 * buildGuideData.mjs
 *
 * Convierte la cachá de la wiki de Pokémon Reloaded en `src/data/guide.json`.
 * La cachá se obtiene con la API de Fandom (action=parse&prop=wikitext) y se
 * guarda en `scripts/wiki-cache.json`; la app funciona 100% offline con el JSON
 * generado, sin depender de la web en tiempo de ejecución.
 */
import fs from 'node:fs';
import path from 'node:path';

const PROJECT = process.cwd();
const CACHE = path.join(PROJECT, 'scripts', 'wiki-cache.json');
const OUT = path.join(PROJECT, 'src', 'data', 'guide.json');

const raw = JSON.parse(fs.readFileSync(CACHE, 'utf8'));

const TYPE_ES = {
  normal: 'normal', fuego: 'fuego', agua: 'agua', planta: 'planta',
  electrico: 'electrico', eléctrico: 'electrico', hielo: 'hielo', lucha: 'lucha',
  veneno: 'veneno', tierra: 'tierra', volador: 'volador', psiquico: 'psiquico',
  psíquico: 'psiquico', bicho: 'bicho', roca: 'roca', fantasma: 'fantasma',
  dragon: 'dragon', dragón: 'dragon', siniestro: 'siniestro', acero: 'acero',
  hada: 'hada',
};

const slug = (s) => String(s)
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '') || 'seccion';

const clean = (value) => {
  let s = String(value || '');
  s = s.replace(/<br\s*\/?>/gi, '\n');
  s = s.replace(/\[\[(?:Archivo|File|Imagen|Image):[^\]]*\]\]/gi, '');
  s = s.replace(/\{\{\s*t\s*\|\s*([^}|]+?)\s*\}\}/gi, (_, t) => {
    const key = String(t).trim().toLowerCase();
    return `${TYPE_ES[key] || key} `;
  });
  s = s.replace(/\{\{[^{}]*\}\}/g, '');
  s = s.replace(/\[https?:\/\/[^\s\]]+(?:\||%7C)([^\]]+)\]/gi, '$1');
  s = s.replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2');
  s = s.replace(/\[\[([^\]]+)\]\]/g, '$1');
  s = s.replace(/<[^>]+>/g, '');
  s = s.replace(/'''''|'''|''/g, '');
  s = s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
  return s.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
};

// Acepta tanto `== Título ==` como `==Título==` (la wiki mezcla ambos estilos).
const headingRe = /^(={2,6})\s*(.+?)\s*={2,6}\s*$/;
const skipHeadings = /^(ver también|ver tambien|véase también|vease tambien|referencias|enlaces externos|ver mas|ver más)$/i;

const parseCell = (line) => {
  let s = line.replace(/^[!|]/, '');
  // Quita atributos de estilo previos al separador "|" de la celda.
  if (s.includes('|')) {
    const first = s.slice(0, s.indexOf('|'));
    if (/[=;]/.test(first) || /^\s*(style|class|align|width|colspan|rowspan|border|bgcolor)\s*=/i.test(first)) {
      s = s.slice(s.indexOf('|') + 1);
    }
  }
  return clean(s).replace(/\s*\*\s*/g, ' · ');
};

const tableRows = (lines) => {
  const rows = [];
  let current = [];
  let nested = 0;
  for (const line of lines) {
    if (/^\{\|/.test(line)) { nested++; continue; }
    if (/^\|\}/.test(line)) { nested = Math.max(0, nested - 1); continue; }
    if (nested > 0) continue;
    if (/^\|-/.test(line)) {
      if (current) rows.push(current);
      current = [];
      continue;
    }
    if (/^[!|]/.test(line) && current) {
      const parts = line.split(/\|\|/);
      for (const p of parts) {
        const text = parseCell(p.replace(/^[!|]/, '!'));
        if (text) current.push(text);
      }
    } else if (current && line.trim() && !/^\+/.test(line)) {
      const text = clean(line).replace(/\s*\*\s*/g, ' · ');
      if (text && !/^\{\|/.test(line)) {
        if (current.length) current[current.length - 1] += ` ${text}`;
        else current.push(text);
      }
    }
  }
  if (current) rows.push(current);
  return rows
    .map((cells) => cells.map((c) => c.replace(/\n/g, ' ').trim()).filter(Boolean))
    .filter((cells) => cells.length && !cells.every((c) => /^\s*$/.test(c)));
};

function parseWiki(wikitext) {
  const lines = String(wikitext || '').split(/\r?\n/);
  const sections = [];
  let section = { id: 'inicio', heading: 'Inicio', level: 2, blocks: [] };
  let paragraph = [];
  let i = 0;

  const flushParagraph = () => {
    const text = clean(paragraph.join(' '));
    if (text) section.blocks.push({ type: 'p', text });
    paragraph = [];
  };

  while (i < lines.length) {
    const line = lines[i];

    const hm = line.match(headingRe);
    if (hm) {
      flushParagraph();
      const heading = clean(hm[2]).replace(/[.]{2,}$/, '');
      if (heading && !skipHeadings.test(heading)) {
        section = { id: slug(heading), heading, level: hm[1].length, blocks: [] };
        sections.push(section);
      }
      i++;
      continue;
    }

    if (/^\|?-?\|$/.test(line.trim())) { i++; continue; }

    const tabLabel = line.match(/^([^=|]{2,40})=$/);
    if (tabLabel && /^[\p{L}\p{N} áéíóúÁÉÍÓÚñÑ()/-]+$/u.test(tabLabel[1])) {
      flushParagraph();
      section.blocks.push({ type: 'note', text: tabLabel[1].trim() });
      i++;
      continue;
    }

    if (/^\{\|/.test(line)) {
      flushParagraph();
      const tableLines = [];
      let depth = 1;
      i++;
      while (i < lines.length) {
        if (/^\{\|/.test(lines[i])) depth++;
        if (/^\|\}/.test(lines[i])) {
          depth--;
          if (depth === 0) { i++; break; }
        }
        if (depth > 0) tableLines.push(lines[i]);
        i++;
      }
      const rows = tableRows(tableLines);
      if (rows.length) section.blocks.push({ type: 'table', rows });
      continue;
    }

    if (/^(\*+|#+)\s*/.test(line)) {
      flushParagraph();
      const items = [];
      while (i < lines.length && /^(\*+|#+)\s*/.test(lines[i])) {
        const m = lines[i].match(/^(\*+|#+)\s*(.*)$/);
        const text = clean(m[2]);
        if (text) items.push({ depth: m[1].length - 1, ordered: m[1][0] === '#', text });
        i++;
      }
      if (items.length) section.blocks.push({ type: 'list', items });
      continue;
    }

    if (/^[,;:]\s*/.test(line)) {
      flushParagraph();
      const items = [];
      while (i < lines.length && /^[,;:]\s*/.test(lines[i])) {
        const text = clean(lines[i].replace(/^[,;:]\s*/, ''));
        if (text) items.push({ depth: 0, ordered: false, text });
        i++;
      }
      if (items.length) section.blocks.push({ type: 'list', items });
      continue;
    }

    if (/^-{3,}\s*$/.test(line) || /^\s*$/.test(line)) {
      flushParagraph();
      i++;
      continue;
    }

    if (/Advertencia:/i.test(line) && /spoiler|color:red/i.test(lines.slice(Math.max(0, i - 1), i + 1).join(' '))) {
      flushParagraph();
      section.blocks.push({ type: 'note', text: clean(line) });
      i++;
      continue;
    }

    // El contenido de una celda suelta puede iniciar con "|" sin abrir tabla.
    const stripped = line.replace(/^[!|]\s*/, '');
    if (/^\[\[Imagen:|^\[\[Archivo:/i.test(stripped)) { i++; continue; }
    paragraph.push(stripped);
    i++;
  }
  flushParagraph();

  return sections.filter((s) => s.blocks.length || s.heading !== 'Inicio');
}

// ---------------- Capítulos en orden argumental ----------------
const chapterDefs = [
  {
    id: 'reloaded',
    region: 'Antes de empezar',
    part: 'Preparación',
    title: 'Pokémon Reloaded: jugabilidad y controles',
    kind: 'inicio',
    pages: ['Pokémon Reloaded'],
    leadHeading: 'Sobre el juego',
  },
  { id: 'antes', region: 'Antes de empezar', part: 'Preparación', title: 'Consejos y creación de personaje', kind: 'inicio', pages: ['Guía de Pokémon Reloaded'] },
  { id: 'pedrusco', region: 'Star', part: 'Medallas de Star', title: 'Medalla Pedrusco', kind: 'medalla', pages: ['Guía de Pokémon Reloaded Medalla Pedrusco'] },
  { id: 'aguacero', region: 'Star', part: 'Medallas de Star', title: 'Medalla Aguacero', kind: 'medalla', pages: ['Guía de Pokémon Reloaded Medalla Aguacero'] },
  { id: 'misterio', region: 'Star', part: 'Medallas de Star', title: 'Medalla Misterio', kind: 'medalla', pages: ['Guía de Pokémon Reloaded Medalla Misterio'] },
  { id: 'iceberg', region: 'Star', part: 'Medallas de Star', title: 'Medalla Iceberg', kind: 'medalla', pages: ['Guía de Pokémon Reloaded Medalla Iceberg'] },
  { id: 'secuoya', region: 'Star', part: 'Medallas de Star', title: 'Medalla Secuoya', kind: 'medalla', pages: ['Guía de Pokémon Reloaded Medalla Secuoya'] },
  { id: 'llama', region: 'Star', part: 'Medallas de Star', title: 'Medalla Llama', kind: 'medalla', pages: ['Guía de Pokémon Reloaded Medalla Llama'] },
  { id: 'fabula', region: 'Star', part: 'Medallas de Star', title: 'Medalla Fábula', kind: 'medalla', pages: ['Guía de Pokémon Reloaded Medalla Fábula'] },
  { id: 'psiquica', region: 'Star', part: 'Medallas de Star', title: 'Medalla Psíquica', kind: 'medalla', pages: ['Guía de Pokémon Reloaded Medalla Psíquica'] },
  { id: 'liga-star', region: 'Star', part: 'Liga Star', title: 'Liga Star', kind: 'liga', pages: ['Guía de Pokémon Reloaded Liga Star'] },
  {
    id: 'kanto', region: 'Kanto', part: 'Tras la Liga Star', title: 'Kanto: islas y medallas', kind: 'inicio',
    pages: ['Pokémon Reloaded: Después de la Liga Star'],
    groups: [
      { id: 'kanto', title: 'Kanto: Barco Luz', kind: 'inicio', part: 'Tras la Liga Star', start: 'despues-de-la-liga-pokemon-star' },
      { id: 'kanto-roca', title: 'Medalla Roca', kind: 'medalla', part: 'Medallas de Kanto', start: 'medalla-roca' },
      { id: 'kanto-cascada', title: 'Medalla Cascada', kind: 'medalla', part: 'Medallas de Kanto', start: 'en-busca-del-buizel' },
      { id: 'kanto-jungla', title: 'La Jungla y Cueva Paleo', kind: 'inicio', part: 'Medallas de Kanto', start: 'puerto-jungla' },
      { id: 'kanto-trueno', title: 'Medalla Trueno', kind: 'medalla', part: 'Medallas de Kanto', start: 'medalla-trueno' },
      { id: 'kanto-arcoiris', title: 'Medalla Arcoiris', kind: 'medalla', part: 'Medallas de Kanto', start: 'medalla-arcoiris' },
      { id: 'kanto-alma', title: 'Medalla Alma', kind: 'medalla', part: 'Medallas de Kanto', start: 'medalla-alma' },
      { id: 'kanto-pantano', title: 'Medalla Pantano', kind: 'medalla', part: 'Medallas de Kanto', start: 'medalla-pantano' },
      { id: 'kanto-volcan', title: 'Medalla Volcán', kind: 'medalla', part: 'Medallas de Kanto', start: 'medalla-volcan' },
      { id: 'kanto-tierra', title: 'Medalla Tierra', kind: 'medalla', part: 'Medallas de Kanto', start: 'medalla-tierra' },
      { id: 'kanto-liga', title: 'Tras la Liga Kanto', kind: 'liga', part: 'Liga Kanto', start: 'que-hacer-despues-de-la-liga-kanto' },
    ],
  },
  {
    id: 'johto', region: 'Johto', part: 'Tras la Liga Kanto', title: 'Johto: islas y medallas', kind: 'inicio',
    pages: ['Pokémon Reloaded: Después de la Liga Kanto'],
    groups: [
      { id: 'johto', title: 'Johto: Pueblo Alba', kind: 'inicio', part: 'Tras la Liga Kanto', start: 'pueblo-alba' },
      { id: 'johto-cefiro', title: 'Medalla Céfiro', kind: 'medalla', part: 'Medallas de Johto', start: 'isla-urano' },
      { id: 'johto-colmena', title: 'Medalla Colmena', kind: 'medalla', part: 'Medallas de Johto', start: 'isla-mercurio-medalla-colmena' },
      { id: 'johto-planicie', title: 'Medalla Planicie', kind: 'medalla', part: 'Medallas de Johto', start: 'medalla-planicie' },
      { id: 'johto-niebla', title: 'Medalla Niebla', kind: 'medalla', part: 'Medallas de Johto', start: 'cementerio-can-medalla-niebla' },
      { id: 'johto-tormenta', title: 'Medalla Tormenta', kind: 'medalla', part: 'Medallas de Johto', start: 'medalla-tormenta' },
      { id: 'johto-mineral', title: 'Medalla Mineral', kind: 'medalla', part: 'Medallas de Johto', start: 'ruta-36' },
      { id: 'johto-glaciar', title: 'Team Rekiem y Medalla Glaciar', kind: 'medalla', part: 'Medallas de Johto', start: 'escuadron-elite-vs-team-rekiem' },
      { id: 'johto-dragon', title: 'Medalla Dragón', kind: 'medalla', part: 'Medallas de Johto', start: 'pueblo-arcturus' },
      { id: 'johto-liga', title: 'Liga Johto', kind: 'liga', part: 'Liga Johto', start: 'alto-mando-de-johto' },
    ],
  },
  {
    id: 'hoenn', region: 'Hoenn', part: 'Tras la Liga Johto', title: 'Hoenn: medallas y equipos', kind: 'inicio',
    pages: ['Pokémon Reloaded: Después de la Liga Johto'],
    groups: [
      { id: 'hoenn-puno', title: 'Medalla Puño', kind: 'medalla', part: 'Medallas de Hoenn', start: 'lider-marcial' },
      { id: 'hoenn-piedra', title: 'Medalla Piedra', kind: 'medalla', part: 'Medallas de Hoenn', start: 'isla-jupiter' },
      { id: 'hoenn-dinamo', title: 'Medalla Dínamo', kind: 'medalla', part: 'Medallas de Hoenn', start: 'lider-erico' },
      { id: 'hoenn-calor', title: 'Medalla Calor', kind: 'medalla', part: 'Medallas de Hoenn', start: 'lider-candela' },
      { id: 'hoenn-isla-magmatica', title: 'Isla Magmática', kind: 'medalla', part: 'Medallas de Hoenn', start: 'isla-magmatica' },
      { id: 'hoenn-alana', title: 'Líder Alana', kind: 'medalla', part: 'Medallas de Hoenn', start: 'lider-alana' },
      { id: 'hoenn-mente', title: 'Medalla Mente', kind: 'medalla', part: 'Medallas de Hoenn', start: 'equipo-magma-y-equipo-aqua' },
      { id: 'hoenn-lluvia', title: 'Medalla Lluvia', kind: 'medalla', part: 'Medallas de Hoenn', start: 'lider-galano' },
      { id: 'hoenn-equilibrio', title: 'Medalla Equilibrio', kind: 'medalla', part: 'Medallas de Hoenn', start: 'lider-norman' },
      { id: 'hoenn-liga', title: 'Liga Hoenn', kind: 'liga', part: 'Liga Hoenn', start: 'alto-mando-de-hoenn' },
    ],
  },
  {
    id: 'sinnoh', region: 'Sinnoh', part: 'Tras la Liga Hoenn', title: 'Sinnoh: medallas y Helio', kind: 'inicio',
    pages: ['Pokémon Reloaded: Después de la Liga Hoenn'],
    groups: [
      { id: 'sinnoh', title: 'Sinnoh: inicio', kind: 'inicio', part: 'Tras la Liga Hoenn', start: 'liga-pokemon-de-sinnoh' },
      { id: 'sinnoh-gardenia', title: 'Líder Gardenia', kind: 'medalla', part: 'Medallas de Sinnoh', start: 'lider-gardenia' },
      { id: 'sinnoh-brega', title: 'Líder Brega', kind: 'medalla', part: 'Medallas de Sinnoh', start: 'lider-brega' },
      { id: 'sinnoh-mina', title: 'Medalla Mina', kind: 'medalla', part: 'Medallas de Sinnoh', start: 'lider-aceron' },
      { id: 'sinnoh-halley', title: 'Isla Halley', kind: 'medalla', part: 'Medallas de Sinnoh', start: 'isla-saturno' },
      { id: 'sinnoh-pluton', title: 'Isla Plutón', kind: 'medalla', part: 'Medallas de Sinnoh', start: 'isla-pluton' },
      { id: 'sinnoh-helio', title: 'Helio y Laboratorio Voltio', kind: 'medalla', part: 'Medallas de Sinnoh', start: 'isla-pluton-2da-visita' },
      { id: 'sinnoh-liga', title: 'Liga Sinnoh', kind: 'liga', part: 'Liga Sinnoh', start: 'liga-pokemon-sinnoh' },
    ],
  },
  {
    id: 'teselia', region: 'Teselia', part: 'Tras la Liga Sinnoh', title: 'Teselia: medallas y Frente', kind: 'inicio',
    pages: ['Pokémon Reloaded: Después de la Liga Sinnoh'],
    groups: [
      { id: 'teselia', title: 'Teselia: reto de Treto', kind: 'inicio', part: 'Tras la Liga Sinnoh', start: 'reto-de-treto' },
      { id: 'teselia-frente', title: 'Frente de Batalla y Blanco Veraz', kind: 'medalla', part: 'Medallas de Teselia', start: 'llegar-al-frente-de-batalla' },
      { id: 'teselia-primer-tramo', title: 'Medallas de Teselia: primer tramo', kind: 'medalla', part: 'Medallas de Teselia', start: 'medallas-de-teselia-primer-tramo' },
      { id: 'teselia-negro-puro', title: 'Negro Puro', kind: 'medalla', part: 'Medallas de Teselia', start: 'negro-puro' },
      { id: 'teselia-segundo-tramo', title: 'Medallas de Teselia: segundo tramo', kind: 'medalla', part: 'Medallas de Teselia', start: 'medallas-de-teselia-segundo-tramo' },
      { id: 'teselia-asedio', title: 'Asedio en Ciudad Polar', kind: 'medalla', part: 'Medallas de Teselia', start: 'asedio-en-ciudad-polar' },
      { id: 'teselia-liga', title: 'Liga Teselia', kind: 'liga', part: 'Liga Teselia', start: 'liga-teselia' },
    ],
  },
  {
    id: 'kalos', region: 'Kalos', part: 'Tras la Liga Teselia', title: 'Kalos: medallas y Team Flare', kind: 'inicio',
    pages: ['Pokémon Reloaded: Después de la Liga Teselia'],
    groups: [
      { id: 'kalos', title: 'Kalos: Pokémon Frontera', kind: 'inicio', part: 'Tras la Liga Teselia', start: 'pokemon-frontera' },
      { id: 'kalos-insecto', title: 'Medalla Insecto', kind: 'medalla', part: 'Medallas de Kalos', start: '1ra-medalla-de-kalos' },
      { id: 'kalos-muro', title: 'Medalla Muro', kind: 'medalla', part: 'Medallas de Kalos', start: 'ida-a-islas-cometa' },
      { id: 'kalos-lid', title: 'Medalla Lid', kind: 'medalla', part: 'Medallas de Kalos', start: 'experimento-del-team-skull' },
      { id: 'kalos-hoja', title: 'Medalla Hoja', kind: 'medalla', part: 'Medallas de Kalos', start: 'playa-brujula' },
      { id: 'kalos-quinta', title: 'Quinta Medalla de Kalos', kind: 'medalla', part: 'Medallas de Kalos', start: 'campo-pulsar' },
      { id: 'kalos-hada', title: 'Medalla Hada', kind: 'medalla', part: 'Medallas de Kalos', start: 'campo-magnetar' },
      { id: 'kalos-psique', title: 'Medalla Psique', kind: 'medalla', part: 'Medallas de Kalos', start: 'rio-pegaso' },
      { id: 'kalos-fractal', title: 'Medalla Fractal', kind: 'medalla', part: 'Medallas de Kalos', start: 'team-flare-en-valle-de-llanos' },
      { id: 'kalos-liga', title: 'Liga Kalos', kind: 'liga', part: 'Liga Kalos', start: 'liga-pokemon-de-kalos' },
    ],
  },
  {
    id: 'alola', region: 'Alola', part: 'Tras la Liga Kalos', title: 'Alola: pétalos y guardianes', kind: 'inicio',
    pages: ['Pokémon Reloaded: Después de la Liga Kalos'],
    groups: [
      { id: 'alola', title: 'Alola: Guarida Flare', kind: 'inicio', part: 'Tras la Liga Kalos', start: 'necrozma-2da-aparicion' },
      { id: 'alola-tercer-petalo', title: 'Tercer Pétalo de Alola', kind: 'medalla', part: 'Pétalos de Alola', start: 'llegada-a-isla-espiritu' },
      { id: 'alola-cuarto-petalo', title: 'Cuarto Pétalo de Alola', kind: 'medalla', part: 'Pétalos de Alola', start: 'ida-a-valle-supernova' },
      { id: 'alola-quinto-petalo', title: 'Quinto Pétalo de Alola', kind: 'medalla', part: 'Pétalos de Alola', start: 'cueva-magnetar' },
      { id: 'alola-sexto-petalo', title: 'Sexto Pétalo de Alola', kind: 'medalla', part: 'Pétalos de Alola', start: 'rio-cancri' },
      { id: 'alola-septimo-petalo', title: 'Séptimo Pétalo de Alola', kind: 'medalla', part: 'Pétalos de Alola', start: 'laguna-roja' },
      { id: 'alola-octavo-petalo', title: 'Octavo Pétalo de Alola', kind: 'medalla', part: 'Pétalos de Alola', start: 'bosque-mental' },
      { id: 'alola-liga', title: 'Liga Alola', kind: 'liga', part: 'Liga Alola', start: 'liga-pokemon' },
    ],
  },
  { id: 'final', region: 'Alola', part: 'Final de la Beta', title: 'Volcán Tormento y fin de la Beta', kind: 'final', pages: ['Pokémon Reloaded: Después de la Liga Alola'] },
  { id: 'islas-cometa', region: 'Islas Cometa', part: 'Misiones', title: 'Misiones de las Islas Cometa', kind: 'misiones', pages: ['Islas Cometa'] },
];

let nextOrder = 0;
const chapters = chapterDefs.flatMap((def) => {
  const parsed = def.pages.flatMap((title) => {
    const text = raw[title] || '';
    return parseWiki(def.leadHeading ? `== ${def.leadHeading} ==\n${text}` : text);
  });

  if (!def.groups) {
    return [{ ...def, sections: parsed, order: nextOrder++ }];
  }

  const starts = def.groups.map((group) => {
    const index = parsed.findIndex((section) => section.id === group.start);
    if (index < 0) {
      throw new Error(`[Reloadex] Falta el apartado "${group.start}" en "${def.pages.join(', ')}"`);
    }
    return index;
  });
  for (let i = 1; i < starts.length; i += 1) {
    if (starts[i] <= starts[i - 1]) {
      throw new Error(`[Reloadex] Apartados desordenados en "${def.id}": ${def.groups[i].start}`);
    }
  }

  return def.groups.map((group, i) => ({
    id: group.id,
    region: def.region,
    part: group.part || def.part,
    title: group.title,
    kind: group.kind || def.kind,
    pages: def.pages,
    order: nextOrder++,
    sections: parsed.slice(starts[i], i + 1 < starts.length ? starts[i + 1] : undefined),
  }));
});

const regions = [...new Set(chapters.map((c) => c.region))];
const parts = [...new Set(chapters.map((c) => c.part))];

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify({ regions, parts, chapters }));

const bytes = fs.statSync(OUT).size;
console.log(`[Reloadex] guía generada: ${OUT}`);
console.log({ chapters: chapters.length, sections: chapters.reduce((n, c) => n + c.sections.length, 0), bytes });
