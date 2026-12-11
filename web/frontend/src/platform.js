// Both the browser and the packaged mobile app use the same screens.
// API query overrides are accepted only by the packaged app host.
const DEVELOPMENT_DEFAULTS = import.meta.env?.DEV === true
  ? { inventory: "http://localhost:4001", adherence: "http://localhost:4002" }
  : { inventory: "", adherence: "" };

export function resolveApiUrls({
  packaged = false,
  search = "",
  inventory,
  adherence,
  dev = import.meta.env?.DEV === true,
  developmentDefaults = DEVELOPMENT_DEFAULTS,
  forceDemo = false,
} = {}) {
  const params = new URLSearchParams(packaged ? search : "");
  const endpoint = (value) => {
    try {
      const url = new URL(value);
      if (["http:", "https:"].includes(url.protocol) && !url.username && !url.password) {
        return url.href.replace(/\/$/, "");
      }
    } catch { /* No API URL was configured. */ }
    return "";
  };
  const configuredInventory = endpoint(params.get("inventory") || inventory);
  const configuredAdherence = endpoint(params.get("adherence") || adherence);
  const demoMode = forceDemo || (!dev && !(configuredInventory && configuredAdherence));
  return {
    inventoryApi: configuredInventory || (dev ? developmentDefaults.inventory : ""),
    adherenceApi: configuredAdherence || (dev ? developmentDefaults.adherence : ""),
    demoMode,
  };
}

const env = import.meta.env || {};
export const { inventoryApi, adherenceApi, demoMode } = resolveApiUrls({
  packaged: env.VITE_MOBILE_BUNDLE === "true",
  search: globalThis.location?.search,
  inventory: env.VITE_INVENTORY_API_URL,
  adherence: env.VITE_ADHERENCE_API_URL,
  dev: env.DEV === true,
  forceDemo: env.VITE_DEMO_MODE === "true",
});

export function downloadCsv(filename, content, host = globalThis) {
  if (host.FarmaCareNative?.saveCsv) {
    host.FarmaCareNative.saveCsv(filename, content);
    return;
  }
  const url = host.URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
  const anchor = host.document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  host.setTimeout(() => host.URL.revokeObjectURL(url), 1000);
}
