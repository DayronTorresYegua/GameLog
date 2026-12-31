# Guía de GameLog

[Abrir GameLog](https://gamelog-beta-six.vercel.app/) · [Volver al inicio](README.md)

## Añadir tu primer juego

Abre **Explorar** y busca por nombre o filtra por plataforma, género y año. Pulsa **Añadir** en la portada. Si ya lo tienes, podrás editarlo desde ahí.

También puedes usar **Añadir juego** desde la cabecera. Prueba con el nombre original si la edición que buscas tiene otro título. Si falta en el catálogo, usa **Añadir manualmente**.

El catálogo proporciona título, año y género. Puedes elegir plataforma cuando hay varias disponibles. Elige un estado y, si quieres, añade una puntuación de 0 a 10, notas o fechas de inicio y fin. Puedes indicar solo una fecha.

## Organizar tu biblioteca

**Biblioteca → Todos** reúne la colección en **Mis juegos**. Cambia entre lista y cuadrícula o filtra por estado, género y plataforma. La tecla `/` lleva al buscador de la biblioteca.

- Pulsa el punto de color junto al juego para cambiar su estado.
- Abre la portada para editar la ficha.
- Pulsa el corazón para incluirlo en **Favoritos**.
- Consulta **Estadísticas** para ver cómo se distribuye tu colección.

## Personalizar el perfil

En **Editar perfil** puedes cambiar el nombre, la foto y el fondo. Arrastra cada imagen o usa las flechas del teclado para encuadrarla. Ajusta el zoom y pulsa **Guardar cambios**.

Si quitas la foto, verás la inicial de tu nombre. Si también dejas el nombre en blanco, aparecerá un mando.

## Cuentas y sincronización

1. Abre el menú del avatar y elige **Iniciar sesión**. Si es tu primera vez, pulsa **Crear cuenta**.
2. Si recibes un enlace de confirmación, ábrelo en el mismo navegador donde empezaste. Para restablecer la contraseña, usa **Olvidé mi contraseña**.
3. En una cuenta nueva, pulsa **Copiar a mi cuenta** antes de añadir juegos o editar el perfil. Revisa el correo de destino y confirma. Se copian la biblioteca local y el perfil sin borrar los originales. Si tu cuenta ya contiene datos, puedes utilizar una copia JSON para reemplazar los juegos.
4. Inicia sesión con la misma cuenta en el otro dispositivo. Se sincronizan los juegos, sus estados, fechas, notas, puntuaciones, favoritos, el nombre, las imágenes y sus encuadres.

Los cambios en la cuenta requieren conexión. GameLog consulta las novedades al volver a la pestaña y cada 30 segundos mientras esté visible y sin ningún editor abierto. Si dos dispositivos guardan a la vez, se conserva el primer cambio. Cierra la ficha, revisa la versión actual y vuelve a aplicar el tuyo.

**Cerrar sesión** vuelve a la biblioteca local de ese navegador. En un equipo compartido, recuerda que los datos guardados sin cuenta seguirán disponibles.

## Trasladar la biblioteca o hacer una copia

Si cambias de dominio, exporta la biblioteca local desde la dirección antigua antes de importarla en la nueva. Si ya guardaste tu biblioteca en la nube, inicia sesión con la misma cuenta en el nuevo dominio.

Sin cuenta, el navegador guarda los datos en IndexedDB. Cada navegador, dispositivo y origen web tiene su propio almacenamiento. Las actualizaciones de la web conservan los datos en la misma dirección. Si borras los datos del sitio, puedes perder la colección.

1. Abre el menú del avatar y pulsa **Exportar biblioteca**. Guarda el archivo JSON.
2. En el navegador de destino, abre el menú del avatar y elige **Importar copia**.
3. Comprueba el número de juegos antes de confirmar. **La importación reemplaza la colección de destino.**

La copia incluye los juegos y sus portadas personalizadas. El nombre, la foto y el fondo del perfil se guardan por separado y quedan fuera de la copia.
