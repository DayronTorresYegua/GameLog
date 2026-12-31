# Recursos gráficos de GameLog

[Inicio](README.md) · [Personalizar el perfil](guide.md#personalizar-el-perfil) · [Desarrollo](development.md)

## Identidad visual

<img src="public/mark.svg" alt="Monograma GL de GameLog" width="72" height="72">

- **Logotipo.** [mark.svg](public/mark.svg) contiene las letras GL. La cabecera y el icono de la pestaña usan el mismo archivo.
- **Avatar.** El componente [Avatar](src/ProfileImage.jsx) muestra la foto elegida, la inicial del nombre o un mando de [Lucide](https://lucide.dev/icons/gamepad-2) si faltan ambos.
- **Cabecera.** El perfil sin personalizar usa un degradado azul definido en [responsive.css](src/responsive.css). La paleta general está en [styles.css](src/styles.css). Las fotos y los fondos que el usuario elige se guardan en su perfil.

## Portadas

| Procedencia | Cómo las usa la aplicación |
| --- | --- |
| [Selección integrada](src/catalog.js) | Los archivos de [public/covers](public/covers) proceden de Steam, Twitch e IGDB. El nombre de cada JPG coincide con el identificador de su ficha. |
| [Índice de LaunchBox](src/catalogIndex.js) | La aplicación obtiene las imágenes externas a partir de las referencias del catálogo. |
| [Búsqueda en Steam](server/search.js) | El servidor local consulta las portadas que ofrece Steam para cada resultado. |
| Portadas personalizadas | Se guardan con la ficha y se incluyen en la [copia JSON](guide.md#exportar-e-importar-una-copia). |

Si falta una portada o falla la descarga, [Cover](src/ui.jsx) muestra un mando y el título del juego.

## Fondo de una versión anterior

[La ilustración del valle](public/valley.png) se conserva como recurso histórico. La aplicación ya no la carga por defecto. Se generó con la herramienta integrada `image_gen`.

<details>
<summary>Ver el texto original de generación</summary>

> Use case: stylized-concept. Original panoramic 16-bit pixel art landscape for an adventure game website. Ultra-wide edge-to-edge 3072×1024, 3:1 aspect ratio. A cinematic, Japanese pixel art sunset, epic but peaceful and wistful. Chunky, sharply defined individual pixels like a masterfully hand-drawn game background upscaled by nearest neighbor, crisp stepped contours, flat limited palette, atmospheric depth, no antialiasing. Deep charcoal and dark plum foreground, layered vermilion and red-coral mountain ridgelines receding toward blazing tangerine and apricot skies, pale creamy yellow disk of the sun. Asymmetrical composition. At x=80%, a single tiny original adventurer seen from behind in silhouette, windswept red scarf flying to the right, stands atop the tip of a rugged rocky cliff gazing out at the sunset. Place the adventurer's head at y=40% and feet at y=61% of the image height. At x=62%, a big round setting sun centered at y=47% with diameter 26% of canvas height over a distant horizon at y=55%. A glittering winding river reflecting the golden sunlight snakes through the valley below. Sparse horizontal pixel clouds, tiny flying birds. Deep black pine tree silhouettes framing the right and left edges. The entire left 35% should be extremely dark, an expanse of shadowed pines and mountain silhouettes, quiet negative space. IMPORTANT: All key subjects, especially the whole traveler and the whole sun, must fit in the narrow central horizontal band from 31% to 69% of image height, because this will ultimately crop to a 6:1 banner. Extend the tall sky above and deep shadowed valley below this strip, fully painted, no borders. No lettering, no typography, no text, no interface, no logos, no watermark.

</details>
