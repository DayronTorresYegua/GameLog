# Desarrollo de GameLog

[Volver al inicio](README.md) · [Guía de uso](guide.md)

## Entorno local

El proyecto usa React y Vite. Con Node.js 24 o 26, ejecuta `npm ci` y después `npm run dev`. Abre la dirección que indique Vite. En Windows, **Abrir GameLog.cmd** inicia la versión compilada. Para actualizar esa versión ejecuta `npm run build`. El lanzador y el servidor de desarrollo comparten el puerto 5173.

## Catálogo

El buscador combina una selección de títulos con el índice de [LaunchBox](https://gamesdb.launchbox-app.com/Metadata.zip) incluido en `server/catalog.json.gz`. El índice agrupa alias regionales y prioriza ediciones publicadas. Su actualización es manual.

Para regenerarlo, coloca una copia reciente de los metadatos en `.metadata.zip` en la raíz y ejecuta `python server/build_catalog.py` con Python 3.14. El script descarga el archivo solo si falta. Reinicia el servidor o vuelve a compilar después del cambio.

- En la web estática, un Web Worker procesa el índice comprimido en el navegador. Las portadas externas requieren conexión.
- En desarrollo, el servidor procesa el índice y envía a Steam las búsquedas de dos o más caracteres de **Explorar** y **Añadir juego**.

## Pruebas

- `npm test` comprueba catálogo, búsqueda, filtros, fechas, puntuaciones y copias.
- `npm run build:pages` genera la versión estática en `dist-pages/`.
- Con Python, Playwright y Chrome instalados, ejecuta `python tests/pages.py` tras compilar para probar la versión estática en una subcarpeta con perfiles temporales. Las capturas se guardan en `.test-results/`.

## Recursos gráficos

Las portadas proceden de Steam, LaunchBox, Twitch e IGDB. El logotipo y el avatar predeterminado son SVG propios.
