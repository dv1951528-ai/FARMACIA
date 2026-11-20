import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPatientApi, nextDoseAt, scopePatient, treatmentStatus } from '../src/patient.js';

const rx = { id: 'rx-a', patientId: 'a', medicationId: 'm1', startDate: '2026-09-23T08:00:00.000Z', frequencyHours: 8 };
test('next dose respects start, interval and end without treating future treatments as active', () => {
  const before = Date.parse('2026-09-23T07:00:00Z');
  assert.equal(treatmentStatus(rx, before), 'Próximo');
  assert.equal(nextDoseAt(rx, before), rx.startDate);
  assert.equal(treatmentStatus(rx, Date.parse(rx.startDate)), 'Vigente');
  assert.equal(nextDoseAt(rx, Date.parse(rx.startDate)), '2026-09-23T16:00:00.000Z');
  assert.equal(nextDoseAt({ ...rx, endDate: '2026-09-23T12:00:00Z' }, Date.parse(rx.startDate)), null);
  assert.equal(treatmentStatus({ ...rx, endDate: rx.startDate }, Date.parse('2026-09-24T00:00:00Z')), 'Finalizado');
  assert.equal(nextDoseAt({ ...rx, frequencyHours: 0 }), null);
});

test('patient projection excludes other prescriptions, alerts, medications and records', () => {
  const data = scopePatient({ prescriptions: [rx, { ...rx, id: 'rx-b', patientId: 'b', medicationId: 'm2' }], medications: [{ id: 'm1' }, { id: 'm2' }], alerts: [{ patientId: 'a', prescriptionId: 'rx-a' }, { patientId: 'b', prescriptionId: 'rx-b' }], records: [{ prescriptionId: 'rx-a' }, { prescriptionId: 'rx-b' }] }, 'a');
  for (const list of Object.values(data)) assert.equal(list.length, 1);
  assert.equal(data.records[0].prescriptionId, 'rx-a');
});

test('patient API scopes every clinical list and requests only related medication details', async () => {
  const calls = [];
  const client = createPatientApi('http://inventory', 'http://adherence', async (url) => {
    calls.push(url);
    const path = new URL(url).pathname;
    return Response.json(path === '/prescriptions' ? [rx] : path === '/medications/m1' ? { id: 'm1' } : []);
  });
  const result = await client.load('a');
  assert.equal(result.prescriptions.length, 1);
  assert.deepEqual(calls, ['http://inventory/prescriptions?patientId=a', 'http://adherence/alerts/due?patientId=a', 'http://adherence/adherence?patientId=a', 'http://inventory/medications/m1']);
  await assert.rejects(client.load(''), /Selecciona/);
});

test('failed writes reject without inventing a confirmation', async () => {
  const client = createPatientApi('', '', async () => Response.json({ message: 'Servicio no disponible' }, { status: 500 }));
  await assert.rejects(client.confirm({ prescriptionId: rx.id, scheduledAt: rx.startDate }, 'taken', ''), /Servicio no disponible/);
});

test('confirmation sends the scheduled dose and requires a valid matching response', async () => {
  const alert = { prescriptionId: rx.id, scheduledAt: rx.startDate };
  const client = createPatientApi('', '', async (url, options) => {
    assert.equal(url, '/adherence'); assert.equal(options.method, 'POST');
    const body = JSON.parse(options.body);
    assert.deepEqual(body, { ...alert, status: 'ignored', notes: 'Nota de prueba' });
    return Response.json({ id: 'record-1', ...body });
  });
  assert.equal((await client.confirm(alert, 'ignored', 'Nota de prueba')).id, 'record-1');
  const invalid = createPatientApi('', '', async () => Response.json({}));
  await assert.rejects(invalid.confirm(alert, 'taken', ''), /verificar/);
  await assert.rejects(invalid.confirm(alert, 'unknown', ''), /Estado/);
});
