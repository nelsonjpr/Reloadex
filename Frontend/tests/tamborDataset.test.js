import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import test from 'node:test';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const backendData = path.resolve(frontendRoot, '..', 'Backend', 'data');
const readDataset = (root, name) =>
  JSON.parse(readFileSync(path.join(root, `${name}.json`), 'utf8'));

test('bundled move catalog does not classify Drum as a Technical Disc', () => {
  const catalog = readDataset(backendData, 'moveCatalog');
  const drum = catalog.moves.find((move) => move.internalId === 238);

  assert.ok(drum);
  assert.equal(drum.name, 'Tambor');
  assert.equal(drum.id, 'AT238');
  assert.equal(drum.categoryKey, 'OTROS');
});

test('bundled learnsets do not grant Drum as a Technical Disc', () => {
  const learnsets = readDataset(backendData, 'learnsets');

  for (const pokemon of Object.values(learnsets.byPokemon)) {
    assert.equal(
      pokemon.dt.some(([moveId]) => moveId === 238),
      false,
    );
  }
});
