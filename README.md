# GameLog

Biblioteca personal de videojuegos en español. En Windows, haz doble clic en **Abrir GameLog.cmd**. La aplicación se abre en [127.0.0.1:5173](http://127.0.0.1:5173/) y se sirve solo en el equipo local.

## Primeros pasos

- Se incluyen 24 juegos de ejemplo. Para empezar de cero, pulsa el avatar y elige **Quitar juegos de ejemplo**. Se conservan los que hayas añadido o modificado.
- Pulsa **Añadir juego** y escribe un título. La selección inicial de 95 juegos se amplía al buscar con un índice local de 145.619 títulos de LaunchBox y, desde dos caracteres, resultados de Steam. Pulsa **Ver más resultados** al final para seguir explorando. El género se obtiene automáticamente. Si no consta, los juegos manuales aparecen sin clasificar.
- En **Explorar** puedes buscar por título, plataforma, género y año y añadir o editar juegos directamente.
- En **Biblioteca → Todos**, **Mis juegos** reúne todos los estados en una lista o cuadrícula. Pulsa el punto de color junto a la portada o el estado bajo ella para cambiarlo. Abre la portada para guardar puntuación de 0 a 10, notas y favorito. La tecla `/` lleva al buscador de la biblioteca.
- Selecciona **Editar perfil** para cambiar el nombre, la foto o el fondo. Puedes acceder desde la cabecera o el menú del avatar. Los cambios se guardan en este navegador. Las copias JSON solo contienen los juegos y no sustituyen el perfil.
- Arrastra la foto o el fondo para elegir el encuadre. Cada imagen tiene su propia barra de zoom del 100 % al 400 % y un botón para restablecerla. También puedes enfocar una imagen y moverla con las flechas del teclado. Pulsa **Guardar cambios** para aplicar los ajustes sin modificar el original.
- Puedes indicar las fechas de inicio y fin, solo una o ninguna. El fin puede coincidir con el inicio. La aplicación conserva las fechas al cambiar de estado.
- Usa el menú del avatar para **Exportar biblioteca**. Puedes cargar ese archivo JSON con **Importar copia**. La importación sustituye toda la lista tras pedir confirmación.

## Datos y conexión

Los juegos se guardan en IndexedDB, dentro del perfil del navegador para la dirección indicada. Cambiar de navegador, dirección o puerto mostrará otra biblioteca. Exporta una copia antes de borrar los datos del sitio o cambiar de equipo. La aplicación no sincroniza la colección en la nube.

En la versión local, las búsquedas de **Añadir juego** y **Explorar** consultan también Steam mediante el servidor local. Las portadas de LaunchBox y Steam requieren internet. El título y el año proceden del catálogo. Solo se puede elegir plataforma si hay varias registradas. Al crear un juego manual se escribe su título una vez. Los datos desconocidos se muestran como «Sin datos». Las portadas que subas tú se guardan con la copia.

El índice se basa en los [metadatos de LaunchBox](https://gamesdb.launchbox-app.com/Metadata.zip). Agrupa nombres equivalentes, conserva alias regionales y prioriza ediciones publicadas. Puede incluir juegos de aficionados o agrupar ediciones con el mismo título. Para actualizarlo, ejecuta `python server/build_catalog.py` desde la raíz con Python 3.14 y una copia reciente de `.metadata.zip` (si falta se descarga). Vuelve a compilar y reinicia el servidor.

## Desarrollo

Se usaron Node.js 26, React y Vite. Con Node instalado, ejecuta `npm ci` si faltan las dependencias y `npm run dev` para trabajar en el proyecto. Usa `npm run build` para actualizar la versión que abre el lanzador y `npm start` para servirla. Tanto desarrollo como la versión compilada usan el puerto 5173. Cierra uno antes de iniciar el otro.

`npm test` comprueba catálogo, búsqueda, filtros, puntuaciones y copias. Con el servidor en marcha, Python con Playwright y Google Chrome, ejecuta `python tests/flows.py` para probar el uso en escritorio y móvil en perfiles temporales. Las capturas van a `.test-results`.

Si aparece «conexión rechazada», inicia **Abrir GameLog.cmd** y deja abierta su ventana. Si ya hay otro servidor usando el puerto 5173, ciérralo antes de arrancar la aplicación.

## Publicar en GitHub Pages

1. Crea un repositorio vacío en GitHub, sin README ni licencia inicial. Sustituye TU_USUARIO y TU_REPOSITORIO en los comandos siguientes y ejecútalos desde la carpeta del proyecto.

```sh
git add .
git commit -m "Primera versión de GameLog"
git remote add origin https://github.com/TU_USUARIO/TU_REPOSITORIO.git
git push -u origin main
```

2. En el repositorio, abre **Settings → Pages → Build and deployment** y selecciona **GitHub Actions** como **Source**.
3. En **Actions → Publicar GameLog en Pages**, pulsa **Run workflow** en `main` si la primera publicación no llegó a completarse. Los siguientes envíos a `main` lanzan el proceso automáticamente. El enlace publicado aparece en el despliegue.

El flujo ejecuta las pruebas y compila con `npm run build:pages`. Solo publica `dist-pages/`. Puedes verificar esa versión en una subcarpeta con `python tests/pages.py` si tienes Playwright y Chrome.

Pages sirve archivos estáticos. El navegador descarga el índice comprimido de LaunchBox (unos 6,7 MB) al consultar el catálogo y lo procesa en segundo plano. La consulta adicional a Steam requiere el servidor local y queda desactivada en Pages. El sitio publicado tiene su propia biblioteca por navegador. Usa **Exportar biblioteca** en local e **Importar copia** en Pages para trasladar los juegos. El perfil se configura por separado.

## Recursos gráficos

Las portadas proceden de Steam, LaunchBox, Twitch e IGDB. La marca y el avatar predeterminado son SVG propios. La cabecera empieza sin imagen.
