# Guía de publicación de FarmaCare

## Arquitectura

- GitHub Pages sirve Vite desde /FARMACIA/ mediante .github/workflows/deploy-pages.yml.
- Render aloja tres servicios: frontend + SSR, API de inventario y API de adherencia/Push.
- Supabase almacena datos backend; claves VAPID habilitan Push.

## Pasos del propietario de las cuentas

1. En GitHub, abre Settings → Pages en dv1951528-ai/FARMACIA y selecciona GitHub Actions.
2. En Render, crea un Blueprint desde el repositorio y confirma farmacare-ssr, farmacare-inventory y farmacare-adherence.
3. Configura SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en ambos servicios API. En adherence agrega VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY y PUSH_ENABLED=true. Los secretos solo van en Render.
4. Ejecuta la migración web/backend/supabase/schema.sql.
5. Copia las URLs HTTPS de Render y crea las variables FARMACARE_INVENTORY_API_URL, FARMACARE_ADHERENCE_API_URL y FARMACARE_SSR_URL en GitHub Actions.
6. Ejecuta Build and deploy FarmaCare PWA y comprueba health y /FARMACIA/ficha/demo.
7. Completa CP-04–CP-15 desde navegador/dispositivo y adjunta evidencia.

No se incluyen claves ni URLs inventadas. La app base no tiene autenticación clínica; no publiques datos reales de pacientes.
