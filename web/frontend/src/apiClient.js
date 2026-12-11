import { adherenceApi, demoMode, inventoryApi } from "./platform.js";
import { demoApi } from "./demoApi.js";

export async function apiRequest(service, path, method = "GET", body, { signal } = {}) {
  if (demoMode) return demoApi.request(service, path, method, body);
  const base = service === "inventory" ? inventoryApi : adherenceApi;
  let response;
  try {
    response = await fetch(`${base}${path}`, {
      method,
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(12000)]) : AbortSignal.timeout(12000),
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("No se pudo conectar con el servicio. Revisa que esté encendido e intenta de nuevo.");
  }
  const result = response.status === 204 ? null : await response.json();
  if (!response.ok) throw new Error(result?.message || "No se pudo completar la operación.");
  return result;
}

export async function showLocalReminder(alert) {
  try {
    if (!("Notification" in globalThis)) return false;
    let permission = Notification.permission;
    if (permission === "default") permission = await Notification.requestPermission();
    if (permission !== "granted") return false;
    const title = `Dosis pendiente · ${alert.medicationName}`;
    const options = { body: `${alert.patientName}: ${alert.dose}`, tag: `${alert.prescriptionId}-${alert.scheduledAt}` };
    const registration = await globalThis.navigator?.serviceWorker?.ready;
    if (registration?.showNotification) await registration.showNotification(title, options);
    else new Notification(title, options);
    return true;
  } catch { return false; }
}
