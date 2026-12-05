// Genera el catálogo de misiones de Pokémon Reloaded desde la fuente real:
//  - txt_quests.dll (textos en español del juego)
//  - GML incrustado en el EXE: TituloMision, DescribeMision, ResolucionMision,
//    ObjetivosMision y TipoMision (extraídos con extractGameScripts.py).
// Regenerar con: node scripts/buildQuests.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeFile } from './decodeReloaded.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const SCRIPTS = path.join(HERE, 'game-scripts');
const TEXTS = 'D:/Juegos/Reloaded/data/text/es/txt_quests.dll';

const readGml = (name) => fs.readFileSync(path.join(SCRIPTS, `${name}.gml.txt`), 'utf8');
const LINES = decodeFile(TEXTS);
const line = (n) => String(LINES[Number(n) - 1] || '').trim();

// Los textos del juego usan $par1$/$par2$/$par3$ para contadores y nombres que
// se resuelven en ejecución. En la ficha se deja una lectura en español claro.
const OVERRIDES = new Map([
  ['Vencer a Líder $par1$', 'Vencer al líder de gimnasio'],
  ['El Profesor Abedul va a repoblar una zona con $par1$ salvajes.', 'El Profesor Abedul va a repoblar una zona con Pokémon salvajes.'],
  ['Ahora es posible encontrar $par1$ salvajes en la Región Star.', 'Ahora es posible encontrar Pokémon salvajes en la Región Star.'],
  ['Entregar al profesor un $par1$', 'Entregar al profesor el Pokémon indicado'],
  ['Traer un $par1$', 'Traer el Pokémon indicado'],
  ['Capturar a $par1$', 'Capturar el Pokémon indicado'],
  ['Mostrar $par1$ a Gordon', 'Mostrar el Pokémon indicado a Gordon'],
  ['Obtener $par1$', 'Obtener el objeto indicado'],
  ['Vencer a $par1$', 'Vencer al adversario indicado'],
]);

// El juego devuelve «¡Objetivos cumplidos!» en las misiones cuyo cierre no
// necesita texto propio. Para que la ficha explique cómo se resuelven, se
// completa con datos que ya están en la descripción, los objetivos o la guía.
// Solo se aplican cuando la resolución original es genérica o está vacía.
const RESOLUTION_OVERRIDES = new Map([
  ['Q002', 'Vence al líder del Gimnasio de Ciudad Spica para obtener la Medalla Pedrusco.'],
  ['Q005', 'Vence al líder del Gimnasio de Ciudad Naos para obtener la Medalla Aguacero.'],
  ['Q007', 'Vence al líder del Gimnasio de Ciudad Sirio para obtener la Medalla Misterio.'],
  ['Q010', 'Encuentra los 5 paquetes ocultos repartidos entre la Ruta 11, la Ruta 13 y la Cueva Helada, entrégalos y podrás entrar al Gimnasio Deneb.'],
  ['Q011', 'Vence al líder del Gimnasio de Ciudad Deneb para obtener la Medalla Iceberg.'],
  ['Q014', 'Consigue la MT45 en la Tienda Secreta, enseña Daño Secreto a un Pokémon y úsalo para construir una Base Secreta.'],
  ['Q015', 'Vence al líder del Gimnasio de Ciudad Vega para obtener la Medalla Secuoya.'],
  ['Q018', 'Vence al líder del Gimnasio de Ciudad Rigel para obtener la Medalla Llama.'],
  ['Q020', 'Explora la Central Eléctrica, la Cueva Caliente y la Cueva Vendaval, encuentra las 3 armas y entra al Gimnasio Polar.'],
  ['Q021', 'Vence al líder del Gimnasio de Ciudad Polar para obtener la Medalla Fábula.'],
  ['Q024', 'Visita el Banco Star en Ciudad Antares y crea una cuenta.'],
  ['Q025', 'Vence al líder del Gimnasio de Ciudad Antares para obtener la Medalla Psíquica.'],
  ['Q026', 'Llega a Isla Sol, cruza la Calle Victoria, entra a la Liga Pokémon y vence al Alto Mando y al Campeón para ganar la Liga Pokémon Star.'],
  ['Q027', 'Encuentra a los 8 líderes de Kanto y vence a cada uno para reunir sus medallas.'],
  ['Q028', 'Encuentra a los 8 líderes de Johto y vence a cada uno para reunir sus medallas.'],
  ['Q029', 'Encuentra a los 8 líderes de Hoenn y vence a cada uno para reunir sus medallas.'],
  ['Q030', 'Encuentra a los 8 líderes de Sinnoh y vence a cada uno para reunir sus medallas.'],
  ['Q034', 'Viaja a Isla Sol, entra a la Liga Kanto y vence al Alto Mando y al Campeón.'],
  ['Q035', 'Consigue el Ticket Solar en Isla Mercurio y reúne los sellos de las islas Mercurio, Venus, Terra, Marte, Júpiter, Saturno, Urano y Neptuno para poder viajar en barco.'],
  ['Q036', 'Viaja a Isla Sol, entra a la Liga Johto y vence al Alto Mando y al Campeón.'],
  ['Q037', 'Pesca un Magikarp, muéstraselo al pescador de Isla Júpiter y cumple sus requisitos: que sea insuperable y presentarlo en primera posición.'],
  ['Q038', 'Pesca un Whiscash, muéstraselo al pescador de Isla Júpiter y cumple sus requisitos: que sea insuperable y presentarlo en primera posición.'],
  ['Q039', 'Viaja a Isla Sol, entra a la Liga Hoenn y vence al Alto Mando y al Campeón.'],
  ['Q040', 'Explora el Laboratorio Voltio en Isla Saturno y vence a Lectro para conseguir la última medalla de Sinnoh.'],
  ['Q041', 'Viaja a Isla Sol, entra a la Liga Sinnoh y vence al Alto Mando y a la Campeona.'],
  ['Q042', 'Gana dos veces cada una de las ligas (Star, Kanto, Johto, Hoenn y Sinnoh); así Treto te llamará para abrir el Frente de Batalla.'],
  ['Q043', 'Entra al Bosque Místico y vence a los 7 entrenadores fuertes.'],
  ['Q044', 'Vence a los 7 entrenadores que han venido desde Sinnoh.'],
  ['Q046', 'Encuentra a los líderes de Teselia y vence a cada uno para reunir sus medallas.'],
  ['Q047', 'Viaja a Isla Sol, entra a la Liga Teselia y vence al Alto Mando y a la Campeona.'],
  ['Q051', 'Encuentra a los líderes de Kalos y vence a cada uno para reunir sus medallas.'],
  ['Q052', 'Encuentra a los líderes de Alola y vence a cada uno para reunir sus medallas.'],
  ['Q053', 'Viaja a Isla Sol, entra a la Liga Kalos y vence al Alto Mando y a la Campeona.'],
  ['Q054', 'Viaja a Isla Sol, entra a la Liga Alola y vence al Alto Mando y al Campeón.'],
  ['E019', 'Sube al barco de Puerto Luz, llega a Puerto Jungla y habla con Fer.'],
  ['F001', 'Gana las carreras de Pokémon Race en Ciudad Vega en las categorías Amateur, Profesional y Experto con un Pokémon veloz; la guía indica un mínimo de 220 puntos de Velocidad.'],
  ['F002', 'Participa en Pokémon Flygol en Isla Urano, gana 5 eventos y vence a Pegaso, Alana y Gerania.'],
  ['F003', 'Accede al Parque Caloris en Isla Mercurio, participa en el Concurso de Bichos y gánalo sin ser descalificado.'],
  ['F004', 'Accede al Dojo Marte en Isla Marte y gana el evento con Hitmonlee, Hitmonchan y Hitmontop sin caer debilitado.'],
  ['F005', 'Accede a la Universidad de Isla Júpiter, aprueba el examen de acceso y supera los grados D, C, B, A y S sin copiar.'],
  ['F006', 'Llega al Frente de Batalla, visita la Cúpula de Eventos y presencia la inauguración del Frente Star.'],
  ['F007', 'Visita el Frente Norte, Oeste y Este, la Cafetería Primera Línea, la Cueva Retaguardia, el Salón de Récords y las casas de los Maestros Planta, Fuego y Agua.'],
  ['F008', 'Gana eventos del Palacio, incluidos Palacio 50, Palacio Libre y Palacio 100, y consigue los Símbolos de Plata, Oro y Platino.'],
  ['F009', 'Gana el Súper Torneo, el Mega Torneo y el Ultra Torneo del Frente, y consigue los Símbolos de Plata, Oro y Platino.'],
  ['F010', 'Gana la Fábrica Electrón, la Fábrica Neutrón y la Fábrica Protón, y consigue los Símbolos de Plata, Oro y Platino.'],
  ['F011', 'Supera la Supervivencia Desesperada, la Supervivencia del Miedo y la Supervivencia Angustiosa, y consigue los Símbolos de Plata, Oro y Platino.'],
  ['F012', 'Gana las Zonas Uno, Tres y Seis de La Zona, y consigue los Símbolos de Plata, Oro y Platino.'],
  ['F013', 'Gana la Torre Estrato, la Torre Meso y la Torre Exo, y consigue los Símbolos de Plata, Oro y Platino.'],
  ['F014', 'Gana los eventos del Infierno del Frente y consigue los Símbolos de Plata, Oro y Platino para abrir la Puerta Infernal.'],
  ['F015', 'Visita la Cafetería Primera Línea y vuelve a vencer a los líderes de Gimnasio.'],
]);

const isGenericResolution = (value) => {
  const text = String(value || '').trim();
  return !text || /^¡Objetivos cumplidos!?$/i.test(text);
};

const resolveText = (raw) => {
  let value = String(raw || '').trim();
  if (OVERRIDES.has(value)) return OVERRIDES.get(value);
  // Contadores: «Encontrar paquetes ($par1$/5)» -> «Encontrar paquetes (5)».
  value = value.replace(/\(\$par1\$\/(\d+)\)/g, '($1)');
  value = value.replace(/\s*\(\$par1\$\/\$par2\$\)/g, '');

  let noun = 'objetivo';
  if (/salvajes/i.test(value)) noun = 'Pokémon salvaje';
  else if (/l[ií]der/i.test(value)) noun = 'líder';
  else if (/entrenadores|motoristas|team skull|ultraentes|enemigos/i.test(value)) noun = 'adversario';
  else if (/f[oó]siles/i.test(value)) noun = 'fósil';
  else if (/captur|entregar|mostrar|traer/i.test(value)) noun = 'Pokémon indicado';
  else if (/obtener|cristales|c[eé]lulas|anillos|pendientes|vasijas|pergaminos| cetros/i.test(value)) noun = 'objeto indicado';
  return value.replace(/\$par[123]\$/g, noun);
};

// Cada `if(QST=n)` del GML devuelve el número de línea del DLL. Se toma la
// primera rama; las variantes dinámicas comparten el mismo texto base.
function parseTextScript(name) {
  const src = readGml(name);
  const marks = [...src.matchAll(/if\(QST=(\d+)\)/g)];
  const result = new Map();
  marks.forEach((mark, index) => {
    const id = Number(mark[1]);
    if (result.has(id)) return;
    const end = index + 1 < marks.length ? marks[index + 1].index : src.length;
    const block = src.slice(mark.index + mark[0].length, end);
    const call = /ex\(9881,(\d+)\)/.exec(block);
    result.set(id, call ? resolveText(line(Number(call[1]))) : '');
  });
  return result;
}

const titles = parseTextScript('TituloMision');
const descriptions = parseTextScript('DescribeMision');
const resolutions = parseTextScript('ResolucionMision');

// Objetivos: `ObjetivosMision(QST, 0)` da el número de entradas, los índices
// positivos dan el texto y los negativos el tipo (1 normal, 2 opcional,
// 3 restricción). Algunas entradas tienen ramas anidadas; por eso se lee todo
// el bloque hasta el siguiente `if(OBJ=n)` y se toma la primera línea del DLL.
const goalsSrc = readGml('ObjetivosMision');
const splitAt = goalsSrc.indexOf('if(OBJ<0 && OBJ>=-(12))');
const positiveSrc = goalsSrc.slice(0, splitAt);
const negativeSrc = goalsSrc.slice(splitAt);
const countsSrc = positiveSrc.slice(
  positiveSrc.indexOf('if(OBJ=0){'),
  positiveSrc.indexOf('if(QST=1){', positiveSrc.indexOf('if(OBJ=0){')),
);
const counts = new Map(
  [...countsSrc.matchAll(/if\(QST=(\d+)\)return\((\d+)\)/g)]
    .map((match) => [Number(match[1]), Number(match[2])]),
);

function parseGoals(section) {
  const result = new Map();
  const marks = [...section.matchAll(/if\(QST=(\d+)\)\{/g)];
  marks.forEach((mark, index) => {
    const id = Number(mark[1]);
    if (result.has(id)) return;
    const end = index + 1 < marks.length ? marks[index + 1].index : section.length;
    const block = section.slice(mark.index + mark[0].length, end);
    const entries = new Map();
    const objMarks = [...block.matchAll(/if\(OBJ=(\d+)\)/g)];
    objMarks.forEach((objMark, objIndex) => {
      const objEnd = objIndex + 1 < objMarks.length ? objMarks[objIndex + 1].index : block.length;
      const chunk = block.slice(objMark.index + objMark[0].length, objEnd);
      const call = /ex\(9881,(\d+)\)/.exec(chunk);
      const value = /return\(\((\d+)\)\)/.exec(chunk);
      entries.set(Number(objMark[1]), call ? resolveText(line(Number(call[1]))) : value ? Number(value[1]) : null);
    });
    result.set(id, entries);
  });
  return result;
}

const goalTexts = parseGoals(positiveSrc);
const goalTypes = parseGoals(negativeSrc);
const KIND = { 1: 'objetivo', 2: 'opcional', 3: 'restriccion' };
const GROUPS = [
  { key: 'principales', label: 'Historia principal', prefix: 'Q' },
  { key: 'elite', label: 'Escuadrón Élite', prefix: 'E' },
  { key: 'frente', label: 'Retos del Frente', prefix: 'F' },
];

const groupFor = (id) => {
  if (id < 100) return { ...GROUPS[0], number: id };
  if (id < 2000) return { ...GROUPS[1], number: id - 1000 };
  return { ...GROUPS[2], number: id - 3000 };
};
const pad = (n) => String(n).padStart(3, '0');

const stats = { total: 0, principales: 0, elite: 0, frente: 0, objetivos: 0, opcionales: 0, restricciones: 0 };
const quests = [...titles.keys()].sort((a, b) => a - b).map((id) => {
  const group = groupFor(id);
  const totalGoals = counts.get(id) || 0;
  const goals = [];
  for (let index = 1; index <= totalGoals; index += 1) {
    const text = goalTexts.get(id)?.get(index);
    const kind = KIND[goalTypes.get(id)?.get(index)] || 'objetivo';
    if (!text) continue;
    goals.push({ text, kind });
    if (kind === 'opcional') stats.opcionales += 1;
    else if (kind === 'restriccion') stats.restricciones += 1;
    else stats.objetivos += 1;
  }
  stats.total += 1;
  stats[group.key === 'principales' ? 'principales' : group.key] += 1;
  const questId = `${group.prefix}${pad(group.number)}`;
  const gameResolution = resolutions.get(id) || '';
  return {
    id: questId,
    gameId: id,
    group: group.key,
    groupLabel: group.label,
    title: titles.get(id) || '',
    description: descriptions.get(id) || '',
    objectives: goals,
    resolution: isGenericResolution(gameResolution)
      ? (RESOLUTION_OVERRIDES.get(questId) || gameResolution)
      : gameResolution,
  };
});

const result = {
  version: 1,
  source: 'txt_quests.dll + GML del juego (TituloMision, DescribeMision, ObjetivosMision, ResolucionMision)',
  stats,
  groups: GROUPS,
  quests,
};

const payload = `${JSON.stringify(result, null, 2)}\n`;
// El frontend usa src/data en desarrollo, pero la app y la API sirven el
// documento canónico de Backend/data. Se escriben los dos para que las
// resoluciones no se queden solo en el bundle del editor.
const outputs = [
  path.join(ROOT, 'src/data/quests.json'),
  path.resolve(ROOT, '..', 'Backend', 'data', 'quests.json'),
];
for (const outFile of outputs) fs.writeFileSync(outFile, payload);
console.log('[Reloadex] misiones generadas:', outputs.join(' · '));
console.log(stats);
for (const name of ['Caso Gripherial', 'Repoblación Inicial', 'Cafetería Primera Línea']) {
  const q = quests.find((candidate) => candidate.title === name);
  if (q) console.log(`  ${q.id} ${q.title}: ${q.objectives.length} pasos`);
}
