# FarmaCare PWA: entrega y estado de despliegue

La copia incluye la PWA, SSR de ficha ficticia, outbox offline y endpoints Web Push. El código se prepara para el repositorio público dv1951528-ai/FARMACIA. El frontend compila para /FARMACIA/; Pages y los servicios de producción aún requieren configuración. La demo no tiene autenticación y no debe usarse con datos clínicos reales.

## Pruebas reproducidas

- npm --prefix web/frontend test: 12/12 aprobadas.
- npm --prefix web/backend test: 4/4 aprobadas con loopback disponible.
- Build de producción con GITHUB_PAGES=true: aprobado; Vite advierte que el chunk MapLibre es de ~1.05 MB.
- Brave local mostró Splash/Home y la opción Instalar. No se instaló standalone ni se concedió permiso Push.
- Prueba SSR integrada: HTML de demo, bundle de hidratación, 404 para rutas de otros pacientes e interacción hidratada verificada.

## Componentes

- Frontend: App Shell, manifest, íconos, Service Worker, cachés, actualización y cola IndexedDB para dosis.
- SSR: GET /ficha/demo en server.mjs e hidratación React; solo usa datos ficticios.
- Backend: suscripciones Push y notificación genérica VAPID; prueba backend con proveedor simulado.
- .github/workflows/deploy-pages.yml y render.yaml: plantillas de despliegue.

## Pendientes

1. Remitir C1–C12 al profesor por comentario privado y esperar autorización.
2. Habilitar Pages con fuente GitHub Actions y crear los tres servicios Render desde render.yaml.
3. Cargar secrets Supabase/VAPID en Render y definir las variables FARMACARE_* con URLs HTTPS reales.
4. Ejecutar instalación standalone, offline/DevTools, sincronización al reconectar, actualización, recepción Push, GPS permitido/denegado y Lighthouse; adjuntar evidencia.
5. Actualizar el informe con URLs y resultados verificados. No declarar la aplicación publicada antes de comprobar los endpoints.
