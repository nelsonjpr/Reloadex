import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import test from 'node:test';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const frontendData = path.join(frontendRoot, 'src', 'data');
const backendData = path.resolve(frontendRoot, '..', 'Backend', 'data');
const readJson = (root, name) =>
  JSON.parse(readFileSync(path.join(root, `${name}.json`), 'utf8'));
const dtIds = readFileSync(
  path.join(frontendRoot, 'scripts', 'data', 'dtMoves.txt'),
  'utf8',
).split(/\r?\n/).map((line) => line.trim().match(/^(\d+)\s+/))
  .filter(Boolean).map((match) => Number(match[1]));

test('all game-listed DTs are categorized as DT without turning MOs into DTs', () => {
  assert.equal(dtIds.length, 173);
  assert.equal(new Set(dtIds).size, dtIds.length);

  for (const root of [frontendData, backendData]) {
    const moves = readJson(root, 'moveCatalog').moves;
    const byId = new Map(moves.map((move) => [move.internalId, move]));
    const catalogDtIds = moves.filter((move) => move.categoryKey === 'DT')
      .map((move) => move.internalId).sort((a, b) => a - b);

    assert.deepEqual(catalogDtIds, [...dtIds].sort((a, b) => a - b));
    assert.equal(byId.get(37)?.categoryKey, 'MO');
    assert.equal(byId.get(258)?.categoryKey, 'DT');
    assert.equal(byId.get(267)?.categoryKey, 'DT');
    assert.equal(byId.get(496)?.categoryKey, 'DT');
  }
});
