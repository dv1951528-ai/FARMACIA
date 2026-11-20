# FarmaCare móvil

La app Android y la vista Flutter web incorporan **la misma aplicación React de `web/frontend/src`**.
Se abre el panel completo: Resumen, Pacientes, Medicamentos, Recetas, Dosis pendientes,
Historial de tomas y Espacio del paciente. Comparten formularios, filtros, altas, ediciones,
eliminaciones, confirmación de dosis, recordatorios, gráfica y exportación CSV.
El menú de la esquina superior izquierda muestra todas las secciones en el teléfono.

## Preparar y ejecutar

Desde la carpeta `movil/`:

```bash
npm --prefix ../web/frontend ci
npm run build:mobile-ui
npm run dev:backend
```

En otra terminal:

```bash
cd movil/app
flutter pub get
flutter run -d emulator-5554
```

Android utiliza `10.0.2.2:4001` y `10.0.2.2:4002` para conectar el emulador con las API
locales. Para un teléfono físico, compila con la IP de la computadora:

```bash
flutter build apk --debug --dart-define=INVENTORY_API_URL=http://IP_DE_TU_PC:4001 --dart-define=ADHERENCE_API_URL=http://IP_DE_TU_PC:4002
```

La computadora y el teléfono deben compartir red y poder acceder a esos puertos.
La interfaz está incluida en el APK; no requiere ejecutar el servidor React.
Los datos siguen requiriendo las dos API. Sin conexión se muestra el error y se puede
reintentar o utilizar Ver ejemplo (solo datos ficticios en memoria).

## Vista en navegador

```bash
# Desde movil/, repetir después de cambiar web/frontend/src:
npm run build:mobile-ui
cd app
flutter build web
cd ..
npm run preview:mobile
```

Abre http://127.0.0.1:4174/. En navegador las API predeterminadas son `localhost:4001`
y `localhost:4002`; también aceptan las variables `--dart-define` anteriores.

## Construcción y verificación

```bash
npm run build:mobile-ui
cd app
flutter analyze
flutter test
flutter build apk --debug
```

El APK queda en `build/app/outputs/flutter-apk/app-debug.apk`.
Gradle recompila la interfaz antes de cada compilación Android cuando cambia `web/frontend/src`.
Los archivos generados de `assets/site` están ignorados por Git; CI los genera antes de
analizar, probar y compilar Android y Flutter web. Se requiere Node y `web/frontend/node_modules`.

Android carga exclusivamente la interfaz incluida mediante un WebView local HTTPS.
El botón Atrás cierra primero el diálogo o menú abierto y luego vuelve al Resumen.
Exportar CSV abre el selector de archivos de Android para elegir dónde guardarlo,
sin permisos generales de almacenamiento. El navegador conserva la descarga habitual.
La variante debug admite API HTTP locales; las compilaciones de distribución requieren HTTPS.

Se conservan las limitaciones de la web: prototipo sin autenticación/roles y recordatorios
registrados, sin notificaciones push. No usar datos reales en un despliegue público.
