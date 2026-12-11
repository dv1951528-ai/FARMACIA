import test from "node:test";
import assert from "node:assert/strict";
import { resolveApiUrls, downloadCsv } from "../src/platform.js";

test("production without API URLs uses demo mode and never targets localhost", () => {
  const result = resolveApiUrls({ dev: false });
  assert.equal(result.demoMode, true);
  assert.equal(result.inventoryApi, "");
  assert.equal(result.adherenceApi, "");
  assert.doesNotMatch(JSON.stringify(result), /localhost:400/);
});

test("development keeps localhost and production uses configured API endpoints", () => {
  const development = resolveApiUrls({ dev: true, developmentDefaults: { inventory: "http://localhost:4001", adherence: "http://localhost:4002" } });
  assert.equal(development.demoMode, false);
  assert.equal(development.inventoryApi, "http://localhost:4001");
  assert.equal(development.adherenceApi, "http://localhost:4002");
  const production = resolveApiUrls({ dev: false, inventory: "https://inventory.example.test/", adherence: "https://adherence.example.test" });
  assert.deepEqual(production, { inventoryApi: "https://inventory.example.test", adherenceApi: "https://adherence.example.test", demoMode: false });
});

test("missing one production API keeps the complete app in local demo mode", () => {
  const result = resolveApiUrls({ inventory: "https://inventory.example.test", dev: false });
  assert.equal(result.demoMode, true);
  assert.equal(result.adherenceApi, "");
});

test("explicit demo mode overrides configured URLs; packaged builds accept validated host URLs", () => {
  assert.equal(resolveApiUrls({ inventory: "https://inventory.example.test", adherence: "https://adherence.example.test", forceDemo: true }).demoMode, true);
  const mobile = resolveApiUrls({ packaged: true, search: "?inventory=http://10.0.2.2:4001/&adherence=https://api.example.test", dev: false });
  assert.deepEqual(mobile, { inventoryApi: "http://10.0.2.2:4001", adherenceApi: "https://api.example.test", demoMode: false });
  const invalid = resolveApiUrls({ packaged: true, search: "?inventory=javascript:alert(1)", dev: false });
  assert.equal(invalid.demoMode, true);
  assert.equal(invalid.inventoryApi, "");
});

test("Android CSV uses the native save picker with the original CSV content", () => {
  const calls = [];
  downloadCsv("historial.csv", "\uFEFF\"Paciente\"\r\n\"Prueba\"", { FarmaCareNative: { saveCsv: (...args) => calls.push(args) } });
  assert.deepEqual(calls, [["historial.csv", "\uFEFF\"Paciente\"\r\n\"Prueba\""]]);
});

test("browser CSV still downloads and releases the temporary URL", () => {
  let clicked = false, revoked, blob;
  const anchor = { click() { clicked = true; } };
  downloadCsv("historial.csv", "contenido", {
    document: { createElement: () => anchor },
    URL: { createObjectURL: (value) => { blob = value; return "blob:test"; }, revokeObjectURL: (url) => { revoked = url; } },
    setTimeout: (callback) => callback(),
  });
  assert.equal(clicked, true);
  assert.equal(anchor.download, "historial.csv");
  assert.equal(blob.type, "text/csv;charset=utf-8");
  assert.equal(revoked, "blob:test");
});
