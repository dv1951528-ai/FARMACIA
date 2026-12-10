import assert from "node:assert/strict";
import { test } from "node:test";

test("SSR demo returns server markup, a hydration bundle, and rejects non-demo patient paths", async (context) => {
  process.env.PUBLIC_BASE_PATH = "/";
  const { createSsrServer } = await import("../server.mjs");
  const server = createSsrServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  context.after(() => new Promise((resolve) => server.close(resolve)));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const response = await fetch(`${origin}/ficha/demo`);
  const html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /Paciente de demostración/);
  assert.match(html, /NO ES UN EXPEDIENTE REAL/);
  assert.match(html, /id="ficha-root"/);
  const asset = html.match(/src="([^"]+ficha-[^"]+\.js)"/)?.[1];
  assert.ok(asset, "SSR response should reference a hydration bundle");
  const script = await fetch(new URL(asset, origin));
  assert.equal(script.status, 200);
  assert.match(await script.text(), /hydrateRoot/);
  assert.equal((await fetch(`${origin}/ficha/paciente-real`)).status, 404);
});
