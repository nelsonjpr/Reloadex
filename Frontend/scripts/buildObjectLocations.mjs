// Genera la localización real de objetos desde los scripts GML del juego:
// CreateObjects (objetos en el suelo por sala) y NameLugar (sala -> lugar).
// Los nombres de objeto y lugar se leen de los DLL cifrados del juego.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeFile } from './decodeReloaded.mjs';
import { MEGA_STONE_LOCATIONS } from './megaStoneLocations.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const SCRIPTS = path.join(HERE, 'game-scripts');
const TEXT = process.env.RELOADEX_GAME_TEXT || 'D:/reloaded/Proyecto Reloaded The Last Beta 1.9.3.2 x64/data/text';
const readGml = (name) => fs.readFileSync(path.join(SCRIPTS, `${name}.gml.txt`), 'utf8');

const ITEMS = decodeFile(`${TEXT}/es/txt_obj.dll`);
const PLACES = decodeFile(`${TEXT}/es/txt_places.dll`);
const itemName = (id) => String(ITEMS[Number(id) - 1] || `Objeto ${id}`).trim();
const placeName = (id) => String(PLACES[Number(id) - 1] || '').trim();

// ---------- sala -> lugar (NameLugar) ----------
// NameLugar encadena `if(argument0=(...))return(ex(9880, id));`. La primera
// rama que coincide gana, porque GML sale con return.
const nameLugar = readGml('NameLugar');
const roomToPlace = new Map();
{
  const re = /if\(argument0=/g;
  let match;
  while ((match = re.exec(nameLugar))) {
    let depth = 0;
    let close = match.index;
    for (; close < nameLugar.length; close++) {
      if (nameLugar[close] === '(') depth++;
      else if (nameLugar[close] === ')') {
        depth--;
        if (depth === 0) break;
      }
    }
    const condition = nameLugar.slice(match.index, close + 1);
    const next = nameLugar.indexOf('if(argument0=', close + 1);
    const body = nameLugar.slice(close + 1, next < 0 ? nameLugar.length : next);
    const placeMatch = /ex\(9880,(\d+)\)/.exec(body);
    if (!placeMatch) continue;
    const place = Number(placeMatch[1]);
    for (const id of condition.matchAll(/argument0=\((\d+)\)/g)) {
      const room = Number(id[1]);
      if (!roomToPlace.has(room)) roomToPlace.set(room, place);
    }
    for (const range of condition.matchAll(/argument0>=(\d+)\s*&&\s*argument0<=(\d+)/g)) {
      const from = Number(range[1]);
      const to = Number(range[2]);
      if (to - from > 2000) continue;
      for (let room = from; room <= to; room++) {
        if (!roomToPlace.has(room)) roomToPlace.set(room, place);
      }
    }
    re.lastIndex = Math.max(close + 1, next < 0 ? nameLugar.length : next);
  }
}

// ---------- objetos en el suelo (CreateObjects) ----------
const createObjects = readGml('CreateObjects');
const placements = [];
{
  const re = /if\(room=\((\d+)\)\)\{/g;
  let match;
  while ((match = re.exec(createObjects))) {
    let depth = 0;
    let close = match.index + match[0].length - 1;
    for (; close < createObjects.length; close++) {
      if (createObjects[close] === '{') depth++;
      else if (createObjects[close] === '}') {
        depth--;
        if (depth === 0) break;
      }
    }
    const room = Number(match[1]);
    const body = createObjects.slice(match.index + match[0].length, close);
    const itemRe = /instance_create\((\d+),(\d+),\(\d+\)\);z\.NUM=(\d+);(?:z\.number=(\d+);)?z\.index=(\d+);/g;
    let itemMatch;
    while ((itemMatch = itemRe.exec(body))) {
      placements.push({
        room,
        x: Number(itemMatch[1]),
        y: Number(itemMatch[2]),
        num: Number(itemMatch[3]),
        qty: itemMatch[4] == null ? 1 : Number(itemMatch[4]),
        id: Number(itemMatch[5]),
      });
    }
    re.lastIndex = close + 1;
  }
}

// IDs que el GML `ObjetoMegaPiedra` trata como megapiedra (408-409, 414-440,
// 444-449, 452-464, 672-673 y 775-821). Es la lista exacta del juego.
const MEGA_STONE_IDS = new Set([
  ...range(408, 409), ...range(414, 440), ...range(444, 449), ...range(452, 464),
  672, 673, ...range(775, 821),
]);

function range(from, to) {
  const ids = [];
  for (let id = from; id <= to; id += 1) ids.push(id);
  return ids;
}

const normalizeZone = (value) => String(value || '')
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .trim();

const categoryOf = (name, id) => {
  const n = name.toLowerCase();
  if (/^mo\d|^mo /.test(n)) return 'MO';
  if (/^mt\d/.test(n)) return 'MT';
  if (n.includes('piedra')) return 'Piedra';
  if (n.includes('baya')) return 'Baya';
  if (n.includes('poción') || n.includes('pocion')) return 'Poción';
  if (MEGA_STONE_IDS.has(id)) return 'Mega';
  if (/mapa|bici|caña|varita|linterna|credencial|llave|pase|amulet|hueso|perla|corona|tabla|cetro|arma/i.test(n)) return 'Clave';
  if (n.includes('muñeco') || n.includes('doll')) return 'Coleccionable';
  return 'Objeto';
};

const byItem = new Map();
for (const p of placements) {
  if (!byItem.has(p.id)) byItem.set(p.id, []);
  const place = roomToPlace.get(p.room);
  byItem.get(p.id).push({
    zone: place ? placeName(place) : '',
    place: place || null,
    // Los números de sala son internos del motor; al usuario solo le interesa
    // la ruta/lugar y el método ("En el suelo").
    detail: null,
    room: p.room,
    x: p.x,
    y: p.y,
    num: p.num,
    qty: p.qty,
    method: 'En el suelo',
    source: 'CreateObjects',
  });
}

const items = ITEMS.map((name, i) => {
  const id = i + 1;
  const locations = (byItem.get(id) || [])
    .filter((loc) => loc.zone)
    .sort((a, b) => a.zone.localeCompare(b.zone, 'es') || a.room - b.room || a.num - b.num);
  return { id, name: String(name).trim(), category: categoryOf(String(name), id), locations };
});

// Las megapiedras casi no aparecen en CreateObjects: se recogen con el Gran
// Ojo. La guía aportada se cruza por nombre con txt_obj.dll y se añade sin
// duplicar las rutas que ya hubiera extraído el GML.
const itemsByName = new Map(items.map((item) => [item.name, item]));
let curatedMegaLocations = 0;
for (const [rawName, zone, detail, curatedMethod] of MEGA_STONE_LOCATIONS) {
  const item = itemsByName.get(String(rawName).trim());
  if (!item) {
    console.warn(`[Reloadex] megapiedra no encontrada en txt_obj.dll: ${rawName}`);
    continue;
  }
  const existing = item.locations.find((loc) => normalizeZone(loc.zone) === normalizeZone(zone));
  if (existing) {
    if (detail && !existing.detail) existing.detail = detail;
    continue;
  }
  item.locations.push({
    zone,
    place: null,
    detail: detail || null,
    room: null,
    x: null,
    y: null,
    num: null,
    qty: 1,
    method: curatedMethod || 'En el suelo',
    source: curatedMethod
      ? 'Diálogo del especialista de megapiedras de Reloaded 1.9.3'
      : 'Guía de megapiedras de Pokémon Reloaded',
  });
  item.locations.sort((a, b) => a.zone.localeCompare(b.zone, 'es') || a.room - b.room || a.num - b.num);
  curatedMegaLocations += 1;
}

// Las MO se obtienen como recompensas de NPC y por eso no aparecen como
// objetos colocados en CreateObjects. Estas dos entradas están verificadas en
// las páginas de Zona Safari y Paraíso Floral de la wiki de Pokémon Reloaded.
const CURATED_ITEM_LOCATIONS = [
  {
    id: 197,
    zone: 'Zona Safari',
    detail: 'Brock está junto a su Onix en el Sector Suroeste; se llega desde el Sector Sureste.',
    method: 'Habla con Brock para recibir la MO4 Fuerza.',
  },
  {
    id: 200,
    zone: 'Paraíso Floral',
    detail: 'Supera el reto de Ramonchu: recoge 20 campanillas en 1 min 50 s.',
    method: 'Recompensa de Ramonchu: MO7 Buceo.',
  },

  // Región Star (wiki: Guía de Objetos en la Región Star). Se añaden sin
  // duplicar zona+método; las filas rojas de la wiki se marcan como recibidas.
  { id: 186, zone: 'Pueblo Alba', detail: 'En tu casa, en el piso de abajo.', method: 'Objeto recibido', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 176, zone: 'Pueblo Alba', detail: 'En tu casa, te lo entrega tu mamá después de recibir tu primer Pokémon.', method: 'Objeto recibido', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { name: 'Pokédex', category: 'Clave', zone: 'Pueblo Alba', detail: 'En el Laboratorio de Oak, te la entrega este al iniciar tu aventura.', method: 'Objeto recibido', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 1, zone: 'Pueblo Alba', detail: 'En el Laboratorio de Oak, te las entrega este al iniciar tu aventura.', method: 'Regalo', qty: 15, source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 15, zone: 'Pueblo Alba', detail: 'Abajo del Laboratorio de Oak.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 419, zone: 'Ruta 1', detail: 'Dando la vuelta desde Pueblo Valde. Oculto, solo obtenible después de haber completado la misión en la Guarida Flare.', method: 'Objeto oculto', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { name: 'DT120 Venganza', category: 'DT', zone: 'Pueblo Valde', detail: 'Te la entrega la maestra tras derrotarla en la escuela.', method: 'Regalo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 27, zone: 'Pueblo Valde', detail: 'Dando la vuelta por la Ruta 2.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { name: 'DT188 Palmeo', category: 'DT', zone: 'Ruta 2', detail: 'En la zona sur de la ruta, entre unos árboles.', method: 'Objeto oculto', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 27, zone: 'Ruta 2', detail: 'En la zona sur de la ruta.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 31, zone: 'Ruta 2', detail: 'En la zona sur-oeste de la ruta. En la parte superior-derecha.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 21, zone: 'Ruta 2', detail: 'En la zona sur-oeste de la ruta. En la parte inferior-derecha.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 118, zone: 'Ruta 2', detail: 'En la zona sur-oeste de la ruta. En la parte inferior-izquierda.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 163, zone: 'Ruta 2', detail: 'Te lo entrega un investigador en la zona centro de la ruta.', method: 'Objeto recibido', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 27, zone: 'Bosque Spica', detail: 'Al inicio del bosque.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 31, zone: 'Bosque Spica', detail: 'En la parte noroeste del bosque, entre unas flores.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 522, zone: 'Bosque Spica', detail: 'En la parte este del bosque, al norte de las escaleras.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 15, zone: 'Bosque Spica', detail: 'En la parte central del bosque.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 42, zone: 'Bosque Spica', detail: 'En la parte central del bosque, en el área más al sur.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 294, zone: 'Bosque Spica', detail: 'En la parte inferior izquierda del lugar.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 30, zone: 'Bosque Spica', detail: 'Al sur del bosque.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 568, zone: 'Ruta 3', detail: 'Te lo entrega Selene en la entrada de la Facultad de Combate.', method: 'Objeto recibido', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 21, zone: 'Ruta 3', detail: 'En frente a la entrada de la Facultad de Combate, baja las escaleras.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 348, zone: 'Ruta 3', detail: 'En frente a la Facultad de Combate. Requiere Gran Ojo.', method: 'Objeto oculto', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 49, zone: 'Ruta 3', detail: 'Subiendo por las escaleras al centro de la ruta.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { name: 'Disco Virgen', category: 'Objeto', zone: 'Ruta 3', detail: 'Sobre una mesa en la Facultad de Combate.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { name: 'DT253 Encanto', category: 'DT', zone: 'Ruta 3', detail: 'Se alcanza desde el Bosque Spica.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 235, zone: 'Ciudad Spica', detail: 'Entre unos árboles.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 90, zone: 'Ciudad Spica', detail: 'En una casa al norte del Centro Pokémon, te lo entrega un anciano.', method: 'Objeto recibido', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 21, zone: 'Ruta 4', detail: 'Al norte de la zona de playa.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 15, zone: 'Ruta 4', detail: 'Bajando las escaleras en la playa.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 199, zone: 'Ruta 4', detail: 'Tras completar la adivinanza de Ramonchu al inicio de la ruta.', method: 'Objeto recibido', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 50, zone: 'Ruta 4', detail: 'Oculto a la derecha de la casa de Bill, entre unas flores. Requiere Gran Ojo.', method: 'Objeto oculto', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 30, zone: 'Ruta 4', detail: 'Bajando unas escaleras en la zona más al norte de la ruta, justo frente a Ciudad Naos. Requiere MO Corte.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { name: 'DT215 Persecución', category: 'DT', zone: 'Ruta 4', detail: 'En el suelo. Requiere Gran Ojo.', method: 'Objeto oculto', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 40, zone: 'Ruta 4', detail: 'En el suelo.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 47, zone: 'Ruta 5', detail: 'En el noroeste de la ruta.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 15, zone: 'Ruta 5', detail: 'En el noroeste de la ruta.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 16, zone: 'Ruta 5', detail: 'En el área del Dojo Pokémon.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { name: 'DT430 Bomba fango', category: 'DT', zone: 'Ruta 5', detail: 'Oculto, entre unos árboles. Requiere Gran Ojo.', method: 'Objeto oculto', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 539, zone: 'Ruta 5', detail: 'En el sureste de la ruta, cerca del Pozo Talo.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 115, zone: 'Ruta 5', detail: 'Al este de la ruta, sobre la loma.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 109, zone: 'Ruta 5', detail: 'Al este de la ruta, entre unas flores.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 111, zone: 'Ruta 5', detail: 'Al sureste de la ruta, justo antes de la entrada a Ciudad Naos.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 194, zone: 'Pueblo Talo', detail: 'Te lo entrega un chico en una casa luego de derrotar al Team Aqua en el Pozo Talo.', method: 'Objeto recibido', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 46, zone: 'Pozo Talo', detail: 'Cruzando los lagos. Necesitas Surf y Corte.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { name: 'DT750 Pikatormenta', category: 'DT', zone: 'Pozo Talo', detail: 'Oculto, en el agua, dando toda la vuelta. A milímetros de donde estaba la Slowbronita.', method: 'Objeto oculto', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 374, zone: 'Ciudad Naos', detail: 'Arriba de las casas a la derecha de la Guardería Pokémon.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 208, zone: 'Ciudad Naos', detail: 'Te la entrega un viejo en una casa de la ciudad.', method: 'Regalo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 240, zone: 'Ciudad Naos', detail: 'Te la entrega el Líder Willy tras vencerlo.', method: 'Regalo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 30, zone: 'Ruta 6', detail: 'A mitad de camino de la parte oeste de la ruta.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 15, zone: 'Ruta 6', detail: 'Al final de la parte oeste de la ruta.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 297, zone: 'Ruta 6', detail: 'En la zona este de la ruta.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 21, zone: 'Ruta 6', detail: 'En la zona este de la ruta.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 110, zone: 'Ruta 8', detail: 'Al sur de la ruta.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 21, zone: 'Cueva Astilla', detail: 'Al inicio de la cueva.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 48, zone: 'Cueva Astilla', detail: 'Al inicio de la cueva.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 42, zone: 'Cueva Astilla', detail: 'Al centro de la cueva.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 346, zone: 'Cueva Astilla', detail: 'Al centro de la cueva, cerca de los policías, yendo hacia el norte.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 15, zone: 'Cueva Astilla', detail: 'Cerca de la salida al final de la cueva.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 80, zone: 'Ruta 9', detail: 'En el suelo. Requiere Golpe Roca.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { name: 'DT537 Niebla Clara', category: 'DT', zone: 'Ruta 9', detail: 'Dando la vuelta y subiendo desde la Ruta 10. Requiere Gran Ojo.', method: 'Objeto oculto', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 15, zone: 'Torre Pokémon', detail: 'Al oeste de la entrada de la torre.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 30, zone: 'Torre Pokémon', detail: 'Al noreste de la entrada de la torre.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 187, zone: 'Torre Pokémon', detail: 'En la planta baja. Te la entrega una de las recepcionistas tras salvar al Gran Sabio Anciano.', method: 'Objeto recibido', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { name: 'Bola elemental', category: 'Objeto', zone: 'Torre Pokémon', detail: 'En el quinto piso. Te la entrega el Gran Sabio Anciano si tienes a tu Pokémon inicial en su forma base (evoluciones no cuentan).', method: 'Regalo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 21, zone: 'Torre Pokémon', detail: 'En el tercer piso.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 16, zone: 'Torre Pokémon', detail: 'En el tercer piso, al sur.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 21, zone: 'Ruta 10', detail: 'Entre las vallas.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 204, zone: 'Ruta 10', detail: 'En el suelo.', method: 'Objeto oculto', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 1, zone: 'Ruta 10', detail: 'Al subir las escaleras en la zona noroeste de la ruta.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 594, zone: 'Ruta 10', detail: 'Bajando las escaleras al noreste de la ruta, luego de derrotar al Team Rocket.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { name: 'Disco Virgen', category: 'Objeto', zone: 'Ruta 10', detail: 'En el suelo.', method: 'Objeto oculto', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 15, zone: 'Ruta 10', detail: 'Al este de la zona norte.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 1, zone: 'Ruta 10', detail: 'En la zona central de la ruta.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 294, zone: 'Ruta 10', detail: 'En la parte inferior-izquierda del lugar.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 27, zone: 'Ruta 10', detail: 'Oculto.', method: 'Objeto oculto', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 46, zone: 'Ruta 10', detail: 'En la parte inferior del lugar, cerca de la entrada a Ciudad Sirio.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 48, zone: 'Ruta 10', detail: 'En la parte inferior del lugar, cerca de la entrada a Ciudad Sirio.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 198, zone: 'Ciudad Sirio', detail: 'Te lo entrega el Alcalde dentro de su casa por haber ayudado con los fantasmas.', method: 'Objeto recibido', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 20, zone: 'Ciudad Sirio', detail: 'A la derecha de la salida a Ruta 12.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 61, zone: 'Ciudad Sirio', detail: 'En el suelo.', method: 'En el suelo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 287, zone: 'Ciudad Sirio', detail: 'Oculto, en la parte inferior-izquierda del cementerio. Requiere Gran Ojo.', method: 'Objeto oculto', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
  { id: 503, zone: 'Ciudad Sirio', detail: 'En el cementerio. Te la entrega Zarala tras derrotar a todos los bosses de la zona (requiere misión de los fantasmas y haber entregado la Carta a su padre).', method: 'Regalo', source: 'Wiki Pokémon Reloaded: Guía de Objetos en la Región Star' },
];
let curatedItemLocations = 0;
const addCuratedLocation = (entry, sourceFallback) => {
  let item = entry.id != null ? items.find((candidate) => candidate.id === entry.id) : null;
  if (!item && entry.name) {
    item = items.find((candidate) => normalizeZone(candidate.name) === normalizeZone(entry.name));
  }
  if (!item && entry.name) {
    const nextId = Math.max(...items.map((candidate) => Number(candidate.id) || 0)) + 1;
    item = { id: nextId, name: String(entry.name).trim(), category: entry.category || categoryOf(String(entry.name), nextId), locations: [] };
    items.push(item);
    itemsByName.set(item.name, item);
  }
  if (!item) return false;
  const method = entry.method || 'En el suelo';
  const zone = String(entry.zone || '').trim();
  if (!zone) return false;
  const detail = entry.detail || null;
  const existing = item.locations.find((loc) => normalizeZone(loc.zone) === normalizeZone(zone) && normalizeZone(loc.method) === normalizeZone(method) && normalizeZone(loc.detail || '') === normalizeZone(detail || ''));
  if (existing) {
    existing.detail ||= detail;
    existing.method ||= method;
    if (!existing.qty && entry.qty) existing.qty = entry.qty;
    if (!existing.source && entry.source) existing.source = entry.source;
    return false;
  }
  // Avoid duplicate same zone+method; enrich existing detail/qty instead.
  const sameZone = item.locations.find((loc) => normalizeZone(loc.zone) === normalizeZone(zone) && normalizeZone(loc.method) === normalizeZone(method));
  if (sameZone) {
    if (detail && !sameZone.detail) sameZone.detail = detail;
    if (entry.qty && !sameZone.qty) sameZone.qty = entry.qty;
    if (!sameZone.source && (entry.source || sourceFallback)) sameZone.source = entry.source || sourceFallback;
    return false;
  }
  item.locations.push({
    zone,
    place: null,
    detail,
    room: null,
    x: null,
    y: null,
    num: null,
    qty: entry.qty || 1,
    method,
    source: entry.source || sourceFallback || 'Datos curados',
  });
  return true;
};

for (const entry of CURATED_ITEM_LOCATIONS) {
  if (addCuratedLocation(entry, 'Wiki Pok?mon Reloaded: Zona Safari y Para?so Floral / Gu?a de Objetos en la Regi?n Star')) curatedItemLocations += 1;
}

// Regalos/entregas reales presentes en la gu?a del juego (itemGifts.json).
// Se a?aden como ubicaci?n de tipo Regalo cuando falta, sin inventar nada.
const giftsPath = path.join(ROOT, 'src/data/itemGifts.json');
let curatedGiftLocations = 0;
if (fs.existsSync(giftsPath)) {
  const giftsRaw = JSON.parse(fs.readFileSync(giftsPath, 'utf8'));
  const gifts = Array.isArray(giftsRaw) ? giftsRaw : (giftsRaw.gifts || []);
  for (const gift of gifts) {
    const zone = String(gift.where || '').trim();
    if (!zone) continue;
    const when = String(gift.when || '').trim();
    const who = String(gift.who || '').trim();
    const quote = String(gift.quote || '').trim();
    const detailParts = [];
    if (who && who !== 'Un personaje del juego') detailParts.push(who);
    if (when && when !== zone) detailParts.push(when);
    if (quote) detailParts.push(quote.length > 180 ? quote.slice(0, 177) + '...' : quote);
    const detail = detailParts.join(' ? ') || null;
    const added = addCuratedLocation({
      id: Number(gift.itemId),
      name: gift.itemName,
      zone,
      detail,
      method: 'Regalo',
      source: giftsRaw.source || 'Gu?a real del juego (itemGifts)',
    }, giftsRaw.source || 'Gu?a real del juego (itemGifts)');
    if (added) curatedGiftLocations += 1;
  }
}

const output = {
  version: 2,
  source: 'GameMaker gamedata (CreateObjects, NameLugar) + txt_obj.dll + txt_places.dll + guías verificadas de ubicaciones',
  stats: {
    items: items.length,
    withRoutes: items.filter((item) => item.locations.length).length,
    placements: placements.length,
    rooms: new Set(placements.map((p) => p.room)).size,
    roomsWithPlace: new Set(placements.filter((p) => roomToPlace.has(p.room)).map((p) => p.room)).size,
    megaStones: items.filter((item) => item.category === 'Mega').length,
    curatedMegaLocations,
    curatedItemLocations,
    curatedGiftLocations,
  },
  items,
};

const outFile = path.join(ROOT, 'src', 'data', 'objectLocations.json');
fs.writeFileSync(outFile, `${JSON.stringify(output, null, 2)}\n`);
console.log('[Reloadex] localización de objetos generada:', outFile);
console.log(JSON.stringify(output.stats, null, 2));

