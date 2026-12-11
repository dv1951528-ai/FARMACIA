import { createDemo } from "./demo.js";

const STORAGE_KEY = "farmacare.demo-api.v1";
const COLLECTIONS = new Set(["patients", "medications", "prescriptions", "pharmacies"]);
const nowIso = (clock) => new Date(clock()).toISOString();

function makeSeed(now) {
  const full = createDemo(now);
  const patients = full.patients.slice(0, 5);
  const patientIds = new Set(patients.map((item) => item.id));
  const medications = full.medications.slice(0, 7);
  const medicationIds = new Set(medications.map((item) => item.id));
  const prescriptions = full.prescriptions.filter((item) => patientIds.has(item.patientId) && medicationIds.has(item.medicationId));
  const prescriptionIds = new Set(prescriptions.map((item) => item.id));
  const cutoff = now - 7 * 86400000;
  const records = full.records.filter((item) => prescriptionIds.has(item.prescriptionId) && Date.parse(item.registeredAt) >= cutoff);
  const pharmacies = full.pharmacies.slice(0, 4).map((item) => ({
    ...item,
    stock: Object.fromEntries(Object.entries(item.stock).filter(([id]) => medicationIds.has(id))),
  }));
  return { patients, medications, prescriptions, pharmacies, records, reminders: [] };
}

function dueAlerts(data, now) {
  return data.prescriptions.flatMap((rx) => {
    const start = Date.parse(rx.startDate);
    const end = rx.endDate ? Date.parse(rx.endDate) : now;
    const interval = Number(rx.frequencyHours) * 3600000;
    if (!Number.isFinite(start) || start > now || end < now || !Number.isFinite(interval) || interval <= 0) return [];
    const scheduledAt = new Date(start + Math.floor((now - start) / interval) * interval).toISOString();
    if (data.records.some((item) => item.prescriptionId === rx.id && item.scheduledAt === scheduledAt)) return [];
    const patient = data.patients.find((item) => item.id === rx.patientId);
    const medication = data.medications.find((item) => item.id === rx.medicationId);
    const reminders = data.reminders.filter((item) => item.prescriptionId === rx.id && item.scheduledAt === scheduledAt).sort((a, b) => Date.parse(b.sentAt) - Date.parse(a.sentAt));
    return [{
      prescriptionId: rx.id,
      patientId: rx.patientId,
      patientName: patient?.name || "Paciente",
      patientContact: patient?.contact || "",
      medicationName: medication?.name || "Medicamento",
      dose: rx.dose,
      scheduledAt,
      lastReminderAt: reminders[0]?.sentAt || null,
      reminderCount: reminders.length,
    }];
  });
}

function fail(message, status = 422) {
  throw Object.assign(new Error(message), { statusCode: status });
}

function entity(payload, clock) {
  const createdAt = nowIso(clock);
  return { ...payload, id: globalThis.crypto?.randomUUID?.() || `demo-${Date.now()}-${Math.random().toString(16).slice(2)}`, createdAt, updatedAt: createdAt };
}

function safeStorage(storage) {
  return {
    getItem(key) { try { return storage?.getItem(key) ?? null; } catch { return null; } },
    setItem(key, value) { try { storage?.setItem(key, value); } catch { /* The in-memory demo still works when storage is blocked. */ } },
    removeItem(key) { try { storage?.removeItem(key); } catch { /* The in-memory demo still works when storage is blocked. */ } },
  };
}

function browserStorage() {
  try { return globalThis.localStorage; } catch { return undefined; }
}

export function createDemoApi({ storage = browserStorage(), key = STORAGE_KEY, clock = Date.now } = {}) {
  const store = safeStorage(storage);
  let state;
  try {
    const saved = store.getItem(key);
    state = saved ? JSON.parse(saved) : null;
    if (!state || !Array.isArray(state.patients) || !Array.isArray(state.prescriptions)) state = null;
  } catch { state = null; }
  if (!state) state = makeSeed(clock());

  function persist() { store.setItem(key, JSON.stringify(state)); }
  function collections() { return { ...state, alerts: dueAlerts(state, clock()) }; }
  function list(name, query) {
    const data = collections();
    const patientId = query.get("patientId");
    const medicationId = query.get("medicationId");
    if (name === "prescriptions" && patientId !== null) return data.prescriptions.filter((item) => item.patientId === patientId);
    if (name === "alerts" || name === "alerts/due") return data.alerts.filter((item) => !patientId || item.patientId === patientId);
    if (name === "adherence") return data.records.filter((item) => !patientId || state.prescriptions.some((rx) => rx.id === item.prescriptionId && rx.patientId === patientId));
    if (name === "reminders") return data.reminders.filter((item) => !patientId || item.patientId === patientId);
    if (name === "pharmacies" && medicationId !== null) return data.pharmacies.filter((item) => (item.stock?.[medicationId] || 0) > 0);
    return data[name] || [];
  }

  function validateCollection(name, payload) {
    const fields = {
      patients: ["name", "contact"], medications: ["name", "dose", "unit", "stock"],
      prescriptions: ["patientId", "medicationId", "dose", "frequencyHours", "startDate"],
      pharmacies: ["name", "address", "latitude", "longitude", "stock"],
    }[name];
    for (const field of fields) if (payload[field] == null || (typeof payload[field] === "string" && !payload[field].trim())) fail(`Faltan campos requeridos: ${field}.`);
    if (name === "medications" && (!Number.isInteger(payload.stock) || payload.stock < 0)) fail("El stock debe ser un entero igual o mayor que cero.");
    if (name === "prescriptions") {
      if (!state.patients.some((item) => item.id === payload.patientId)) fail("Selecciona un paciente existente.");
      if (!state.medications.some((item) => item.id === payload.medicationId)) fail("Selecciona un medicamento existente.");
      if (!Number.isFinite(payload.frequencyHours) || payload.frequencyHours < 1) fail("La frecuencia debe ser de al menos una hora.");
      if (!Number.isFinite(Date.parse(payload.startDate))) fail("La fecha de inicio no es valida.");
      if (payload.endDate && Date.parse(payload.endDate) < Date.parse(payload.startDate)) fail("La fecha de fin debe ser posterior al inicio.");
    }
    if (name === "pharmacies" && (!Number.isFinite(payload.latitude) || !Number.isFinite(payload.longitude) || typeof payload.stock !== "object" || Array.isArray(payload.stock))) fail("Los datos de la farmacia no son validos.");
  }

  function recordDose(payload) {
    if (!payload.prescriptionId || !payload.scheduledAt || !payload.status) fail("Faltan campos requeridos: prescriptionId, scheduledAt, status.");
    if (!["taken", "ignored"].includes(payload.status)) fail("El estado debe ser taken o ignored.");
    const rx = state.prescriptions.find((item) => item.id === payload.prescriptionId);
    const scheduled = Date.parse(payload.scheduledAt);
    const offset = rx ? scheduled - Date.parse(rx.startDate) : -1;
    const interval = Number(rx?.frequencyHours) * 3600000;
    if (!rx || !Number.isFinite(scheduled) || scheduled > clock() || offset < 0 || offset % interval !== 0 || (rx.endDate && scheduled > Date.parse(rx.endDate))) fail("La dosis no corresponde a una fecha programada de la receta.");
    const scheduledAt = new Date(scheduled).toISOString();
    if (state.records.some((item) => item.prescriptionId === rx.id && item.scheduledAt === scheduledAt)) fail("Esta dosis ya fue registrada.", 409);
    const result = entity({ prescriptionId: rx.id, scheduledAt, status: payload.status, notes: payload.notes || "", registeredAt: nowIso(clock) }, clock);
    state.records.push(result);
    persist();
    return result;
  }

  return {
    reset() { state = makeSeed(clock()); persist(); return collections(); },
    snapshot() { return structuredClone(state); },
    async request(service, path, method = "GET", body) {
      method = method.toUpperCase();
      const url = new URL(path, "https://demo.invalid");
      const parts = url.pathname.split("/").filter(Boolean);
      if (service === "inventory") {
        const [name, id] = parts;
        if (!COLLECTIONS.has(name)) fail("Ruta no encontrada.", 404);
        if (method === "GET" && !id) return list(name, url.searchParams);
        if (method === "GET" && id) {
          const item = state[name].find((value) => value.id === id);
          if (!item) fail("Recurso no encontrado.", 404);
          return item;
        }
        if (method === "POST" && !id) {
          validateCollection(name, body || {});
          const result = entity(body, clock); state[name].push(result); persist(); return result;
        }
        if (method === "PUT" && id) {
          const index = state[name].findIndex((value) => value.id === id);
          if (index < 0) fail("Recurso no encontrado.", 404);
          const previous = state[name][index];
          const updated = { ...previous, ...body, id: previous.id, createdAt: previous.createdAt, updatedAt: nowIso(clock) };
          validateCollection(name, updated); state[name][index] = updated; persist(); return updated;
        }
        if (method === "DELETE" && id) {
          const index = state[name].findIndex((value) => value.id === id);
          if (index < 0) fail("Recurso no encontrado.", 404);
          const linked = name === "patients" ? state.prescriptions.some((rx) => rx.patientId === id)
            : name === "medications" ? state.prescriptions.some((rx) => rx.medicationId === id)
              : name === "prescriptions" ? state.records.some((record) => record.prescriptionId === id) : false;
          if (linked) fail("Este registro tiene recetas o tomas asociadas y no puede eliminarse.", 409);
          state[name].splice(index, 1); persist(); return null;
        }
        fail("Metodo no permitido.", 405);
      }
      if (service !== "adherence") fail("Servicio no reconocido.", 404);
      if (method === "GET" && url.pathname === "/alerts/due") return list("alerts/due", url.searchParams);
      if (method === "GET" && url.pathname === "/adherence") return list("adherence", url.searchParams);
      if (method === "GET" && url.pathname === "/reminders") return list("reminders", url.searchParams);
      if (method === "POST" && url.pathname === "/adherence") return recordDose(body || {});
      if (method === "POST" && url.pathname === "/reminders") {
        const requestedTime = Date.parse(body?.scheduledAt);
        if (!Number.isFinite(requestedTime)) fail("La fecha de la dosis no es valida.");
        const scheduledAt = new Date(requestedTime).toISOString();
        const alert = dueAlerts(state, clock()).find((item) => item.prescriptionId === body?.prescriptionId && item.scheduledAt === scheduledAt);
        if (!alert) fail("La dosis ya fue registrada o no esta pendiente.", 404);
        const result = entity({ prescriptionId: alert.prescriptionId, patientId: alert.patientId, scheduledAt: alert.scheduledAt, channel: body.channel || "prototipo", recipient: alert.patientContact, message: `Recordatorio: ${alert.medicationName}, ${alert.dose}, programada para ${alert.scheduledAt}.`, sentAt: nowIso(clock) }, clock);
        state.reminders.push(result); persist(); return result;
      }
      fail("Ruta no encontrada.", 404);
    },
  };
}

export const demoApi = createDemoApi();
export function resetDemoData() { return demoApi.reset(); }
