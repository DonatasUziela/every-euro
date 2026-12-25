import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseRoute, routes } from '../src/features/routing.ts';

test('spend links distinguish all, unassigned and a monthly envelope', () => {
  assert.deepEqual(parseRoute('#spend'), { page: 'spend' });
  assert.deepEqual(parseRoute('#spend/unassigned'), {
    page: 'spend',
    envelopeFilter: 'unassigned',
  });
  const hash = routes.envelope('2026-12-01', 'food-1');
  assert.equal(hash, '#spend/2026-12-01/food-1');
  assert.deepEqual(parseRoute(hash), {
    page: 'spend',
    month: '2026-12-01',
    envelopeFilter: 'food-1',
  });
});

test('yearly links accept an optional four-digit year', () => {
  assert.equal(parseRoute('#yearly').page, 'yearly');
  assert.equal(parseRoute('#yearly').year, undefined);
  assert.equal(routes.year(7), '#yearly/0007');
  assert.deepEqual(parseRoute('#yearly/0007'), { page: 'yearly', year: 7 });
});

test('empty, unknown and malformed hashes fall back to Budget', () => {
  for (const hash of [
    '',
    '#budget',
    '#unknown',
    '#spend/2026-13-01/id',
    '#spend/2026-01-02/id',
    '#yearly/26',
  ]) {
    assert.equal(parseRoute(hash).page, 'budget', hash);
  }
});
