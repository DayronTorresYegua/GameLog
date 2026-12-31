# Desarrollo de GameLog

[Volver al inicio](README.md) · [Guía de uso](guide.md)

## Entorno local

El proyecto usa React y Vite. Con Node.js 24 o 26, ejecuta `npm ci` y después `npm run dev`. Abre la dirección que indique Vite. En Windows, **Abrir GameLog.cmd** inicia la versión compilada. Para actualizar esa versión ejecuta `npm run build`. El lanzador y el servidor de desarrollo comparten el puerto 5173.

## Vercel

Importa el repositorio de GitHub en [Vercel](https://vercel.com/new) y selecciona la raíz del proyecto. Usa la rama `main` para producción. El archivo [vercel.json](vercel.json) define la instalación, las pruebas, la compilación con Vite y la carpeta de salida. Vercel recibe directamente los cambios de GitHub. La publicación puede continuar aunque el servicio de GitHub Actions tenga retrasos.

Después del primer despliegue, copia el dominio estable de producción desde **Settings → Domains** y configura [las direcciones de retorno de Supabase](supabase.md#direcciones-de-retorno). No uses la URL de una vista previa para los correos de confirmación. Si quieres mantener únicamente Vercel, despublica el sitio de GitHub Pages después de trasladar los datos locales.

## Catálogo

El buscador combina una selección de títulos con el índice de [LaunchBox](https://gamesdb.launchbox-app.com/Metadata.zip) incluido en `server/catalog.json.gz`. El índice agrupa alias regionales y prioriza ediciones publicadas. El [flujo semanal](.github/workflows/catalog.yml) de GitHub Actions descarga el ZIP y genera el catálogo cada lunes a las 04:23 UTC. Si los datos cambian y pasan las pruebas, el bot actualiza únicamente `server/catalog.json.gz` y `src/systems.js` en `main`. El cambio llega a Vercel mediante la integración Git. Antes de trabajar en local usa `git pull --ff-only` con el directorio limpio para incorporar posibles actualizaciones.

El flujo necesita permiso para escribir en `main`. Si hay reglas de protección que lo impiden, revisa el resultado en **Actions → Actualizar catálogo de GameLog**. También puedes ejecutarlo manualmente. El proceso se detiene si falla la descarga, si hay menos de 130.000 títulos o 70.000 portadas o si fallan las pruebas.

Para regenerarlo en local, instala curl, coloca una copia reciente de los metadatos en `.metadata.zip` en la raíz y ejecuta `python server/build_catalog.py` con Python 3.14. El script descarga el archivo solo si falta. Reinicia el servidor o vuelve a compilar después del cambio.

- En la web estática, un Web Worker procesa el índice comprimido en el navegador. Las portadas externas requieren conexión.
- En desarrollo, el servidor procesa el índice y envía a Steam las búsquedas de dos o más caracteres de **Explorar** y **Añadir juego**.

## Cuentas

Consulta [Supabase](supabase.md) para conectar la base de datos. Sin configuración de Supabase, la aplicación utiliza la biblioteca local.

## Pruebas

- `npm test` comprueba catálogo, búsqueda, filtros, fechas, puntuaciones y copias.
- `npm run build:vercel` genera la versión estática en `dist-vercel/`.
- Con Python, Playwright y Chrome instalados, ejecuta `python tests/pages.py` tras compilar para probar la versión estática en la raíz del dominio con perfiles temporales. Las capturas se guardan en `.test-results/`.

Para probar cuentas sin enviar correos ni conectar a Supabase, compila con estas variables temporales en una sesión PowerShell independiente.

```powershell
$env:VITE_SUPABASE_URL = 'https://gamelog-test.invalid'
$env:VITE_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test'
npm run build:vercel -- --outDir .test-results/account
python tests/pages.py --accounts
```

La prueba simula las respuestas HTTP de Supabase en Chrome y comprueba la copia local, los conflictos, los cambios de usuario y la solicitud de recuperación de contraseña.

## Recursos gráficos

Las portadas proceden de Steam, LaunchBox, Twitch e IGDB. El logotipo es un SVG propio. El icono del mando procede de [Lucide](https://lucide.dev/icons/gamepad-2).
