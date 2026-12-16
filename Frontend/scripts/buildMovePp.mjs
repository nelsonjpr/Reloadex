// Genera los costes de PP REALES de Pokémon Reloaded.
//
// Fuentes (GML extraídos del gamedata del EXE por extractGameScripts.py):
//   TheoricPPAtack     (ID 9885) -> coste teórico por ID interno de movimiento
//   PPAtack            (ID 9197) -> si el movimiento tiene potencia variable,
//                                   coste = floor((teórico + potencia base) / 2)
//   VariablePowerAttack(ID 10011) -> IDs con potencia variable
//   TheoricBaseAttack  (ID 9884) -> potencia base teórica
//   PP_ZAttack         (ID 9196) -> coste de los movimientos Z
//
// Regenerar con: node scripts/buildMovePp.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPTS = path.join(ROOT, 'scripts/game-scripts-extra');
const OUTPUT = path.join(ROOT, 'src/data/movePp.json');

const read = (name) => fs.readFileSync(path.join(SCRIPTS, `${name}.gml.txt`), 'utf8');

const parseReturns = (src) => {
  const table = {};
  // El GML es inconsistente con el terminador: algunas entradas acaban en `;`
  // y otras enlazan el siguiente `if` inmediatamente. Admitimos ambos formatos
  // para no perder costes válidos en mitad de la tabla.
  for (const match of src.matchAll(/if\(argument0=(\d+)\)return\(?(-?\d+)\)?;?/g)) {
    table[match[1]] = Number(match[2]);
  }
  return table;
};

const theoricCost = parseReturns(read('TheoricPPAtack'));
const theoricPower = parseReturns(read('TheoricBaseAttack'));
const variableIds = new Set(
  [...read('VariablePowerAttack').matchAll(/\bAT=(\d+)\b/g)].map((m) => Number(m[1])),
);
const zCosts = parseReturns(read('PP_ZAttack'));

const costs = {};
for (const [id, raw] of Object.entries(theoricCost)) {
  const moveId = Number(id);
  // El propio PPAtack excluye al ID 855 del promedio pese a ser variable.
  costs[id] = variableIds.has(moveId) && moveId !== 855
    ? Math.floor((raw + (theoricPower[id] ?? 0)) / 2)
    : raw;
}

const ids = Object.keys(costs).map(Number).sort((a, b) => a - b);
const payload = {
  source: 'GameMaker gamedata: TheoricPPAtack (9885) + PPAtack (9197) + VariablePowerAttack (10011) + PP_ZAttack (9196)',
  note: 'Coste de PP por uso en Reloaded; el PP máximo se calcula por Pokémon con PPMPokemon (9198).',
  costs,
  zCosts,
};

fs.writeFileSync(OUTPUT, `${JSON.stringify(payload, null, 2)}\n`);

console.log(`Costes PP: ${ids.length} movimientos (IDs ${ids[0]}-${ids[ids.length - 1]})`);
console.log('Ejemplos:', [1, 2, 3, 25, 123, 855, 864, 865, 866].map((id) => `${id}=${costs[id]}`).join(', '));
console.log(`Coste máximo: ${Math.max(...ids.map((id) => costs[id]))}`);
console.log(`Movimientos Z: ${Object.keys(zCosts).length}`);
console.log(`-> ${OUTPUT}`);
