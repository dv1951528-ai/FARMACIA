# Sincronización offline

La confirmación offline se guarda en IndexedDB con identificador prescriptionId::scheduledAt. Al volver la red, el cliente pide vaciar la outbox; Background Sync ejecuta el mismo flujo en navegadores compatibles. HTTP 409 significa que el servidor ya recibió la dosis y permite borrar el elemento local sin duplicarlo. El código está implementado; falta adjuntar una prueba E2E de desconexión y reconexión.
