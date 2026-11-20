# Sistema Distribuido de Trazabilidad y Adherencia Farmacologica

Plataforma para conectar la dispensacion de medicamentos con el seguimiento diario de dosis del paciente.

## Estructura del repositorio

```
FARMACEUTICA_2.0/
├── web/                  App web (lista para ejecutar sola)
│   ├── frontend/         Panel React (Vite)
│   ├── backend/          APIs Node.js: inventario (4001) y adherencia (4002)
│   ├── scripts/          dev.mjs (inicia todo) y verify-patient.mjs
│   ├── docker-compose.yml, docker.env.example, .dockerignore
│   └── package.json      Comandos de la web
└── movil/                App movil (lista para ejecutar sola)
    ├── app/              Proyecto Flutter (Android y Flutter web)
    ├── backend/          Copia de las APIs Node.js que consume la app
    ├── scripts/          build-mobile-ui.mjs, dev-backend.mjs, verify-mobile-unified.mjs
    └── package.json      Comandos de la movil
```

Cada carpeta tiene su propia copia del backend. Si cambias el backend en una, replica el cambio en la otra.
La app movil empaqueta la interfaz React de `web/frontend` (`npm run build:mobile-ui` en `movil/`),
por eso para recompilar la interfaz movil necesitas tener tambien la carpeta `web/` con sus dependencias instaladas.

## FarmaCare: inicio rapido

Desde la carpeta `web/`, ejecuta `npm run install:all` una vez y despues `npm run dev`.
Abre http://127.0.0.1:4173/. Este comando inicia React y los dos servicios REST.
Los puertos 4001, 4002 y 4173 deben estar libres; detiene la ejecucion anterior antes de iniciar otra.

El panel incluye resumen, pacientes, medicamentos, recetas, dosis pendientes e historial exportable.
El enlace **Espacio del paciente** abre `http://127.0.0.1:4173/#paciente/hoy`.
Este apartado tiene Mis dosis, Mis tratamientos, Mi historial y Mi perfil; permite registrar una dosis
tomada u omitida con nota opcional, consultar proximos horarios y filtrar el historial por medicamento,
estado y fecha. Sus vistas muestran solo los registros del paciente seleccionado y no incluyen controles
de inventario ni edicion de recetas. El modo de ejemplo es ficticio y no guarda en las API.
El selector es exclusivamente para pruebas locales: no es inicio de sesion ni autorizacion.
No publicar ninguno de los dos espacios con datos reales hasta implementar identidad y permisos en el servidor.
El boton **Ver ejemplo** carga datos ficticios solo en memoria del navegador; nunca los escribe en Supabase.
Para trabajar con tus registros, selecciona **Volver a mis datos**. Registra primero paciente y medicamento,
despues crea una receta con su fecha e intervalo. Los errores de conexion y de guardado se muestran en pantalla.

## Estado de la entrega

- React: navegacion, busqueda, filtros, alta/edicion/eliminacion, confirmacion de dosis, grafica y exportacion CSV.
- Flutter: Android y navegador incorporan la misma interfaz React completa: administracion y espacio del paciente, con todas sus opciones. CSV abre el selector de archivos en Android.
- Backend: validacion de recetas y stock, rechazo de dosis duplicadas, proteccion de registros relacionados y escrituras por fila en Supabase.
- CI: pruebas del backend, compilacion React, analisis/pruebas Flutter y construccion/validacion de imagenes Docker. No hay despliegue automatico configurado.
- Sin `backend/.env`, la ejecucion usa almacenamiento local. La conexion real a Supabase requiere tus credenciales y ejecutar el SQL actualizado.
- Version de desarrollo: aun no incluye autenticacion/roles ni notificaciones push en segundo plano. La seleccion de paciente no es un control de acceso.
- Las alertas actuales muestran la dosis mas reciente pendiente por receta vigente, no un historial completo de todas las dosis vencidas. El porcentaje se calcula solo sobre tomas registradas.

No publiques las APIs con datos de pacientes hasta implementar autenticacion y autorizacion por paciente.
La clave `SUPABASE_SERVICE_ROLE_KEY` se utiliza solo en el backend; nunca en React ni Flutter.

## Modulos

- `web/backend` y `movil/backend`: dos servicios REST con Node.js (misma copia en ambas carpetas).
  - Inventario y recetas: medicamentos, pacientes y prescripciones.
  - Alertas y adherencia: dosis pendientes, tomadas e ignoradas.
- `web/frontend`: panel React para farmacia/clinica.
- `movil/app`: app Flutter con el panel web completo y el espacio del paciente compartidos.
- `.github/workflows`: pipeline de pruebas y validacion.

## Docker local

La orquestacion local levanta tres contenedores independientes: inventario, adherencia y el panel React.
Los puertos se publican solo en `127.0.0.1` para evitar exponer servicios con datos de pacientes.

```bash
cd web
cp docker.env.example .env
docker compose up --build
```

Abre http://127.0.0.1:4173/. Los servicios quedan disponibles en:

- Inventario: `http://127.0.0.1:4001`
- Adherencia y alertas: `http://127.0.0.1:4002`
- Panel React: `http://127.0.0.1:4173`

Comandos utiles:

```bash
docker compose ps
docker compose logs -f inventory adherence web
docker compose down
```

Para reiniciar tambien el almacenamiento local de prueba:

```bash
docker compose down -v
```

El volumen `farmacare-data` es solo para desarrollo local. No cargues datos reales de pacientes en esta
orquestacion hasta implementar autenticacion, autorizacion, HTTPS y politicas de respaldo.

## Variables de entorno seguras

Usa [web/docker.env.example](web/docker.env.example) como plantilla y guarda los
valores reales fuera del repositorio. El archivo `.env` esta ignorado por Git.

- `USE_SUPABASE`: `false` para JSON local; `true` para Supabase.
- `SUPABASE_URL`: URL del proyecto Supabase. No es secreto, pero no debe apuntar a produccion desde entornos locales compartidos.
- `SUPABASE_SERVICE_ROLE_KEY`: secreto de backend. Nunca debe ir en React, Flutter, imagenes publicas ni commits.
- `VITE_INVENTORY_API_URL`: URL publica del servicio de inventario que usara el navegador.
- `VITE_ADHERENCE_API_URL`: URL publica del servicio de adherencia/alertas que usara el navegador.

En CI/CD, configura `SUPABASE_SERVICE_ROLE_KEY` como secreto protegido del proveedor de despliegue. No uses
valores reales en `docker-compose.yml`, `Dockerfile`, README, capturas, artefactos de prueba o logs.

## Despliegue seguro por servicio

El despliegue debe mantener inventario y alertas/adherencia como unidades separadas. Inventario gestiona
pacientes, medicamentos y recetas; adherencia calcula alertas y registra tomas. Actualiza solo el servicio
que cambio y valida que el otro siga respondiendo.

Procedimiento recomendado para un entorno de prueba con datos ficticios:

1. Construye imagenes versionadas (desde `web/`):

```bash
cd web
docker build -f backend/Dockerfile --build-arg SERVICE=inventory -t registry.example/farmacare/inventory:VERSION .
docker build -f backend/Dockerfile --build-arg SERVICE=adherence -t registry.example/farmacare/adherence:VERSION .
docker build -f frontend/Dockerfile \
  --build-arg VITE_INVENTORY_API_URL=https://inventario.example.test \
  --build-arg VITE_ADHERENCE_API_URL=https://adherencia.example.test \
  -t registry.example/farmacare/web:VERSION .
```

2. Publica las imagenes en un registro privado. No publiques imagenes con `.env`, bases JSON locales,
respaldos o datos de pacientes.
3. Despliega inventario y adherencia como servicios independientes, con health checks contra `/health`.
4. Al actualizar inventario, no reinicies adherencia. Durante el cambio, consulta
`GET /alerts/due` en adherencia y `GET /health` en ambos servicios.
5. Al actualizar adherencia, no reinicies inventario. Verifica `GET /medications` o `GET /prescriptions`
contra inventario y `GET /health` en adherencia.
6. Despliega el panel React despues de confirmar que las dos API estan sanas y que sus URLs publicas son las correctas.
7. Si falla un health check o una ruta critica, revierte solo el servicio afectado a la imagen anterior.

Antes de usar datos reales, agrega identidad, autorizacion por paciente, TLS, segregacion de redes, rotacion
de secretos, politicas de retencion y auditoria. Esta configuracion no publica servicios con datos reales.

## Base de datos con Supabase

Para persistencia compartida entre servicios se usa Supabase. Docker local tambien puede correr sin credenciales
con almacenamiento JSON de desarrollo.

1. Crea un proyecto en Supabase.
2. Abre el SQL Editor.
3. Ejecuta el script [web/backend/supabase/schema.sql](web/backend/supabase/schema.sql).
4. Copia `backend/.env.example` como `backend/.env` (en `web/backend` y/o `movil/backend`).
5. Coloca tus valores:

```bash
SUPABASE_URL=https://tu-proyecto.supabase.co
SUPABASE_SERVICE_ROLE_KEY=tu_service_role_key
USE_SUPABASE=true
```

Para desarrollo sin credenciales, el backend conserva un modo local con `backend/data/db.json`.

## Ejecutar backend

```bash
cd web/backend      # o movil/backend
npm install
npm test
npm run dev:inventory
npm run dev:adherence
```

Servicios por defecto:

- Inventario: `http://localhost:4001`
- Adherencia: `http://localhost:4002`

## Ejecutar web

```bash
cd web
npm run install:all
npm run dev      # inicia React + las dos APIs
npm test         # pruebas de backend y frontend
```

Configura `VITE_INVENTORY_API_URL` y `VITE_ADHERENCE_API_URL` si usas otros puertos.

## Ejecutar movil

```bash
npm --prefix web/frontend ci
cd movil
npm run build:mobile-ui
npm run dev:backend      # en otra terminal: inicia las APIs de movil/backend
cd app
flutter pub get
flutter run
```

La app abre el mismo panel completo de la web. En telefono, el boton de menu superior
izquierdo permite acceder a todas las secciones, incluido el Espacio del paciente.
El APK incluye la interfaz y solo necesita las API para consultar o guardar datos.
Consulta [movil/app/README.md](movil/app/README.md) para compilacion y pruebas.

Configura las URL de API en `movil/app/lib/config.dart`.

El valor por defecto `10.0.2.2` corresponde al emulador Android. Para probar Flutter en Chrome:

```bash
flutter run -d chrome --dart-define=INVENTORY_API_URL=http://localhost:4001 --dart-define=ADHERENCE_API_URL=http://localhost:4002
```

Para un telefono fisico, utiliza la IP de la computadora en ambas variables. Android permite HTTP local
solo en la variante debug; utiliza HTTPS al publicar. Flutter se verifico con la version 3.41.9.

Para generar y abrir una vista de Flutter en esta computadora:

```bash
cd movil
npm run build:mobile-ui
cd app
flutter build web --dart-define=INVENTORY_API_URL=http://localhost:4001 --dart-define=ADHERENCE_API_URL=http://localhost:4002
cd ..
npm run preview:mobile
```

Abre http://127.0.0.1:4174/. Mantiene las APIs iniciadas con `npm run dev:backend` (en `movil/`) en otra terminal.
Esta compilacion de prueba usa las API locales, no las de un servidor publicado.

### APK Android de prueba

El APK debug generado esta en `movil/app/build/app/outputs/flutter-apk/app-debug.apk`.
Se compilo con las direcciones por defecto del emulador Android (`10.0.2.2:4001` y `10.0.2.2:4002`).
Para instalarlo en un telefono fisico y conectarlo a tu computadora, recompila con la IP de tu red:

```bash
flutter build apk --debug --dart-define=INVENTORY_API_URL=http://IP_DE_TU_PC:4001 --dart-define=ADHERENCE_API_URL=http://IP_DE_TU_PC:4002
```

La computadora y el telefono deben estar en la misma red y los puertos de las API deben ser accesibles.
Este APK es de desarrollo: no esta firmado para distribucion en una tienda ni incluye notificaciones push.

Si el lanzador `flutter.bat` se queda bloqueado en este equipo, se puede ejecutar el SDK directamente:

```powershell
& C:/flutter/bin/cache/dart-sdk/bin/dart.exe C:/flutter/bin/cache/flutter_tools.snapshot analyze
```

## Endpoints principales

### Inventario y recetas

- `GET /health`
- `GET /medications`
- `POST /medications`
- `GET /medications/:id`
- `PUT /medications/:id`
- `DELETE /medications/:id`
- `GET /patients`
- `POST /patients`
- `GET /prescriptions`
- `GET /prescriptions?patientId=...` (filtro de consulta; no sustituye autorizacion)
- `POST /prescriptions`
- `GET /prescriptions/:id`
- `PUT /prescriptions/:id`
- `DELETE /prescriptions/:id`

### Alertas y adherencia

- `GET /health`
- `GET /alerts/due?patientId=...`
- `POST /adherence`
- `GET /adherence?patientId=...`
- `POST /reminders`
- `GET /reminders?patientId=...`

## Flujo esperado

1. La farmacia registra medicamentos.
2. La clinica crea una receta para un paciente.
3. El servicio de alertas calcula dosis programadas.
4. El paciente o cuidador registra la dosis como tomada o ignorada.
5. Si una dosis no se confirma, el administrador registra un recordatorio desde dosis pendientes.
6. Web y movil consumen la misma API.
