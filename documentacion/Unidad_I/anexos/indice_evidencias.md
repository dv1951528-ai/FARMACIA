# Índice de evidencias de FarmaCare

Corte documental: 23 de septiembre de 2026. Rutas relativas a la raíz del proyecto. No se anexan datos identificables de pacientes ni secretos.

| ID | Archivo o carpeta | Qué demuestra |
| --- | --- | --- |
| EV01 | README.md; backend/src/inventory-service.js; backend/src/adherence-service.js | Arquitectura y arranque local de dos servicios |
| EV02 | backend/supabase/schema.sql; backend/src/storage.js; backend/.env.example | Esquema y código de persistencia, no conexión real validada |
| EV03 | web/src/App.jsx; web/src/components/DashboardOverview.jsx | Cliente React y módulos |
| EV04 | mobile/lib/main.dart; mobile/lib/api.dart; mobile/lib/config.dart | Cliente Flutter |
| EV05 | backend/test/services.test.js; mobile/test/widget_test.dart | Casos de prueba existentes, no resultados de aceptación fechados |
| EV06 | .github/workflows/ci.yml | Definición de CI, no evidencia de ejecución remota ni CD |
| EV07 | mobile/build/app/outputs/flutter-apk/app-debug.apk | Compilación Android de desarrollo |

## Registro de prueba por completar al ejecutar

Identificador; caso CA; historia HU; requisito; versión o commit; fecha; entorno; pasos; resultado esperado; resultado obtenido; estado; archivo de soporte; ejecutor; revisor.

## Minuta por completar cuando ocurra una reunión

Fecha; asistentes reales; tema; decisiones; responsables; vencimientos; evidencia de aceptación.

Este índice no simula reuniones, aprobaciones ni resultados de prueba.
