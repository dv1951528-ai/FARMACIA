import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { build } from "vite";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

test("Pages build emits an SSR-rendered, hydrated demo ficha at the direct route", async () => {
  const previousPagesFlag = process.env.GITHUB_PAGES;
  process.env.GITHUB_PAGES = "true";
  try {
    await build({ configFile: path.join(root, "vite.config.js"), root });
  } finally {
    if (previousPagesFlag === undefined) delete process.env.GITHUB_PAGES;
    else process.env.GITHUB_PAGES = previousPagesFlag;
  }

  const html = await readFile(path.join(root, "dist", "ficha", "demo", "index.html"), "utf8");
  assert.match(html, /Paciente de demostración/);
  assert.match(html, /NO ES UN EXPEDIENTE REAL/);
  assert.match(html, /id="ficha-root"/);
  assert.match(html, /src="\/FARMACIA\/assets\/ficha-[^"]+\.js"/);
  assert.match(html, /application\/json/);
});
