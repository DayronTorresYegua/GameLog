# Desarrollo de MyGameJourney

[Inicio](README.md) · [Guía de uso](guide.md) · [Supabase](supabase.md) · [Recursos gráficos](ARTE.md)

MyGameJourney usa React y Vite. El repositorio incluye el catálogo necesario para empezar. Las cuentas son opcionales y [Vercel](#publicación-en-vercel) sirve la aplicación en producción.

## Ejecutar en local

Usa Node.js 24 o 26 con npm. Desde la raíz del repositorio, ejecuta los comandos en orden y abre la dirección que muestra Vite.

```sh
npm ci
npm run dev
```

Si no configuras [Supabase](supabase.md#cliente-web), puedes trabajar con la biblioteca local. Para probar cuentas sin contactar con un servidor real, usa [la prueba con Supabase simulado](#pruebas-de-cuentas).

| Comando | Resultado |
| --- | --- |
| `npm run dev` | Servidor de desarrollo con recarga al editar. |
| `npm run build` | Compila la aplicación local en `dist/`. |
| `npm start` | Sirve la compilación local con Vite en el puerto 5173. |
| `npm run preview` | Abre la vista previa de `dist/` en el puerto que indique Vite. |
| `npm run build:vercel` | Genera la versión estática con el catálogo para el navegador en `dist-vercel/`. |
| `npm test` | Ejecuta las pruebas de Node.js del catálogo, la biblioteca y los cambios en la nube. |

En Windows, [Abrir MyGameJourney.cmd](Abrir%20MyGameJourney.cmd) abre la instancia local si ya está en marcha. Si hace falta, instala las dependencias y genera `dist/` antes de iniciar la vista previa. Cuando ya existe una compilación, ejecuta `npm run build` para incorporar cambios. Desarrollo y vista previa con `npm start` comparten el puerto 5173.

## Dónde está cada función

| Función | Archivos principales |
| --- | --- |
| Navegación, biblioteca y fichas | [App.jsx](src/App.jsx), [Library.jsx](src/Library.jsx), [Dialogs.jsx](src/Dialogs.jsx) |
| Exploración y búsqueda | [Explore.jsx](src/Explore.jsx), [useCatalog.jsx](src/useCatalog.jsx), [catalogIndex.js](src/catalogIndex.js) |
| Filtros, fechas, importación y exportación | [library.js](src/library.js) |
| Persistencia local y sincronización | [storage.js](src/storage.js), [useLibrary.js](src/useLibrary.js), [cloud.js](src/cloud.js) |
| Cuentas, perfil y estadísticas | [Account.jsx](src/Account.jsx), [ProfileImage.jsx](src/ProfileImage.jsx), [Statistics.jsx](src/Statistics.jsx) |

## Catálogo

La [selección integrada](src/catalog.js) se combina con el índice de LaunchBox de `server/catalog.json.gz`. El buscador reconoce nombres alternativos y elimina duplicados por título normalizado. Por ejemplo, `pokemon emerald` y `pokemon esmeralda` encuentran la misma ficha.

| Entorno | Cómo se resuelven las búsquedas |
| --- | --- |
| Producción y compilaciones en modo `vercel` | Un [Web Worker](src/catalog.worker.js) carga el índice en el navegador cuando se necesita. Las portadas externas requieren conexión. |
| Desarrollo y vista previa local de `dist/` | El [servidor de Vite](server/search.js) consulta el índice y también busca en Steam cuando se escriben dos o más caracteres en **Explorar** o **Añadir juego**. |

### Actualización del catálogo

El [flujo de GitHub Actions](.github/workflows/catalog.yml) está programado para los lunes a las 04:23 UTC. También puede iniciarse en **Actions → Actualizar catálogo de MyGameJourney → Run workflow** sobre `main`.

1. Descarga los metadatos de LaunchBox y ejecuta [el generador](server/build_catalog.py). La generación solo puede leer el repositorio. Los máximos son 192 MiB para el ZIP, 900 MiB para el XML, 12 MiB para el índice comprimido y 48 MiB para el JSON. Se exigen de 130.000 a 220.000 títulos y al menos 70.000 portadas.
2. Ejecuta las pruebas de límites, instala las dependencias, ejecuta `npm test`, compila para Vercel y restaura una copia en Chrome. Entrega solo el índice y el módulo de plataformas como artefacto.
3. Si hay cambios, el bot sube únicamente `server/catalog.json.gz` y `src/systems.js` a `main`. Solo el trabajo de publicación tiene permiso de escritura. Verifica los datos sin ejecutar el módulo descargado. Si cambian más del 10 % de las fichas o del número de portadas, o más de cinco plataformas, revisa el artefacto y tramita el cambio manualmente mediante una solicitud de incorporación.

Los títulos nuevos aparecen en el buscador cuando figuran en los metadatos y se publica la compilación actualizada. Las colecciones personales se guardan por separado.

Como el bot puede haber actualizado `main`, comprueba el estado de Git antes de trabajar. Si estás en `main` y tienes el directorio limpio, puedes incorporar sus cambios con `git pull --ff-only`.

### Regenerar el índice en local

Usa Python 3.14 y `curl`, como en la automatización. El script reutiliza `.metadata.zip` si existe en la raíz. Para obtener una descarga nueva, aparta antes el ZIP anterior. Si falta, el script lo descarga de LaunchBox.

```sh
python server/build_catalog.py
npm test
npm run build:vercel
```

Reinicia el servidor de desarrollo si ya había cargado el índice anterior. El ZIP y los archivos temporales quedan fuera de Git.

## Pruebas

Las pruebas de navegador necesitan Google Chrome instalado en el equipo y [Playwright para Python](https://playwright.dev/python/docs/library) en tu entorno de Python. Ejecuta los comandos desde la raíz.

```sh
python -m pip install playwright
npm run build:vercel
python tests/vercel.py
```

[El servidor de pruebas](tests/vercel.py) abre la compilación de `dist-vercel/` en un puerto temporal y ejecuta [exploración](tests/explore.py), [biblioteca](tests/flows.py), recuperación, conflictos, perfil y catálogo con perfiles aislados en escritorio y móvil. Las capturas se guardan en `.test-results/`.

La prueba rápida `python tests/vercel.py --security` verifica la restauración de Super Metroid, los conflictos locales y la política CSP de Vercel. Añade `--report` para comprobarla en modo de informe. Ejecuta también `python tests/catalog_limits.py` y `python server/validate_catalog.py`. El comando `npm test` incluye PostgreSQL en memoria y la comprobación de cada fila del índice.

Con `npm run dev` activo en otra terminal, puedes ejecutar dos comprobaciones adicionales.

- `python tests/catalog.py` prueba la búsqueda, la paginación y los filtros.
- `python tests/profile.py` prueba el avatar, el fondo, el encuadre y la persistencia tras recargar.

### Pruebas de cuentas

En una sesión independiente de PowerShell, ejecuta el siguiente bloque. Cierra esa sesión al terminar para descartar las variables temporales.

```powershell
$env:VITE_SUPABASE_URL = 'https://gamelog-test.invalid'
$env:VITE_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test'
npm run build:vercel -- --outDir .test-results/account
python tests/vercel.py --accounts
```

[La prueba de cuentas](tests/accounts.py) simula Supabase en Chrome. Comprueba el registro, la copia local, los conflictos entre dos dispositivos, el cambio de cuenta, las respuestas de error, los permisos simulados y la recuperación hasta cambiar la contraseña. Para comprobar la entrega real de mensajes, sigue la [prueba de correo](supabase.md#correo).

## Publicación en Vercel

El repositorio oficial ya está conectado a [MyGameJourney en Vercel](https://mygamejourney.vercel.app/). Los cambios en `main` activan el despliegue. [vercel.json](vercel.json) define la instalación con `npm ci`, las pruebas y la compilación con `npm test && npm run build:vercel`. Vercel publica `dist-vercel/`.

Si el despliegue falla, revisa el registro de compilación en **Vercel → Deployments**. Si falta una actualización del catálogo, comprueba primero si GitHub Actions generó un cambio en `main`. Para cambiar de dominio, actualiza también [las direcciones de retorno de Supabase](supabase.md#direcciones-de-retorno).
