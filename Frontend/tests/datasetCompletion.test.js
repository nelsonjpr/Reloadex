import assert from 'node:assert/strict';
import test from 'node:test';

import {
  completeCanonicalMoveData,
  completeMissingPokemonTypes,
} from '../src/api/datasetCompletion.js';

test('fills a missing type from the bundled snapshot without changing other data', () => {
  const cached = [{ id: 2059, name: 'Titaneon', types: [] }];
  const bundled = [{ id: 2059, name: 'Titaneon', types: ['steel'] }];

  const result = completeMissingPokemonTypes(cached, bundled);

  assert.deepEqual(result[0], { id: 2059, name: 'Titaneon', types: ['steel'] });
  assert.deepEqual(cached[0].types, []);
});

test('preserves non-empty API types instead of replacing them with bundled values', () => {
  const response = [{ id: 2059, name: 'Titaneon', types: ['unknown'] }];
  const bundled = [{ id: 2059, name: 'Titaneon', types: ['steel'] }];

  const result = completeMissingPokemonTypes(response, bundled);

  assert.deepEqual(result[0].types, ['unknown']);
  assert.equal(result[0], response[0]);
});

test('leaves entries without a matching bundled type unchanged', () => {
  const response = [{ id: 42, name: 'Unmapped Pokémon' }];

  const result = completeMissingPokemonTypes(response, []);

  assert.deepEqual(result, response);
  assert.equal(result[0], response[0]);
});

test('corrects the stale server category for Drum without replacing its other fields', () => {
  const response = {
    moves: [{ id: 'DT238', internalId: 238, name: 'Tambor', categoryKey: 'DT', power: 100 }],
  };
  const bundled = {
    moves: [{ id: 'AT238', internalId: 238, name: 'Tambor', categoryKey: 'OTROS' }],
  };

  const result = completeCanonicalMoveData('moveCatalog', response, bundled);

  assert.deepEqual(result.moves[0], {
    id: 'AT238',
    internalId: 238,
    name: 'Tambor',
    categoryKey: 'OTROS',
    power: 100,
  });
  assert.equal(response.moves[0].categoryKey, 'DT');
});

test('removes stale Drum DT compatibility from server learnsets only', () => {
  const response = {
    byPokemon: {
      1: { dt: [[238], [14]], level: [[31, 238]] },
      4: { dt: [[14]], level: [] },
    },
  };
  const bundled = {
    byPokemon: {
      1: { dt: [[14]] },
      4: { dt: [[14]] },
    },
  };

  const result = completeCanonicalMoveData('learnsets', response, bundled);

  assert.deepEqual(result.byPokemon[1], { dt: [[14]], level: [[31, 238]] });
  assert.deepEqual(result.byPokemon[4], response.byPokemon[4]);
  assert.deepEqual(response.byPokemon[1].dt, [[238], [14]]);
});
