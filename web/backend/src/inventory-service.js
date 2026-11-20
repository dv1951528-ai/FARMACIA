import http from 'node:http';
import { pathToFileURL } from 'node:url';
import './env.js';
import { createStore } from './storage.js';
import { createEntity, readJson, routeParts, sendJson, updateEntity, validateRequired } from './http-utils.js';

const store = createStore();

const collections = {
  medications: {
    fields: ['name', 'dose', 'unit', 'stock']
  },
  patients: {
    fields: ['name', 'contact']
  },
  prescriptions: {
    fields: ['patientId', 'medicationId', 'dose', 'frequencyHours', 'startDate']
  }
};

function validateEntity(collection, payload, data) {
  validateRequired(payload, collections[collection].fields);
  const fail = (message) => { throw Object.assign(new Error(message), { statusCode: 422 }); };
  if (collection === 'medications' && (!Number.isInteger(payload.stock) || payload.stock < 0)) fail('El stock debe ser un entero igual o mayor que cero.');
  if (collection === 'prescriptions') {
    if (!data.patients.some((item) => item.id === payload.patientId)) fail('Selecciona un paciente existente.');
    if (!data.medications.some((item) => item.id === payload.medicationId)) fail('Selecciona un medicamento existente.');
    if (!Number.isFinite(payload.frequencyHours) || payload.frequencyHours < 1) fail('La frecuencia debe ser de al menos una hora.');
    if (!Number.isFinite(Date.parse(payload.startDate))) fail('La fecha de inicio no es valida.');
    if (payload.endDate && (!Number.isFinite(Date.parse(payload.endDate)) || Date.parse(payload.endDate) < Date.parse(payload.startDate))) fail('La fecha de fin debe ser posterior al inicio.');
  }
}

async function listCollection(res, collectionName, patientId) {
  const data = await store.read();
  const items = collectionName === 'prescriptions' && patientId !== null
    ? data.prescriptions.filter((item) => item.patientId === patientId)
    : data[collectionName];
  sendJson(res, 200, items);
}

async function createInCollection(req, res, collectionName) {
  const payload = await readJson(req);
  validateRequired(payload, collections[collectionName].fields);

  const data = await store.read();
  validateEntity(collectionName, payload, data);
  const entity = createEntity(payload);
  await store.save(collectionName, entity, true);

  sendJson(res, 201, entity);
}

async function getFromCollection(res, collectionName, id) {
  const data = await store.read();
  const entity = data[collectionName].find((item) => item.id === id);
  if (!entity) {
    sendJson(res, 404, { message: 'Recurso no encontrado.' });
    return;
  }

  sendJson(res, 200, entity);
}

async function updateInCollection(req, res, collectionName, id) {
  const payload = await readJson(req);
  const data = await store.read();
  const index = data[collectionName].findIndex((item) => item.id === id);
  if (index === -1) {
    sendJson(res, 404, { message: 'Recurso no encontrado.' });
    return;
  }

  data[collectionName][index] = updateEntity(data[collectionName][index], payload);
  validateEntity(collectionName, data[collectionName][index], data);
  await store.save(collectionName, data[collectionName][index]);
  sendJson(res, 200, data[collectionName][index]);
}

async function deleteFromCollection(res, collectionName, id) {
  const data = await store.read();
  const nextItems = data[collectionName].filter((item) => item.id !== id);
  if (nextItems.length === data[collectionName].length) {
    sendJson(res, 404, { message: 'Recurso no encontrado.' });
    return;
  }

  const linked = collectionName === 'patients' ? data.prescriptions.some((item) => item.patientId === id)
    : collectionName === 'medications' ? data.prescriptions.some((item) => item.medicationId === id)
      : data.adherenceRecords.some((item) => item.prescriptionId === id);
  if (linked) {
    sendJson(res, 409, { message: 'Este registro tiene recetas o tomas asociadas y no puede eliminarse.' });
    return;
  }
  await store.remove(collectionName, id);
  sendJson(res, 204, {});
}

export function createInventoryServer() {
  return http.createServer(async (req, res) => {
    try {
      if (req.method === 'OPTIONS') {
        sendJson(res, 204, {});
        return;
      }

      const { pathname, parts, query } = routeParts(req);

      if (req.method === 'GET' && pathname === '/health') {
        sendJson(res, 200, { service: 'inventory', status: 'ok' });
        return;
      }

      const [collectionName, id] = parts;
      if (!collections[collectionName]) {
        sendJson(res, 404, { message: 'Ruta no encontrada.' });
        return;
      }

      if (req.method === 'GET' && !id) {
        await listCollection(res, collectionName, query.get('patientId'));
        return;
      }

      if (req.method === 'POST' && !id) {
        await createInCollection(req, res, collectionName);
        return;
      }

      if (req.method === 'GET' && id) {
        await getFromCollection(res, collectionName, id);
        return;
      }

      if (req.method === 'PUT' && id) {
        await updateInCollection(req, res, collectionName, id);
        return;
      }

      if (req.method === 'DELETE' && id) {
        await deleteFromCollection(res, collectionName, id);
        return;
      }

      sendJson(res, 405, { message: 'Metodo no permitido.' });
    } catch (error) {
      sendJson(res, error.statusCode || 500, { message: error.message });
    }
  });
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT || 4001);
  createInventoryServer().listen(port, () => {
    console.log(`Inventory service listening on http://localhost:${port}`);
  });
}
