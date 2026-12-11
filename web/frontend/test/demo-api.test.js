import assert from "node:assert/strict";
import test from "node:test";
import { createDemoApi } from "../src/demoApi.js";
import { apiRequest } from "../src/apiClient.js";

function memoryStorage() {
  const values = new Map();
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: (key) => values.delete(key) };
}

test("demo API returns backend-shaped inventory and adherence lists and persists CRUD changes", async () => {
  const storage = memoryStorage();
  const api = createDemoApi({ storage, key: "test", clock: Date.now });
  const [patients, medications, prescriptions, pharmacies, alerts, records] = await Promise.all([
    api.request("inventory", "/patients"), api.request("inventory", "/medications"),
    api.request("inventory", "/prescriptions"), api.request("inventory", "/pharmacies"),
    api.request("adherence", "/alerts/due"), api.request("adherence", "/adherence"),
  ]);
  assert.equal(patients.length, 5);
  assert.equal(medications.length, 7);
  assert.ok(prescriptions.every((rx) => rx.patientId && rx.medicationId && rx.startDate && rx.frequencyHours));
  assert.ok(pharmacies.length >= 3 && pharmacies.every((item) => Number.isFinite(item.latitude) && Number.isFinite(item.longitude)));
  assert.ok(alerts.length > 0 && alerts.every((item) => "patientName" in item && "medicationName" in item && "scheduledAt" in item && "reminderCount" in item));
  assert.ok(records.some((item) => Date.now() - Date.parse(item.registeredAt) <= 7 * 86400000));

  const created = await api.request("inventory", "/medications", "POST", { name: "Demo", dose: "10", unit: "mg", stock: 4 });
  assert.ok(created.id && created.createdAt && created.updatedAt);
  await api.request("inventory", `/medications/${created.id}`, "PUT", { stock: 3 });
  assert.equal((await api.request("inventory", `/medications/${created.id}`)).stock, 3);
  assert.equal(await api.request("inventory", `/medications/${created.id}`, "DELETE"), null);
  assert.equal((await api.request("inventory", "/medications")).some((item) => item.id === created.id), false);

  const restored = createDemoApi({ storage, key: "test" });
  assert.equal((await restored.request("inventory", "/patients")).length, 5);
});

test("recording a demo dose returns the backend shape and clears that dose from pending alerts", async () => {
  const api = createDemoApi({ storage: memoryStorage(), clock: Date.now });
  const pending = await api.request("adherence", "/alerts/due");
  assert.ok(pending.length, "seed should include at least one pending dose");
  const alert = pending[0];
  const record = await api.request("adherence", "/adherence", "POST", {
    prescriptionId: alert.prescriptionId, scheduledAt: alert.scheduledAt, status: "taken",
  });
  assert.equal(record.prescriptionId, alert.prescriptionId);
  assert.equal(record.scheduledAt, alert.scheduledAt);
  assert.equal(record.status, "taken");
  assert.ok(record.id && record.registeredAt && record.createdAt && record.updatedAt);
  const stillPending = await api.request("adherence", "/alerts/due");
  assert.equal(stillPending.some((item) => item.prescriptionId === alert.prescriptionId && item.scheduledAt === alert.scheduledAt), false);
  assert.ok((await api.request("adherence", "/adherence")).some((item) => item.id === record.id));
  await assert.rejects(api.request("adherence", "/adherence", "POST", {
    prescriptionId: alert.prescriptionId, scheduledAt: alert.scheduledAt, status: "taken",
  }), /ya fue registrada/);
});

test("demo API remains usable if browser storage throws", async () => {
  const storage = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } };
  const api = createDemoApi({ storage });
  assert.equal((await api.request("inventory", "/patients")).length, 5);
});

test("the demo API client never falls through to network fetch", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls++; throw new Error("Network must not be used in demo mode"); };
  try {
    const patients = await apiRequest("inventory", "/patients");
    assert.equal(patients.length, 5);
    await apiRequest("adherence", "/alerts/due");
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
