// Extrae de la guía real de Pokémon Reloaded incluida en la app (src/data/guide.json)
// los objetos que entregan personajes, con quién, dónde y en qué momento.
// Regenerar con: node scripts/buildItemGifts.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const guide = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/guide.json'), 'utf8'));
const objectData = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/objectLocations.json'), 'utf8'));

const normalize = (value) => String(value || '')
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/\s+/g, ' ')
  .trim();

const GIFTS_RE = /(regala|regalan|regalara|regalarnos|entrega|entregara|entregan|nos da|te da|nos dara|te dara|recompensa|recompensara|recibiras|recibiremos|obtendras|conseguid|nos entregan|nos otorga|nos entrega)/i;

// Limpia capturas parciales del texto narrativo («Teron este nos», etc.).
const cleanWho = (value) => {
  const allowedGeneric = /^(un|una|el|la|los|las)\s+(investigador|investigadora|ciudadano|ciudadana|senor|senora|pescador|pescadora|recepcionista|profesor|profesora|director|directora|recluta|reclutas|amigo|amiga|hombre|mujer|comisario|lider|capitana|capitan|subdirector)\b/i;
  const banned = /^(esta|este|tras|sin|donde|para|respondiendo|se|esta|cuando|despues|nosotros|ella|el|la|los|las|aura)\b/i;
  let words = String(value || '').trim().split(/\s+/);
  const junk = new Set(['nos', 'te', 'este', 'esta', 'afirmativamente', 'respondiendo', 'llamado', 'por', 'con', 'al']);
  while (words.length && junk.has(words[words.length - 1].toLowerCase())) words.pop();
  const name = words.join(' ').trim();
  if (!name || banned.test(name) || (!/^[A-ZÁÉÍÓÚÑ]/.test(name) && !allowedGeneric.test(name))) return null;
  return name;
};

// Extrae al personaje que entrega el objeto de la frase anterior al verbo.
const whoFrom = (text, verbIndex) => {
  const before = text.slice(Math.max(0, verbIndex - 150), verbIndex + 40);
  const patterns = [
    /(?:conoceremos a|conocemos a|hablar con|habla con|encontraremos a|nos encontramos con|vuelve a casa para hablar con)\s+([A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚÑáéíóúñ]+(?:\s+[A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚÑáéíóúñ]+){0,2})/gi,
    /\b([A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚÑáéíóúñ]+(?:\s+[A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚÑáéíóúñ]+){0,2})\s+(?:nos|te)\s+(?:recompens|entreg|regal|da\b|dara)/gi,
    /\b(un investigador|una investigadora|un ciudadano|una ciudadana|un senor|una senora|el pescador|la recepcionista|el profesor|el director|la directora|un recluta|los reclutas|un amigo|una amiga)\b/gi,
  ];
  for (const pattern of patterns) {
    pattern.lastIndex = 0;
    let match;
    let last = null;
    while ((match = pattern.exec(before))) last = match;
    if (last) {
      const cleaned = cleanWho(last[1]);
      if (cleaned) return cleaned;
    }
  }
  return null;
};

const items = objectData.items
  .filter((item) => item.name && item.name.length >= 4)
  .map((item) => ({ id: item.id, name: item.name, key: normalize(item.name) }))
  .sort((a, b) => b.key.length - a.key.length);

// Cuando la narración no nombra al personaje junto al verbo, se completan los
// casos verificados en el propio texto de la guía.
const KNOWN_GIVERS = new Map([
  ['Master Ball', 'Javi'],
  ['SmartPhone', 'Madre'],
  ['Cuaderno', 'Teron'],
  ['Superpulsera Z', 'Teron'],
  ['Hidrostal Z', 'Nereida'],
  ['Insectostal Z', 'Reclutas Skull'],
  ['Caña Vieja', 'Pescador Amateur'],
  ['Caña Buena', 'Pescador profesional'],
  ['MT40 Hidropulso', 'Willy'],
  ['Piedra Eterna', 'Profesor Serbal'],
  ['Normastal Z', 'Profesor Serbal'],
  ['Cuchara Torcida', 'Un investigador'],
  ['Arca de Zygarde', 'Clem'],
  ['xPod Star', 'La recepcionista'],
  ['Ultra Ball', 'Profesor Abedul'],
  ['Star Ball', 'Abedul'],
  ['Hierba Especial', 'Una ciudadana'],
  ['Mega-Aro', 'Profesor Oak'],
  ['Flauta solar', 'Un ciudadano'],
  ['Monedero', 'Un señor del saloon'],
  ['Despertar', 'La recepcionista de la Torre Pokémon'],
]);

const gifts = new Map();

for (const chapter of guide.chapters || []) {
  for (const section of chapter.sections || []) {
    for (const block of section.blocks || []) {
      const original = String(block.text || '');
      if (!GIFTS_RE.test(original)) continue;
      const text = normalize(original);
      for (const item of items) {
        let from = 0;
        let found = false;
        while (!found) {
          const at = text.indexOf(item.key, from);
          if (at < 0) break;
          from = at + item.key.length;
          // Palabra completa (evita "Despertar" dentro de "despertar y capturar").
          const beforeChar = text[at - 1];
          const afterChar = text[at + item.key.length];
          if (/[\p{L}\p{N}]/u.test(beforeChar || '') || /[\p{L}\p{N}]/u.test(afterChar || '')) continue;

          const windowStart = Math.max(0, at - 130);
          const windowText = text.slice(windowStart, at + item.key.length + 40);
          const verb = GIFTS_RE.exec(windowText);
          if (!verb) continue;
          found = true;

          const where = String(section.heading || chapter.title || '').trim();
          const when = String(chapter.title || chapter.part || '').trim();
          const key = `${item.id}:${normalize(where)}`;
          if (gifts.has(key)) continue;

          gifts.set(key, {
            itemId: item.id,
            itemName: item.name,
            // La ventana normalizada conserva la longitud: se usa el texto
            // original para recuperar el nombre con sus mayúsculas.
            who: KNOWN_GIVERS.get(item.name)
              || whoFrom(original.slice(windowStart, at + item.key.length + 40), verb.index)
              || 'Un personaje del juego',
            where,
            when,
            region: String(chapter.region || ''),
            quote: original.length > 260 ? `${original.slice(0, 257)}…` : original,
            source: 'Guía de Pokémon Reloaded incluida en la app',
          });
        }
      }
    }
  }
}

// Regalos dedicados de NPC (scripts GML CreateNPC1/CreateNPC2 + RegalarHabla),
// cruzados con txt_obj.dll y txt_places.dll. Son la fuente más precisa para
// "quién / dónde / cuándo"; la guía solo los complementa.
const NPC_GIFTS = [
  [194, 'Un ciudadano', 'Pueblo Talo', 'Tras liberar a los Slowpoke'],
  [208, 'Un anciano', 'Ciudad Naos', 'Habla con él en la ciudad'],
  [187, 'Un personaje del juego', 'Pueblo Valde', 'Tras detener a los maleantes'],
  [198, 'El Alcalde', 'Ruta 1', 'Tras los fantasmas de Sirio'],
  [164, 'Un personaje del juego', 'Lago Senn'],
  [168, 'Un personaje del juego', 'Casa', 'Tras derrotar a Rosama'],
  [222, 'Un personaje del juego', 'Pueblo Valde'],
  [251, 'Skuiro', 'Ruta 3', 'Tras ayudarle en la Zona Extravío'],
  [168, 'Un personaje del juego', 'Ruta 3'],
  [171, 'Una ciudadana', 'Casa de Pueblo Alba', 'Cuando haya Pokémon enfermos en la Ruta 12'],
  [250, 'Un trabajador', 'Centro Comercial de Ciudad Polar', 'Habla con él en el centro comercial'],
  [248, 'Un trabajador', 'Centro Comercial de Ciudad Polar', 'Cuarto piso (P4)'],
  [169, 'Un personaje del juego', 'Lago Senn'],
  [245, 'Un montañero', 'Ruta 13', 'En la primera sección, al norte, antes de entrar al sector Este'],
  [249, 'Una mujer', 'Zona Volcánica, cerca de Ciudad Rigel', 'Habla con ella en la zona'],
  [230, 'Una exorcista', 'Pueblo Wezen', 'Te la entrega en una casa del pueblo'],
  [244, 'Una chica', 'Pueblo Procyon', 'Habla con ella en el pueblo'],
  [259, 'Un hombre', 'Isla Urano', 'En la casa situada a la izquierda del Centro Pokémon'],
  [207, 'Sachiko', 'Bosque Sirio', 'Tras derrotarla'],
  [261, 'Una mujer', 'Isla Terra', 'Te la entrega en su casa'],
  [262, 'Roco', 'Cueva Paleo', 'Te la entrega al repoblar la cueva con los 9 Pokémon fósiles'],
  [268, 'Un karateka', 'Isla Marte', 'En su casa'],
  [271, 'Lt. Surge', 'Saloon Rigel', 'Tras derrotar a su Gorochu'],
  [274, 'Acromo', 'Centro de Investigación y Tecnología', 'Sótano 2, tras derrotar a Acromo'],
];

const PRECISE_GIFT_IDS = new Set([207, 208, 230, 244, 245, 248, 249, 250, 259, 261, 262, 268, 271, 274]);

for (const [itemId, who, where, when] of NPC_GIFTS) {
  const item = objectData.items.find((candidate) => candidate.id === itemId);
  if (!item) continue;
  if (PRECISE_GIFT_IDS.has(itemId)) {
    for (const [giftKey, gift] of gifts) {
      if (gift.itemId === itemId && /^(un personaje del juego|un personaje)$/i.test(gift.who)) gifts.delete(giftKey);
    }
  }
  const key = `${itemId}:${normalize(where)}`;
  gifts.set(key, {
    itemId,
    itemName: item.name,
    who,
    where,
    when: when || '',
    region: '',
    quote: '',
    source: PRECISE_GIFT_IDS.has(itemId)
      ? 'Wiki Pokémon Reloaded: guía de MT y MO'
      : 'GML CreateNPC1/CreateNPC2 + txt_obj.dll + txt_places.dll',
  });
}

// La Mewtwoita Y no aparece en el suelo: la entrega el comisario Amando
// durante la historia (guía de megapiedras del juego).
{
  const item = objectData.items.find((candidate) => candidate.name === 'Mewtwoita Y');
  if (item) {
    gifts.set(`${item.id}:durante-la-historia`, {
      itemId: item.id,
      itemName: item.name,
      who: 'Comisario Amando',
      where: 'Durante la historia',
      when: '',
      region: '',
      quote: '',
      source: 'Guía de megapiedras de Pokémon Reloaded',
    });
  }
}

const result = {
  version: 1,
  source: 'src/data/guide.json ( guía real del juego )',
  count: gifts.size,
  gifts: [...gifts.values()].sort((a, b) => a.itemName.localeCompare(b.itemName, 'es')),
};

const outFile = path.join(ROOT, 'src/data/itemGifts.json');
fs.writeFileSync(outFile, `${JSON.stringify(result, null, 2)}\n`);
console.log('[Reloadex] regalos de objetos extraídos:', outFile, `(${result.count})`);
for (const gift of result.gifts.filter((g) => /master ball|cuchara|supercaña/i.test(g.itemName)).slice(0, 8)) {
  console.log(`  ${gift.itemName} — ${gift.who} — ${gift.where} — ${gift.when}`);
}
