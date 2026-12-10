import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import React from "react";
import { renderToString } from "react-dom/server";
import { Ficha } from "./src/ficha-view.js";

const root = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(root, "dist");
const port = Number(process.env.PORT || 4003);
const base = (process.env.PUBLIC_BASE_PATH || "/").replace(/\/*$/, "/");
const escapeJson = (value) => JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
const mime = new Map([[".html","text/html; charset=utf-8"],[".js","text/javascript; charset=utf-8"],[".css","text/css; charset=utf-8"],[".png","image/png"],[".svg","image/svg+xml"],[".webmanifest","application/manifest+json"],[".json","application/json"],[".woff2","font/woff2"]]);

async function sendFile(res, filename) {
  try {
    const info = await stat(filename);
    if (!info.isFile()) return false;
    const body = await readFile(filename);
    res.writeHead(200, { "Content-Type": mime.get(path.extname(filename)) || "application/octet-stream", "Content-Length": body.length, "X-Content-Type-Options": "nosniff" });
    res.end(body);
    return true;
  } catch { return false; }
}

async function fichaHtml() {
  const patient = { id: "demo", name: "Paciente de demostración", notice: "Contenido ficticio para mostrar renderizado del servidor e hidratación React.", medication: "Tratamiento de ejemplo", dose: "Según indicación de su profesional de salud", schedule: "No corresponde a una pauta médica real." };
  const markup = renderToString(React.createElement(Ficha, { patient }));
  const manifest = JSON.parse(await readFile(path.join(dist, ".vite", "manifest.json"), "utf8"));
  const entryKey = Object.keys(manifest).find((key) => key.endsWith("src/ficha-hydrate.jsx"));
  if (!entryKey) throw new Error("No se encontró la entrada de hidratación en el manifest de Vite.");
  const entry = manifest[entryKey];
  const styles = (entry.css || []).map((file) => `<link rel="stylesheet" href="${base}${file}">`).join("");
  const json = escapeJson(patient).replace(/\\u003c\/script/gi, "\\u003c/script");
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#187b61"><title>Ficha de demostración | FarmaCare</title>${styles}<style>body{margin:0;padding:32px 18px;background:#f4f8f6;color:#193b31;font:16px system-ui,sans-serif}.fc-card{box-sizing:border-box;max-width:620px;margin:8vh auto;padding:clamp(24px,6vw,42px);border:1px solid #d7e6df;border-radius:22px;background:white;box-shadow:0 18px 48px #173e3018}.fc-label{font-size:.72rem;font-weight:800;letter-spacing:.08em;color:#187b61}.fc-card h1{font-size:2rem}.fc-card h2{font-size:1.15rem}.fc-muted{color:#5c6f68;line-height:1.55}.fc-treatment{margin:24px 0;padding:18px;border-radius:14px;background:#f1f7f4}.fc-button{border:0;border-radius:10px;padding:12px 18px;background:#187b61;color:white;font:inherit;font-weight:700;cursor:pointer}</style></head><body><main id="ficha-root">${markup}</main><script id="ficha-data" type="application/json">${json}</script><script type="module" src="${base}${entry.file}"></script></body></html>`;
}

export function createSsrServer() {
  return http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", "http://localhost");
  try {
    if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405, { Allow: "GET, HEAD" }); res.end(); return; }
    const fichaRoute = url.pathname.startsWith(`${base}ficha/`);
    if (fichaRoute && ![`${base}ficha/demo`, `${base}ficha/demo/`].includes(url.pathname)) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }); res.end("Ficha no disponible en la demostración."); return;
    }
    if (url.pathname === `${base}ficha/demo` || url.pathname === `${base}ficha/demo/`) {
      const html = await fichaHtml();
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'" });
      res.end(req.method === "HEAD" ? undefined : html);
      return;
    }
    const relative = decodeURIComponent(url.pathname.slice(base.length)).replace(/^\/+/, "");
    const safePath = path.resolve(dist, relative || "index.html");
    if (safePath !== dist && !safePath.startsWith(`${dist}${path.sep}`)) { res.writeHead(403); res.end("Forbidden"); return; }
    if (await sendFile(res, safePath)) return;
    if (!path.extname(relative)) { if (await sendFile(res, path.join(dist, "index.html"))) return; }
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }); res.end("Not found");
  } catch (error) {
    res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" }); res.end("SSR demo is not ready: " + error.message);
  }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  createSsrServer().listen(port, "0.0.0.0", () => console.log(`FarmaCare static + SSR demo listening on port ${port} at ${base}`));
}
