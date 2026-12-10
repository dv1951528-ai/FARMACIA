import assert from 'node:assert/strict';
import { test } from 'node:test';
import { distanceKm, pharmaciesFor } from '../src/pharmacies.js';

const pharmacies = [
  { id: 'far', name: 'Lejana', latitude: 20.5, longitude: -100, stock: { m1: 5 } },
  { id: 'near', name: 'Cercana', latitude: 20.39, longitude: -99.99, stock: { m1: 20, m2: 3 } },
  { id: 'none', name: 'Sin stock', latitude: 20.389, longitude: -99.99, stock: { m2: 1 } },
  { id: 'bad', name: 'Sin coordenadas', latitude: null, longitude: null, stock: { m1: 9 } },
];

test('distance uses the haversine formula', () => {
  assert.equal(Math.round(distanceKm({ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 1 })), 111);
});

test('pharmacies with the medication come first, then nearest, and invalid locations are skipped', () => {
  const origin = { latitude: 20.39, longitude: -99.99 };
  const list = pharmaciesFor(pharmacies, 'm1', origin);
  assert.deepEqual(list.map((item) => item.id), ['near', 'far', 'none']);
  assert.deepEqual(list.map((item) => item.units), [20, 5, 0]);
  assert.equal(list[0].source, pharmacies[1]);
});

test('without a medication the units count stocked products', () => {
  assert.deepEqual(pharmaciesFor(pharmacies, '').map((item) => [item.id, item.units]), [['near', 2], ['far', 1], ['none', 1]]);
});
