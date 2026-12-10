import http from 'node:http';
import { pathToFileURL } from 'node:url';
import './env.js';
import { createStore } from './storage.js';
import { createEntity, readJson, routeParts, sendJson, validateRequired } from './http-utils.js';

let webPushModule;

async function getWebPush() {
  if (!webPushModule) webPushModule = import('web-push').then((module) => module.default || module);
  return webPushModule;
}

function buildDueAlerts(data, patientId) {
  const now = new Date();
  const prescriptions = data.prescriptions.filter((prescription) => {
    return !patientId || prescription.patientId === patientId;
  });

  return prescriptions.flatMap((prescription) => {
    const start = new Date(prescription.startDate);
    const end = prescription.endDate ? new Date(prescription.endDate) : now;
    if (Number.isNaN(start.getTime()) || start > now || end < now) {
      return [];
    }

    const frequencyMs = Number(prescription.frequencyHours) * 60 * 60 * 1000;
    if (!frequencyMs || frequencyMs <= 0) {
      return [];
    }

    const elapsed = now.getTime() - start.getTime();
    const doseNumber = Math.floor(elapsed / frequencyMs);
    const scheduledAt = new Date(start.getTime() + doseNumber * frequencyMs).toISOString();
    const alreadyRegistered = data.adherenceRecords.some((record) => {
      return record.prescriptionId === prescription.id && record.scheduledAt === scheduledAt;
    });

    if (alreadyRegistered) {
      return [];
    }

    const medication = data.medications.find((item) => item.id === prescription.medicationId);
    const patient = data.patients.find((item) => item.id === prescription.patientId);

    const reminders = data.reminderRecords
      .filter((record) => record.prescriptionId === prescription.id && record.scheduledAt === scheduledAt)
      .sort((a, b) => Date.parse(b.sentAt) - Date.parse(a.sentAt));

    return [{
      prescriptionId: prescription.id,
      patientId: prescription.patientId,
      patientName: patient?.name || 'Paciente',
      patientContact: patient?.contact || '',
      medicationName: medication?.name || 'Medicamento',
      dose: prescription.dose,
      scheduledAt,
      lastReminderAt: reminders[0]?.sentAt || null,
      reminderCount: reminders.length
    }];
  });
}

function findDueAlert(data, payload) {
  return buildDueAlerts(data).find((alert) => {
    return alert.prescriptionId === payload.prescriptionId && alert.scheduledAt === new Date(Date.parse(payload.scheduledAt)).toISOString();
  });
}

export function createAdherenceServer({ pushClient = null, store: injectedStore = null } = {}) {
  const store = injectedStore || createStore();
  const pushReady = () => process.env.PUSH_ENABLED === 'true' && Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && process.env.VAPID_SUBJECT);
  async function sendGenericPush() {
    if (!pushReady()) return { sent: 0, configured: false };
    const webPush = pushClient || await getWebPush();
    webPush.setVapidDetails(process.env.VAPID_SUBJECT, process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
    const data = await store.read();
    const notification = JSON.stringify({ title: 'FarmaCare · Recordatorio de dosis', body: 'Tienes un recordatorio pendiente. Abre la aplicación para consultar los detalles.', url: './#paciente/hoy' });
    const results = await Promise.allSettled(data.pushSubscriptions.map(async (subscription) => {
      try { await webPush.sendNotification(subscription, notification); return true; }
      catch (error) { if ([404, 410].includes(error.statusCode)) await store.remove('pushSubscriptions', subscription.id); throw error; }
    }));
    return { sent: results.filter((result) => result.status === 'fulfilled').length, configured: true };
  }
  return http.createServer(async (req, res) => {
    try {
      if (req.method === 'OPTIONS') {
        sendJson(res, 204, {});
        return;
      }

      const { pathname, query } = routeParts(req);

      if (req.method === 'GET' && pathname === '/health') {
        sendJson(res, 200, { service: 'adherence', status: 'ok' });
        return;
      }

      if (req.method === 'GET' && pathname === '/push/vapid-public-key') {
        if (!pushReady()) {
          sendJson(res, 503, { message: 'Web Push no está configurado en este servidor.' });
          return;
        }
        sendJson(res, 200, { publicKey: process.env.VAPID_PUBLIC_KEY });
        return;
      }

      if (req.method === 'POST' && pathname === '/push/subscribe') {
        if (!pushReady()) { sendJson(res, 503, { message: 'Web Push no está configurado en este servidor.' }); return; }
        const payload = await readJson(req);
        const subscription = payload.subscription;
        validateRequired({ endpoint: subscription?.endpoint, p256dh: subscription?.keys?.p256dh, auth: subscription?.keys?.auth }, ['endpoint', 'p256dh', 'auth']);
        if (!subscription.endpoint.startsWith('https://')) {
          sendJson(res, 422, { message: 'El endpoint de Push debe usar HTTPS.' });
          return;
        }
        const data = await store.read();
        const current = data.pushSubscriptions.find((item) => item.endpoint === subscription.endpoint);
        const saved = current || createEntity({ endpoint: subscription.endpoint, keys: subscription.keys, createdAt: new Date().toISOString() });
        if (!current) await store.save('pushSubscriptions', saved);
        sendJson(res, current ? 200 : 201, { id: saved.id, subscribed: true });
        return;
      }

      if (req.method === 'POST' && pathname === '/push/test') {
        const ip = req.socket.remoteAddress || '';
        const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(ip);
        if (process.env.NODE_ENV === 'production' || !local) { sendJson(res, 404, { message: 'Ruta no encontrada.' }); return; }
        const result = await sendGenericPush();
        if (!result.configured) { sendJson(res, 503, { message: 'Configura PUSH_ENABLED y las claves VAPID para probar Push.' }); return; }
        sendJson(res, 200, result);
        return;
      }

      if (req.method === 'GET' && pathname === '/alerts/due') {
        const data = await store.read();
        sendJson(res, 200, buildDueAlerts(data, query.get('patientId')));
        return;
      }

      if (req.method === 'POST' && pathname === '/adherence') {
        const payload = await readJson(req);
        validateRequired(payload, ['prescriptionId', 'scheduledAt', 'status']);
        if (!['taken', 'ignored'].includes(payload.status)) {
          sendJson(res, 422, { message: 'El estado debe ser taken o ignored.' });
          return;
        }

        const data = await store.read();
        const prescription = data.prescriptions.find((item) => item.id === payload.prescriptionId);
        const scheduled = Date.parse(payload.scheduledAt);
        const offset = prescription ? scheduled - Date.parse(prescription.startDate) : -1;
        const interval = Number(prescription?.frequencyHours) * 3600000;
        if (!prescription || !Number.isFinite(scheduled) || scheduled > Date.now() || offset < 0 || offset % interval !== 0 || (prescription.endDate && scheduled > Date.parse(prescription.endDate))) {
          sendJson(res, 422, { message: 'La dosis no corresponde a una fecha programada de la receta.' });
          return;
        }
        const scheduledAt = new Date(scheduled).toISOString();
        if (data.adherenceRecords.some((item) => item.prescriptionId === payload.prescriptionId && item.scheduledAt === scheduledAt)) {
          sendJson(res, 409, { message: 'Esta dosis ya fue registrada.' });
          return;
        }
        const record = createEntity({
          prescriptionId: payload.prescriptionId,
          scheduledAt,
          status: payload.status,
          notes: payload.notes || '',
          registeredAt: new Date().toISOString()
        });
        await store.save('adherenceRecords', record, true);
        sendJson(res, 201, record);
        return;
      }

      if (req.method === 'POST' && pathname === '/reminders') {
        const payload = await readJson(req);
        validateRequired(payload, ['prescriptionId', 'scheduledAt']);
        const scheduled = Date.parse(payload.scheduledAt);
        if (!Number.isFinite(scheduled)) {
          sendJson(res, 422, { message: 'La fecha de la dosis no es valida.' });
          return;
        }

        const data = await store.read();
        const alert = findDueAlert(data, payload);
        if (!alert) {
          sendJson(res, 404, { message: 'La dosis ya fue registrada o no esta pendiente.' });
          return;
        }

        const record = createEntity({
          prescriptionId: alert.prescriptionId,
          patientId: alert.patientId,
          scheduledAt: alert.scheduledAt,
          channel: payload.channel || 'prototipo',
          recipient: alert.patientContact,
          message: `Recordatorio: ${alert.medicationName}, ${alert.dose}, programada para ${alert.scheduledAt}.`,
          sentAt: new Date().toISOString()
        });
        await store.save('reminderRecords', record, true);
        try { await sendGenericPush(); }
        catch (error) { console.error('No se pudo emitir la notificación Push:', error.message); }
        sendJson(res, 201, record);
        return;
      }

      if (req.method === 'GET' && pathname === '/adherence') {
        const data = await store.read();
        const patientId = query.get('patientId');
        const records = patientId
          ? data.adherenceRecords.filter((record) => {
            const prescription = data.prescriptions.find((item) => item.id === record.prescriptionId);
            return prescription?.patientId === patientId;
          })
          : data.adherenceRecords;
        sendJson(res, 200, records);
        return;
      }

      if (req.method === 'GET' && pathname === '/reminders') {
        const data = await store.read();
        const patientId = query.get('patientId');
        const records = patientId
          ? data.reminderRecords.filter((record) => record.patientId === patientId)
          : data.reminderRecords;
        sendJson(res, 200, records);
        return;
      }

      sendJson(res, 404, { message: 'Ruta no encontrada.' });
    } catch (error) {
      sendJson(res, error.statusCode || 500, { message: error.message });
    }
  });
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT || 4002);
  createAdherenceServer().listen(port, () => {
    console.log(`Adherence service listening on http://localhost:${port}`);
  });
}
