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
  [100857, { hp: 86, attack: 88, defense: 92, spAttack: 129, spDefense: 86, speed: 126 }],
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
      const total = Object.values(stats).reduce((sum, value) => sum + value, 0);
      assert.equal(total, [630, 607].includes(total) ? total : 575);
    }
  }
});

test('Mega Meowstic shares the GML table registered under its other internal ID', () => {
  const expected = { hp: 74, attack: 48, defense: 106, spAttack: 143, spDefense: 101, speed: 124 };
  for (const root of [path.join(frontendRoot, 'src', 'data'), backendData]) {
    const record = readDataset(root, 'reloadex').find((pokemon) => pokemon.id === 100879);
    assert.ok(record, 'missing Mega Meowstic record');
    assert.equal(record.name, 'Mega Meowstic');
    assert.deepEqual(record.stats, expected);
    assert.equal(record.statsSource, 'game-gml-shared-form');
  }
});

test('megas without their own GML table report the base-alias source', () => {
  for (const root of [path.join(frontendRoot, 'src', 'data'), backendData]) {
    const records = readDataset(root, 'reloadex');
    for (const id of [100992, 100993]) {
      const record = records.find((pokemon) => pokemon.id === id);
      assert.ok(record, `missing Pokémon record ${id}`);
      assert.equal(record.statsSource, 'game-gml-alias-base');
    }
  }
});

test('Urshifu forms use the types evidenced by game evolution and GML, without invented Mega stats', () => {
  const expectedTypes = new Map([
    [2236, ['fighting', 'dark']],
    [2237, ['fighting', 'water']],
    [102236, ['fighting', 'dark']],
    [102237, ['fighting', 'water']],
  ]);
  for (const root of [path.join(frontendRoot, 'src', 'data'), backendData]) {
    const records = readDataset(root, 'reloadex');
    const index = readDataset(root, 'pokemonIndex');
    for (const [id, types] of expectedTypes) {
      const record = records.find((pokemon) => pokemon.id === id);
      const indexed = index.find((pokemon) => pokemon.id === id);
      assert.ok(record, `missing Pokémon record ${id}`);
      assert.ok(indexed, `missing index record ${id}`);
      assert.deepEqual(record.types, types);
      assert.deepEqual(indexed.types, types);
    }
    for (const id of [102236, 102237]) {
      const record = records.find((pokemon) => pokemon.id === id);
      const indexed = index.find((pokemon) => pokemon.id === id);
      assert.equal(record.stats, null);
      assert.equal(record.statsSource, 'unavailable-new-game-gml');
      assert.equal(indexed.stats, null);
    }
  }
});

test('special mega names and types match the game text and the game wiki', () => {
  const expected = new Map([
    [100026, { name: 'Mega Raichu Z', types: ['electric', 'fighting'] }],
    [150026, { name: 'Mega Raichu X', types: ['electric'] }],
    [200026, { name: 'Mega Raichu Y', types: ['electric'], form: 'mega' }],
    [102001, { name: 'Mega Raichu A', types: ['electric', 'psychic'] }],
    [102247, { name: 'Mega Black Tyranitar', types: ['dark', 'fire'] }],
    [102248, { name: 'Mega Dark Mewtwo X', types: ['psychic', 'fighting'] }],
    [202248, { name: 'Mega Dark Mewtwo Y', types: ['psychic', 'dark'], form: 'mega' }],
    [100358, { name: 'Mega Chimeco', types: ['psychic'] }],
    [100952, { name: 'Mega Golisopod', types: ['bug', 'steel'] }],
    [2247, { name: 'Black Tyranitar', types: ['dark', 'fire'] }],
    [2248, { name: 'Dark Mewtwo', types: ['psychic', 'dark'] }],
    [2249, { name: 'Dark Mewthree', types: ['unknown'] }],
  ]);
  for (const root of [path.join(frontendRoot, 'src', 'data'), backendData]) {
    const records = readDataset(root, 'reloadex');
    const index = readDataset(root, 'pokemonIndex');
    for (const [id, want] of expected) {
      const record = records.find((pokemon) => pokemon.id === id);
      const indexed = index.find((pokemon) => pokemon.id === id);
      assert.ok(record, `missing Pokémon record ${id}`);
      assert.ok(indexed, `missing index record ${id}`);
      assert.equal(record.name, want.name);
      assert.equal(indexed.name, want.name);
      assert.deepEqual(record.types, want.types);
      assert.deepEqual(indexed.types, want.types);
      if (want.form) assert.equal(record.form, want.form);
    }
  }
});
