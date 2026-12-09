import assert from 'node:assert/strict';
import test from 'node:test';

import { completeMissingPokemonTypes } from '../src/api/datasetCompletion.js';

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
