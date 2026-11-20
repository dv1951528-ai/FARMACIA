import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const children = [
  spawn(process.execPath, ["src/inventory-service.js"], {
    cwd: path.join(root, "backend"),
    stdio: "inherit",
  }),
  spawn(process.execPath, ["src/adherence-service.js"], {
    cwd: path.join(root, "backend"),
    stdio: "inherit",
  }),
  spawn(
    process.execPath,
    [
      "node_modules/vite/bin/vite.js",
      "--host",
      "127.0.0.1",
      "--port",
      process.env.WEB_PORT || "4173",
      "--strictPort",
    ],
    { cwd: path.join(root, "frontend"), stdio: "inherit" },
  ),
];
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
