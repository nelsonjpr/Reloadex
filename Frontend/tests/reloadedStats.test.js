import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import test from 'node:test';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const backendData = path.resolve(frontendRoot, '..', 'Backend', 'data');
const readDataset = (root, name) =>
  JSON.parse(readFileSync(path.join(root, `${name}.json`), 'utf8'));

const wikiStats = new Map([
  [100952, { hp: 75, attack: 150, defense: 175, spAttack: 70, spDefense: 120, speed: 40 }],
  [102356, { hp: 68, attack: 65, defense: 90, spAttack: 135, spDefense: 125, speed: 92 }],
  [102398, { hp: 68, attack: 65, defense: 90, spAttack: 135, spDefense: 125, speed: 92 }],
  [102399, { hp: 68, attack: 65, defense: 90, spAttack: 135, spDefense: 125, speed: 92 }],
]);

test('wiki-verified mega stats are present in both bundled datasets and indexes', () => {
  for (const root of [path.join(frontendRoot, 'src', 'data'), backendData]) {
    const records = readDataset(root, 'reloadex');
    const index = readDataset(root, 'pokemonIndex');

    for (const [id, stats] of wikiStats) {
      const record = records.find((pokemon) => pokemon.id === id);
      const indexed = index.find((pokemon) => pokemon.id === id);

      assert.ok(record, `missing Pokémon record ${id}`);
      assert.ok(indexed, `missing index record ${id}`);
      assert.deepEqual(record.stats, stats);
      assert.equal(record.statsSource, 'reloaded-wiki');
      assert.deepEqual(indexed.stats, stats);
      assert.equal(Object.values(stats).reduce((total, value) => total + value, 0), id === 100952 ? 630 : 575);
    }
  }
});
