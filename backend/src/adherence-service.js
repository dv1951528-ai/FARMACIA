import http from 'node:http';
import { pathToFileURL } from 'node:url';
import './env.js';
import { createStore } from './storage.js';
import { createEntity, readJson, routeParts, sendJson, validateRequired } from './http-utils.js';

const store = createStore();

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

export function createAdherenceServer() {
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
