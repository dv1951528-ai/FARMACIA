import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import path from "node:path";
import React from "react";
import { renderToString } from "react-dom/server";
import { Ficha } from "./src/ficha-view.js";

const root = path.dirname(fileURLToPath(import.meta.url));
const base = process.env.GITHUB_PAGES === "true" ? "/FARMACIA/" : "/";
const patient = {
  id: "demo",
  name: "Paciente de demostración",
  notice: "Contenido ficticio para mostrar renderizado del servidor e hidratación React.",
  medication: "Tratamiento de ejemplo",
  dose: "Según indicación de su profesional de salud",
  schedule: "No corresponde a una pauta médica real.",
};

function fichaDemoRoute() {
  return {
    name: "farmacare-ficha-demo-route",
    apply: "build",
    generateBundle(_options, bundle) {
      const entry = Object.values(bundle).find(
        (item) => item.type === "chunk" && item.isEntry && item.facadeModuleId?.endsWith("src/ficha-hydrate.jsx"),
      );
      if (!entry) throw new Error("No se generó el bundle de hidratación de la ficha demo.");
      const css = [...(entry.viteMetadata?.importedCss || [])]
        .map((file) => `<link rel="stylesheet" href="${base}${file}">`)
        .join("");
      const data = JSON.stringify(patient).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
      const markup = renderToString(React.createElement(Ficha, { patient }));
      const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#187b61"><title>Ficha de demostración | FarmaCare</title>${css}<style>body{margin:0;padding:32px 18px;background:#f4f8f6;color:#193b31;font:16px system-ui,sans-serif}.fc-card{box-sizing:border-box;max-width:620px;margin:8vh auto;padding:clamp(24px,6vw,42px);border:1px solid #d7e6df;border-radius:22px;background:#fff;box-shadow:0 18px 48px #173e3018}.fc-label{font-size:.72rem;font-weight:800;letter-spacing:.08em;color:#187b61}.fc-card h1{font-size:2rem}.fc-card h2{font-size:1.15rem}.fc-muted{color:#5c6f68;line-height:1.55}.fc-treatment{margin:24px 0;padding:18px;border-radius:14px;background:#f1f7f4}.fc-button{border:0;border-radius:10px;padding:12px 18px;background:#187b61;color:white;font:inherit;font-weight:700;cursor:pointer}</style></head><body><main id="ficha-root">${markup}</main><script id="ficha-data" type="application/json">${data}</script><script type="module" src="${base}${entry.fileName}"></script></body></html>`;
      this.emitFile({ type: "asset", fileName: "ficha/demo/index.html", source: html });
    },
  };
}

export default defineConfig({
  plugins: [react(), fichaDemoRoute()],
  base,
  build: {
    outDir: "dist",
    sourcemap: false,
    manifest: true,
    rollupOptions: {
      input: {
        app: path.join(root, "index.html"),
        ficha: path.join(root, "src/ficha-hydrate.jsx"),
      },
    },
  },
});
