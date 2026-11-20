import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveApiUrls, downloadCsv } from '../src/platform.js';

test('browser ignores query API overrides; mobile uses its host configuration', () => {
  const search = '?inventory=http://10.0.2.2:4001/&adherence=https://api.example.test';
  assert.equal(resolveApiUrls({ search }).inventoryApi, 'http://localhost:4001');
  assert.deepEqual(resolveApiUrls({ packaged: true, search }), {
    inventoryApi: 'http://10.0.2.2:4001', adherenceApi: 'https://api.example.test',
  });
  assert.equal(resolveApiUrls({ packaged: true, search: '?inventory=javascript:alert(1)' }).inventoryApi, 'http://localhost:4001');
});

test('Android CSV uses the native save picker with the original CSV content', () => {
  const calls = [];
  downloadCsv('historial.csv', '\uFEFF"Paciente"\r\n"Prueba"', {
    FarmaCareNative: { saveCsv: (...args) => calls.push(args) },
  });
  assert.deepEqual(calls, [['historial.csv', '\uFEFF"Paciente"\r\n"Prueba"']]);
});

test('browser CSV still downloads and releases the temporary URL', () => {
  let clicked = false, revoked, blob;
  const anchor = { click() { clicked = true; } };
  downloadCsv('historial.csv', 'contenido', {
    document: { createElement: () => anchor },
    URL: { createObjectURL: (value) => { blob = value; return 'blob:test'; }, revokeObjectURL: (url) => { revoked = url; } },
    setTimeout: (callback) => callback(),
  });
  assert.equal(clicked, true);
  assert.equal(anchor.download, 'historial.csv');
  assert.equal(blob.type, 'text/csv;charset=utf-8');
  assert.equal(revoked, 'blob:test');
});
