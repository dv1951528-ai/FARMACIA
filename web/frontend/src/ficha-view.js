import React from "react";

export function Ficha({ patient }) {
  return React.createElement("article", { className: "fc-card" },
    React.createElement("p", { className: "fc-label" }, "FICHA DE DEMOSTRACIÓN · NO ES UN EXPEDIENTE REAL"),
    React.createElement("h1", null, patient.name),
    React.createElement("p", { className: "fc-muted" }, patient.notice),
    React.createElement("section", { className: "fc-treatment" },
      React.createElement("h2", null, "Tratamiento de ejemplo"),
      React.createElement("p", null, React.createElement("strong", null, patient.medication)),
      React.createElement("p", null, patient.dose),
      React.createElement("p", { className: "fc-muted" }, patient.schedule)),
    React.createElement("button", { className: "fc-button", type: "button", id: "ficha-confirm" }, "Marcar como revisada"),
    React.createElement("p", { id: "ficha-status", role: "status", "aria-live": "polite" }, ""));
}
