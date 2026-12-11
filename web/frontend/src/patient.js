export function treatmentStatus(rx, now = Date.now()) {
  if (Date.parse(rx.startDate) > now) return "Próximo";
  if (rx.endDate && Date.parse(rx.endDate) < now) return "Finalizado";
  return "Vigente";
}

export function nextDoseAt(rx, now = Date.now()) {
  const start = Date.parse(rx.startDate);
  const interval = Number(rx.frequencyHours) * 3600000;
  if (!Number.isFinite(start) || !Number.isFinite(interval) || interval <= 0) return null;
  const next = start > now ? start : start + (Math.floor((now - start) / interval) + 1) * interval;
  if (rx.endDate && next > Date.parse(rx.endDate)) return null;
  return new Date(next).toISOString();
}

export function scopePatient(data, patientId) {
  const prescriptions = data.prescriptions.filter((rx) => rx.patientId === patientId);
  const ids = new Set(prescriptions.map((rx) => rx.id));
  const medicationIds = new Set(prescriptions.map((rx) => rx.medicationId));
  return {
    prescriptions,
    medications: data.medications.filter((item) => medicationIds.has(item.id)),
    alerts: data.alerts.filter((item) => item.patientId === patientId && ids.has(item.prescriptionId)),
    records: data.records.filter((item) => ids.has(item.prescriptionId)),
  };
}

export function createPatientApi(inventory, adherence, fetcher = globalThis.fetch, client) {
  async function request(service, base, path, { signal, body } = {}) {
    if (client) return client(service, path, body ? "POST" : "GET", body, { signal });
    const response = await fetcher(`${base}${path}`, {
      method: body ? "POST" : "GET",
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(12000)]) : AbortSignal.timeout(12000),
      headers: { "Content-Type": "application/json" },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result?.message || "No se pudo completar la operación.");
    return result;
  }
  function list(value) {
    if (!Array.isArray(value)) throw new Error("Respuesta inesperada del servicio.");
    return value;
  }
  return {
    async patients(signal) {
      return list(await request("inventory", inventory, "/patients", { signal }));
    },
    async pharmacies(signal) {
      return list(await request("inventory", inventory, "/pharmacies", { signal }));
    },
    async load(patientId, signal) {
      if (!patientId) throw new Error("Selecciona un paciente.");
      const query = `?patientId=${encodeURIComponent(patientId)}`;
      const [rx, alerts, records] = await Promise.all([
        request("inventory", inventory, `/prescriptions${query}`, { signal }),
        request("adherence", adherence, `/alerts/due${query}`, { signal }),
        request("adherence", adherence, `/adherence${query}`, { signal }),
      ]);
      const prescriptions = list(rx).filter((item) => item.patientId === patientId);
      const medicationIds = [...new Set(prescriptions.map((item) => item.medicationId))];
      const medications = await Promise.all(medicationIds.map((id) =>
        request("inventory", inventory, `/medications/${encodeURIComponent(id)}`, { signal }),
      ));
      // This filters the view; server-side authorization is still required before publishing.
      return scopePatient({ prescriptions, medications, alerts: list(alerts), records: list(records) }, patientId);
    },
    async confirm(alert, status, notes) {
      if (!["taken", "ignored"].includes(status)) throw new Error("Estado no válido.");
      const result = await request("adherence", adherence, "/adherence", {
        body: { prescriptionId: alert.prescriptionId, scheduledAt: alert.scheduledAt, status, notes },
      });
      if (!result?.id || result.prescriptionId !== alert.prescriptionId || result.status !== status || result.scheduledAt !== alert.scheduledAt)
        throw new Error("No se pudo verificar el registro. Actualiza antes de reintentar.");
      return result;
    },
  };
}
