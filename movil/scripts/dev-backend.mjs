// Inicia las dos APIs (inventario :4001 y adherencia :4002) que consume la app movil.
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const backend = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "backend");
const children = ["src/inventory-service.js", "src/adherence-service.js"].map((script) =>
  spawn(process.execPath, [script], { cwd: backend, stdio: "inherit" }),
);
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  children.forEach((child) => child.kill());
  process.exitCode = code;
}
children.forEach((child) => {
  child.on("error", (error) => {
    console.error(error.message);
    stop(1);
  });
  child.on("exit", (code) => {
    if (!stopping) stop(code || 1);
  });
});
process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());
