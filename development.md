# Desarrollo de GameLog

[Inicio](README.md) · [Guía de uso](guide.md) · [Supabase](supabase.md) · [Recursos gráficos](ARTE.md)

GameLog usa React y Vite. El repositorio incluye el catálogo necesario para empezar. Las cuentas son opcionales y [Vercel](#publicación-en-vercel) sirve la aplicación en producción.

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

En Windows, [Abrir GameLog.cmd](Abrir%20GameLog.cmd) abre la instancia local si ya está en marcha. Si hace falta, instala las dependencias y genera `dist/` antes de iniciar la vista previa. Cuando ya existe una compilación, ejecuta `npm run build` para incorporar cambios. Desarrollo y vista previa con `npm start` comparten el puerto 5173.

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

El [flujo de GitHub Actions](.github/workflows/catalog.yml) está programado para los lunes a las 04:23 UTC. También puede iniciarse en **Actions → Actualizar catálogo de GameLog → Run workflow** sobre `main`.

1. Descarga los metadatos de LaunchBox y ejecuta [el generador](server/build_catalog.py). El proceso se detiene si el índice contiene menos de 130.000 títulos o menos de 70.000 portadas.
2. Instala las dependencias, ejecuta `npm test` y compila para Vercel.
3. Si hay cambios, el bot sube únicamente `server/catalog.json.gz` y `src/systems.js` a `main`. El flujo necesita permiso de escritura en esa rama.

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

[El servidor de pruebas](tests/vercel.py) abre la compilación de `dist-vercel/` en un puerto temporal y ejecuta [exploración](tests/explore.py) y [biblioteca](tests/flows.py) con perfiles aislados en escritorio y móvil. Las capturas se guardan en `.test-results/`.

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

[La prueba de cuentas](tests/accounts.py) simula Supabase en Chrome. Comprueba el registro, la copia local, los conflictos entre dos dispositivos, el cambio de cuenta y la solicitud de recuperación. Para comprobar la entrega real de mensajes, sigue la [prueba de correo](supabase.md#correo).

## Publicación en Vercel

El repositorio oficial ya está conectado a [GameLog en Vercel](https://gamelog-app.vercel.app/). Los cambios en `main` activan el despliegue. [vercel.json](vercel.json) define la instalación con `npm ci`, las pruebas y la compilación con `npm test && npm run build:vercel`. Vercel publica `dist-vercel/`.

Si el despliegue falla, revisa el registro de compilación en **Vercel → Deployments**. Si falta una actualización del catálogo, comprueba primero si GitHub Actions generó un cambio en `main`. Para cambiar de dominio, actualiza también [las direcciones de retorno de Supabase](supabase.md#direcciones-de-retorno).
