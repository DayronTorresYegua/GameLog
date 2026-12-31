# Cuentas y sincronización con Supabase

[Inicio](README.md) · [Guía de uso](guide.md#cuentas-y-sincronización) · [Desarrollo](development.md)

Esta guía explica cómo mantener la conexión de GameLog con Supabase. Si solo quieres registrar una cuenta o trasladar juegos, consulta la [guía de uso](guide.md#cuentas-y-sincronización).

## Qué se guarda y dónde

| Datos | Sin iniciar sesión | Con sesión iniciada |
| --- | --- | --- |
| Juegos, estados, puntuaciones, favoritos, fechas, notas y portadas personalizadas | IndexedDB, base `gamelog` | Campo `games` y tabla privada `gamelog_images` |
| Nombre, foto, fondo y encuadres | IndexedDB, base `gamelog-profile` | Campo `profile` y tabla privada `gamelog_images` |
| Preferencia de lista o cuadrícula | `localStorage` del navegador | `localStorage` del navegador |

El [catálogo de búsqueda](development.md#catálogo) se distribuye con la aplicación. Supabase guarda por separado la colección y el perfil de cada usuario.

## Cliente web

La aplicación usa correo y contraseña. El cliente de [cloud.js](src/cloud.js) se activa cuando dispone de la URL del proyecto y la [clave publicable](https://supabase.com/docs/guides/getting-started/api-keys). [vite.config.js](vite.config.js) determina qué valores incluir en la compilación.

- **Desarrollo, vistas previas y otros repositorios.** Si omites ambas variables, GameLog funciona en modo local. Si solo defines una o usas un formato inválido, Vite detiene el arranque o la compilación.

Para conectar un proyecto de pruebas, crea `.env.local` en la raíz y sustituye los ejemplos por los valores de ese proyecto. Usa la URL HTTPS sin barra final y reinicia Vite.

```dotenv
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_TU_CLAVE_PUBLICA
```

En Vercel, configura ambas variables en **Settings → Environment Variables** para el entorno que quieras cambiar y ajusta el origen de `connect-src` de [vercel.json](vercel.json) si la URL cambia antes de volver a desplegar.

**Todo valor incluido en el cliente es visible en el navegador.** Mantén las claves secretas, `service_role` y las contraseñas fuera de las variables `VITE_` y del repositorio. La clave SMTP se introduce directamente en Supabase.

## Base de datos y permisos

La [migración inicial](supabase/migrations/202612300001_library.sql) ya está aplicada en GameLog. En un proyecto nuevo, ejecuta el archivo una sola vez en el editor SQL de Supabase antes de probar las cuentas.

La tabla `public.gamelog_libraries` admite una fila por usuario. El primer guardado crea la fila. Eliminar el usuario de Supabase elimina también su fila mediante `ON DELETE CASCADE`.

- El rol `anon` carece de acceso a la tabla.
- El rol `authenticated` tiene permisos de lectura, inserción y actualización. La política `own_library` de [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security) comprueba que `user_id` coincida con el usuario autenticado.
- Las fichas y los encuadres son JSONB. La versión 2 guarda las imágenes subidas en `public.gamelog_images` con una clave formada por el propietario y el hash del contenido. El rol autenticado solo puede insertar y leer imágenes propias. En una edición de notas se envían las fichas y sus referencias. La exportación vuelve a incluir las portadas.

### Actualizar a la versión 2

La [segunda migración](supabase/migrations/20261231151117_library_validation.sql) ya está aplicada y validada en GameLog. En un proyecto nuevo, aplícala después de la inicial y **antes de publicar el cliente nuevo**. Prueba primero en un entorno aislado con una copia protegida. Coordina el cambio de cliente con la migración porque la nueva restricción exige la versión 2 en cada escritura. Recarga las pestañas antiguas.

La migración informa del número de filas incompatibles antes de añadir la restricción `NOT VALID`. Si la tabla está vacía, la migración valida la restricción en ese momento. Las filas existentes quedan en versión 1. El cliente las valida y las convierte en el siguiente guardado explícito. Revisa también los avisos del cliente, que comprueba dimensiones, plataformas, géneros y duplicados normalizados. Conserva una copia privada antes de corregir cualquier registro. Para comprobar el estado sin exponer los datos, usa esta consulta como administrador.

```sql
select schema_version, count(*) as filas,
  count(*) filter (where not gamelog_private.valid_library(user_id, games, profile, schema_version)) as incompatibles
from public.gamelog_libraries group by schema_version;
```

Solo cuando todas las filas estén en versión 2 y sean válidas, ejecuta `alter table public.gamelog_libraries validate constraint library_v2;`. El cliente no recibe permisos de borrado. Las imágenes sustituidas o subidas antes de un conflicto pueden quedar sin referencia hasta la baja de la cuenta. Revisa su volumen antes de planificar una limpieza administrativa.

## Cómo se sincronizan los cambios

[useLibrary.js](src/useLibrary.js) carga la biblioteca al iniciar sesión y comprueba cambios al recuperar el foco y cada 30 segundos, con la pestaña visible y sin diálogos abiertos. Los datos locales permanecen separados. El botón **Copiar a mi cuenta** aparece si hay datos locales y la cuenta aún no tiene una fila guardada.

El cliente compara el identificador `revision` al actualizar la fila. Si otro dispositivo ya la modificó, el guardado se rechaza para evitar que sobrescriba la versión reciente. La revisión es común al perfil y la colección.

## Direcciones de retorno

En **Authentication → URL Configuration**, configura las [direcciones permitidas](https://supabase.com/docs/guides/auth/redirect-urls) según el entorno.

| Ajuste | Valor |
| --- | --- |
| Site URL de producción | `https://gamelog-app.vercel.app/` |
| Redirect URLs de producción | `https://gamelog-app.vercel.app/` |
| Redirect URLs para desarrollo local | `http://127.0.0.1:5173/` si se prueba el acceso en local |

[Account.jsx](src/Account.jsx) solicita que la confirmación y la recuperación vuelvan a la dirección desde la que se iniciaron. El cliente usa [PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow). Abre el enlace en el mismo navegador y dispositivo donde pediste el correo.

Si migras de dominio, añade primero la nueva dirección exacta, actualiza **Site URL** y prueba ambos tipos de enlace. Conserva el retorno anterior solo mientras siga en uso y bajo tu control. Evita comodines amplios.

## Correo

Para configurar otro entorno o cambiar de proveedor, sigue estos pasos.

1. En **Authentication → Sign In / Providers**, comprueba que están activos **Email**, **Allow new users to sign up** y **Confirm email**.
2. En **Authentication → Emails → SMTP Settings**, activa **Enable custom SMTP**. Indica una dirección verificada y el nombre del remitente. Los destinatarios podrán ver ambos.
3. Introduce el servidor, puerto, usuario y credencial del proveedor. Guarda los cambios en Supabase.
4. Prueba **Crear cuenta** desde la web pública con una dirección de prueba que controles fuera del equipo. Comprueba la recepción y abre el enlace. Cierra sesión y prueba **Olvidé mi contraseña**.

Los cambios de SMTP se aplican sin volver a desplegar la web. Las [pruebas automatizadas de cuentas](development.md#pruebas-de-cuentas) simulan los envíos.

### Problemas habituales

| Síntoma | Qué revisar |
| --- | --- |
| Falta **Iniciar sesión** en el menú | Comprueba el entorno de compilación y las dos variables del [cliente web](#cliente-web). |
| Aparece `email_address_not_authorized` | El [servicio de correo de prueba de Supabase](https://supabase.com/docs/guides/auth/auth-smtp) limita los envíos a miembros del equipo. Comprueba que SMTP personalizado siga activo. |
| No llega un mensaje | Revisa la carpeta de spam, los registros de Auth y los límites de envío. |
| El enlace abre otra dirección o falla al volver | Revisa las [direcciones de retorno](#direcciones-de-retorno) y abre el enlace más reciente en el navegador de origen. |
