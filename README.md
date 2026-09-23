# Sistema Distribuido de Trazabilidad y Adherencia Farmacologica

Plataforma para conectar la dispensacion de medicamentos con el seguimiento diario de dosis del paciente.

## FarmaCare: inicio rapido

Desde la carpeta principal, ejecuta `npm --prefix web install` una vez y despues `npm run dev`.
Abre http://127.0.0.1:4173/. Este comando inicia React y los dos servicios REST.
Los puertos 4001, 4002 y 4173 deben estar libres; detiene la ejecucion anterior antes de iniciar otra.

El panel incluye resumen, pacientes, medicamentos, recetas, dosis pendientes e historial exportable.
El boton **Ver ejemplo** carga datos ficticios solo en memoria del navegador; nunca los escribe en Supabase.
Para trabajar con tus registros, selecciona **Volver a mis datos**. Registra primero paciente y medicamento,
despues crea una receta con su fecha e intervalo. Los errores de conexion y de guardado se muestran en pantalla.

## Estado de la entrega

- React: navegacion, busqueda, filtros, alta/edicion/eliminacion, confirmacion de dosis, grafica y exportacion CSV.
- Flutter: proyecto Android y web, seleccion de paciente, dosis, tratamientos, historial y manejo de errores.
- Backend: validacion de recetas y stock, rechazo de dosis duplicadas, proteccion de registros relacionados y escrituras por fila en Supabase.
- CI: pruebas del backend, compilacion React y analisis/pruebas Flutter. No hay despliegue automatico configurado.
- Sin `backend/.env`, la ejecucion usa almacenamiento local. La conexion real a Supabase requiere tus credenciales y ejecutar el SQL actualizado.
- Version de desarrollo: aun no incluye autenticacion/roles ni notificaciones push en segundo plano. La seleccion de paciente no es un control de acceso.
- Las alertas actuales muestran la dosis mas reciente pendiente por receta vigente, no un historial completo de todas las dosis vencidas. El porcentaje se calcula solo sobre tomas registradas.

No publiques las APIs con datos de pacientes hasta implementar autenticacion y autorizacion por paciente.
La clave `SUPABASE_SERVICE_ROLE_KEY` se utiliza solo en el backend; nunca en React ni Flutter.

## Modulos

- `backend`: dos servicios REST con Node.js.
  - Inventario y recetas: medicamentos, pacientes y prescripciones.
  - Alertas y adherencia: dosis pendientes, tomadas e ignoradas.
- `web`: panel React para farmacia/clinica.
- `mobile`: base Flutter para paciente o cuidador.
- `.github/workflows`: pipeline de pruebas y validacion.

## Base de datos con Supabase

Este proyecto no usa Docker. Para persistencia se usa Supabase.

1. Crea un proyecto en Supabase.
2. Abre el SQL Editor.
3. Ejecuta el script [backend/supabase/schema.sql](/C:/Users/danie/Desktop/FARMACEUTICA/backend/supabase/schema.sql).
4. Copia [backend/.env.example](/C:/Users/danie/Desktop/FARMACEUTICA/backend/.env.example) como `backend/.env`.
5. Coloca tus valores:

```bash
SUPABASE_URL=https://tu-proyecto.supabase.co
SUPABASE_SERVICE_ROLE_KEY=tu_service_role_key
USE_SUPABASE=true
```

Para desarrollo sin credenciales, el backend conserva un modo local con `backend/data/db.json`.

## Ejecutar backend

```bash
cd backend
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
npm install
npm run dev
```

Configura `VITE_INVENTORY_API_URL` y `VITE_ADHERENCE_API_URL` si usas otros puertos.

## Ejecutar mobile

```bash
cd mobile
flutter pub get
flutter run
```

Configura las URL de API en `mobile/lib/config.dart`.

El valor por defecto `10.0.2.2` corresponde al emulador Android. Para probar Flutter en Chrome:

```bash
flutter run -d chrome --dart-define=INVENTORY_API_URL=http://localhost:4001 --dart-define=ADHERENCE_API_URL=http://localhost:4002
```

Para un telefono fisico, utiliza la IP de la computadora en ambas variables. Android permite HTTP local
solo en la variante debug; utiliza HTTPS al publicar. Flutter se verifico con la version 3.41.9.

Para generar y abrir una vista de Flutter en esta computadora:

```bash
cd mobile
flutter build web --dart-define=INVENTORY_API_URL=http://localhost:4001 --dart-define=ADHERENCE_API_URL=http://localhost:4002
cd ..
npm run preview:mobile
```

Abre http://127.0.0.1:4174/. Mantiene los servicios iniciados con `npm run dev` en otra terminal.
Esta compilacion de prueba usa las API locales, no las de un servidor publicado.

### APK Android de prueba

El APK debug generado esta en `mobile/build/app/outputs/flutter-apk/app-debug.apk`.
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
- `POST /prescriptions`
- `GET /prescriptions/:id`
- `PUT /prescriptions/:id`
- `DELETE /prescriptions/:id`

### Alertas y adherencia

- `GET /health`
- `GET /alerts/due?patientId=...`
- `POST /adherence`
- `GET /adherence?patientId=...`

## Flujo esperado

1. La farmacia registra medicamentos.
2. La clinica crea una receta para un paciente.
3. El servicio de alertas calcula dosis programadas.
4. El paciente o cuidador registra la dosis como tomada o ignorada.
5. Web y movil consumen la misma API.
