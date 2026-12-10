import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

async function request(server, method, pathName, body) {
  return new Promise((resolve, reject) => {
    server.listen(0, () => {
      const { port } = server.address();
      const payload = body ? JSON.stringify(body) : undefined;
      const req = globalThis.fetch(`http://localhost:${port}${pathName}`, {
        method,
        headers: payload ? { 'Content-Type': 'application/json' } : {},
        body: payload
      });

      req
        .then(async (response) => {
          const text = await response.text();
          resolve({
            status: response.status,
            body: text ? JSON.parse(text) : null
          });
        })
        .catch(reject)
        .finally(() => server.close());
    });
  });
}

test('inventory CRUD and adherence alert flow', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'farmaceutica-'));
  process.env.DB_PATH = path.join(dir, 'db.json');
  // Las pruebas nunca deben tocar la base de datos real de Supabase.
  process.env.USE_SUPABASE = 'false';

  const { createInventoryServer } = await import('../src/inventory-service.js');
  const { createAdherenceServer } = await import('../src/adherence-service.js');

  const medication = await request(createInventoryServer(), 'POST', '/medications', {
    name: 'Metformina',
    dose: '850',
    unit: 'mg',
    stock: 30
  });
  assert.equal(medication.status, 201);

  const patient = await request(createInventoryServer(), 'POST', '/patients', {
    name: 'Ana Lopez',
    contact: '+52 555 000 0000'
  });
  assert.equal(patient.status, 201);

  const prescription = await request(createInventoryServer(), 'POST', '/prescriptions', {
    patientId: patient.body.id,
    medicationId: medication.body.id,
    dose: '1 tableta',
    frequencyHours: 8,
    startDate: new Date(Date.now() - 9 * 60 * 60 * 1000).toISOString()
  });
  assert.equal(prescription.status, 201);

  const ownPrescriptions = await request(createInventoryServer(), 'GET', `/prescriptions?patientId=${patient.body.id}`);
  assert.deepEqual(ownPrescriptions.body.map((item) => item.id), [prescription.body.id]);
  assert.deepEqual((await request(createInventoryServer(), 'GET', '/prescriptions?patientId=another-patient')).body, []);
  assert.deepEqual((await request(createInventoryServer(), 'GET', '/prescriptions?patientId=')).body, []);
  assert.equal((await request(createInventoryServer(), 'GET', '/prescriptions')).body.length, 1);

  const alerts = await request(createAdherenceServer(), 'GET', `/alerts/due?patientId=${patient.body.id}`);
  assert.equal(alerts.status, 200);
  assert.equal(alerts.body.length, 1);
  assert.equal(alerts.body[0].reminderCount, 0);

  const reminder = await request(createAdherenceServer(), 'POST', '/reminders', {
    prescriptionId: alerts.body[0].prescriptionId,
    scheduledAt: alerts.body[0].scheduledAt
  });
  assert.equal(reminder.status, 201);
  assert.equal(reminder.body.patientId, patient.body.id);
  assert.equal(reminder.body.recipient, patient.body.contact);

  const remindedAlerts = await request(createAdherenceServer(), 'GET', `/alerts/due?patientId=${patient.body.id}`);
  assert.equal(remindedAlerts.body[0].reminderCount, 1);
  assert.equal(remindedAlerts.body[0].lastReminderAt, reminder.body.sentAt);

  const adherence = await request(createAdherenceServer(), 'POST', '/adherence', {
    prescriptionId: alerts.body[0].prescriptionId,
    scheduledAt: alerts.body[0].scheduledAt,
    status: 'taken'
  });
  assert.equal(adherence.status, 201);
  assert.deepEqual((await request(createAdherenceServer(), 'GET', `/alerts/due?patientId=${patient.body.id}`)).body, []);

  const lateReminder = await request(createAdherenceServer(), 'POST', '/reminders', {
    prescriptionId: alerts.body[0].prescriptionId,
    scheduledAt: alerts.body[0].scheduledAt
  });
  assert.equal(lateReminder.status, 404);

  const duplicate = await request(createAdherenceServer(), 'POST', '/adherence', {
    prescriptionId: alerts.body[0].prescriptionId,
    scheduledAt: alerts.body[0].scheduledAt,
    status: 'taken'
  });
  assert.equal(duplicate.status, 409);

  const invalidDose = await request(createAdherenceServer(), 'POST', '/adherence', {
    prescriptionId: prescription.body.id,
    scheduledAt: new Date(Date.now() + 3600000).toISOString(),
    status: 'taken'
  });
  assert.equal(invalidDose.status, 422);

  const invalidStock = await request(createInventoryServer(), 'PUT', `/medications/${medication.body.id}`, { stock: -1 });
  assert.equal(invalidStock.status, 422);
  const update = await request(createInventoryServer(), 'PUT', `/medications/${medication.body.id}`, { stock: 40 });
  assert.equal(update.body.stock, 40);
  const history = await request(createAdherenceServer(), 'GET', '/adherence');
  assert.equal(history.body.length, 1);
  assert.equal((await request(createAdherenceServer(), 'GET', `/adherence?patientId=${patient.body.id}`)).body.length, 1);
  assert.equal((await request(createAdherenceServer(), 'GET', `/reminders?patientId=${patient.body.id}`)).body.length, 1);
  assert.deepEqual((await request(createAdherenceServer(), 'GET', '/adherence?patientId=another-patient')).body, []);
  const deletion = await request(createInventoryServer(), 'DELETE', `/patients/${patient.body.id}`);
  assert.equal(deletion.status, 409);

  const newPatient = await request(createInventoryServer(), 'POST', '/patients', { name: 'Prueba temporal', contact: 'test@example.com' });
  assert.equal((await request(createInventoryServer(), 'DELETE', `/patients/${newPatient.body.id}`)).status, 204);

  await rm(dir, { recursive: true, force: true });
});

test('Supabase saves and deletes only the requested row, including empty 201 responses', async (context) => {
  const { SupabaseStore } = await import('../src/storage.js');
  const calls = [];
  context.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url, ...options });
    return new Response(null, { status: options.method === 'DELETE' ? 204 : 201 });
  });
  const store = new SupabaseStore({ url: 'https://example.supabase.co', key: 'test-only' });
  await store.save('medications', { id: 'row-id', name: 'Updated' });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].method, 'POST');
  assert.equal(JSON.parse(calls[0].body).id, 'row-id');
  await store.remove('patients', 'patient-id');
  assert.equal(calls[1].url, 'https://example.supabase.co/rest/v1/patients?id=eq.patient-id');
});

test('Concurrent local saves retain changes in both services', async () => {
  const { JsonStore } = await import('../src/storage.js');
  const dir = await mkdtemp(path.join(tmpdir(), 'farmacare-concurrent-'));
  const first = new JsonStore(path.join(dir, 'db.json'));
  const second = new JsonStore(path.join(dir, 'db.json'));
  await first.write({ medications: [], patients: [], prescriptions: [], adherenceRecords: [], reminderRecords: [] });
  await Promise.all([first.save('patients', { id: 'patient' }), second.save('adherenceRecords', { id: 'record', prescriptionId: 'rx', scheduledAt: 'date' })]);
  const data = await first.read();
  assert.equal(data.patients.length, 1);
  assert.equal(data.adherenceRecords.length, 1);
  await rm(dir, { recursive: true, force: true });
});

test('Web Push saves an HTTPS subscription and emits a generic notification', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'farmacare-push-'));
  const old = Object.fromEntries(['DB_PATH','USE_SUPABASE','VAPID_SUBJECT','VAPID_PUBLIC_KEY','VAPID_PRIVATE_KEY','PUSH_ENABLED'].map((key) => [key, process.env[key]]));
  process.env.DB_PATH = path.join(dir, 'db.json');
  process.env.USE_SUPABASE = 'false';
  process.env.VAPID_SUBJECT = 'mailto:test@example.invalid';
  process.env.VAPID_PUBLIC_KEY = 'test-public-key';
  process.env.VAPID_PRIVATE_KEY = 'test-private-key';
  process.env.PUSH_ENABLED = 'true';
  const { JsonStore } = await import('../src/storage.js');
  const store = new JsonStore(process.env.DB_PATH);
  const now = new Date();
  const startDate = new Date(now.getTime() - 2 * 60 * 60 * 1000).toISOString();
  const patient = { id: 'demo-patient', name: 'Paciente ficticio', contact: '' };
  const medication = { id: 'demo-medication', name: 'Medicamento de demostración' };
  const prescription = { id: 'demo-prescription', patientId: patient.id, medicationId: medication.id, dose: '1 unidad', frequencyHours: 1, startDate };
  await store.write({ patients: [patient], medications: [medication], prescriptions: [prescription], pharmacies: [], adherenceRecords: [], reminderRecords: [], pushSubscriptions: [] });
  const sent = [];
  const pushClient = { setVapidDetails: (...args) => { assert.equal(args[0], process.env.VAPID_SUBJECT); }, sendNotification: async (subscription, message) => { sent.push({ subscription, message: JSON.parse(message) }); } };
  const { createAdherenceServer } = await import('../src/adherence-service.js');
  try {
    const key = await request(createAdherenceServer({ store }), 'GET', '/push/vapid-public-key');
    assert.equal(key.status, 200);
    assert.equal(key.body.publicKey, 'test-public-key');
    const subscription = { endpoint: 'https://push.example.invalid/endpoint', keys: { p256dh: 'test-p256dh', auth: 'test-auth' } };
    assert.equal((await request(createAdherenceServer({ store }), 'POST', '/push/subscribe', { subscription })).status, 201);
    const alert = (await request(createAdherenceServer({ store }), 'GET', '/alerts/due?patientId=demo-patient')).body[0];
    const reminder = await request(createAdherenceServer({ pushClient, store }), 'POST', '/reminders', { prescriptionId: alert.prescriptionId, scheduledAt: alert.scheduledAt });
    assert.equal(reminder.status, 201);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].message.title, 'FarmaCare · Recordatorio de dosis');
    assert.doesNotMatch(JSON.stringify(sent[0].message), /Paciente ficticio|Medicamento de demostración/);
    assert.equal((await request(createAdherenceServer({ pushClient, store }), 'POST', '/push/test')).status, 200);
    assert.equal(sent.length, 2);
  } finally {
    for (const [key, value] of Object.entries(old)) value == null ? delete process.env[key] : process.env[key] = value;
    await rm(dir, { recursive: true, force: true });
  }
});
