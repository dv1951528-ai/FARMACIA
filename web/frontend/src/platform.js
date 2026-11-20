// Both the browser and the packaged mobile app use these same screens.
// Only packaged builds accept API addresses supplied by the Flutter host.
export function resolveApiUrls({ packaged = false, search = '', inventory, adherence } = {}) {
  const params = new URLSearchParams(packaged ? search : '');
  const endpoint = (value, fallback) => {
    try {
      const url = new URL(value);
      if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) {
        return url.href.replace(/\/$/, '');
      }
    } catch { /* Use the configured browser default. */ }
    return fallback;
  };
  return {
    inventoryApi: endpoint(params.get('inventory'), inventory || 'http://localhost:4001'),
    adherenceApi: endpoint(params.get('adherence'), adherence || 'http://localhost:4002'),
  };
}

export const { inventoryApi, adherenceApi } = resolveApiUrls({
  packaged: import.meta.env?.VITE_MOBILE_BUNDLE === 'true',
  search: globalThis.location?.search,
  inventory: import.meta.env?.VITE_INVENTORY_API_URL,
  adherence: import.meta.env?.VITE_ADHERENCE_API_URL,
});

export function downloadCsv(filename, content, host = globalThis) {
  if (host.FarmaCareNative?.saveCsv) {
    host.FarmaCareNative.saveCsv(filename, content);
    return;
  }
  const url = host.URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
  const anchor = host.document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  host.setTimeout(() => host.URL.revokeObjectURL(url), 1000);
}
