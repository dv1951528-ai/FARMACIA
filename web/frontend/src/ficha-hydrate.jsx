import React from "react";
import { hydrateRoot } from "react-dom/client";
import { Ficha } from "./ficha-view.js";

const dataNode = document.getElementById("ficha-data");
const patient = JSON.parse(dataNode?.textContent || "{}");
hydrateRoot(document.getElementById("ficha-root"), <Ficha patient={patient} />);
document.getElementById("ficha-root")?.addEventListener("click", (event) => {
  if (event.target?.id === "ficha-confirm") {
    const status = document.getElementById("ficha-status");
    if (status) status.textContent = "Ficha de demostración revisada en este dispositivo.";
  }
});
