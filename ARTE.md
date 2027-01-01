# Recursos gráficos de MyGameJourney

[Inicio](README.md) · [Personalizar el perfil](guide.md#personalizar-el-perfil) · [Desarrollo](development.md)

## Identidad visual

<img src="public/mark.svg" alt="Monograma MJ de MyGameJourney" width="72" height="72">

- **Logotipo.** [mark.svg](public/mark.svg) contiene las letras MJ. La cabecera y el icono de la pestaña usan el mismo archivo.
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
