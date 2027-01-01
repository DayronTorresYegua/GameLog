# Cuentas y sincronización con Supabase

[Inicio](README.md) · [Guía de uso](guide.md#cuentas-y-sincronización) · [Desarrollo](development.md)

MyGameJourney funciona en modo local sin una cuenta. Para sincronizar juegos y perfiles entre dispositivos, conecta un proyecto de Supabase con autenticación por correo y contraseña.

## Cliente web

Para desarrollo local, crea `.env.local` en la raíz y reinicia Vite. Usa la URL HTTPS de tu proyecto sin barra final y su [clave publicable](https://supabase.com/docs/guides/getting-started/api-keys).

```dotenv
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_TU_CLAVE_PUBLICA
```

Si omites ambas variables en desarrollo, la biblioteca se guarda en el navegador. Si solo defines una o usas un formato inválido, Vite detiene el arranque.

En Vercel, configura ambas variables para el entorno correspondiente. Comprueba que `connect-src` en [vercel.json](vercel.json) permita el origen de tu proyecto y vuelve a desplegar.

Los valores de `VITE_` son visibles en el navegador. Mantén las contraseñas, las claves secretas y `service_role` fuera del cliente y del repositorio.

## Base de datos y permisos

En un proyecto nuevo, ejecuta las migraciones una sola vez y en este orden.

1. [Bibliotecas y permisos por usuario](supabase/migrations/202612300001_library.sql)
2. [Validación de datos e imágenes privadas](supabase/migrations/20261231151117_library_validation.sql)
3. [Estado Jugado](supabase/migrations/20261231174503_played_status.sql)
4. [Nombres de usuario únicos](supabase/migrations/20261231233559_unique_usernames.sql)

Coordina la cuarta migración con el despliegue del formulario. El cliente necesita la función `username_available` y la base de datos exige `username` en los metadatos de cada alta nueva. Los clientes anteriores deben recargar la página para registrarse. Las cuentas existentes pueden seguir iniciando sesión con correo y contraseña. Mantén `gamelog_accounts` fuera de los esquemas expuestos por la API.

Aplica la tercera migración antes de publicar el cliente con el estado **Jugado**. Conserva los estados de las fichas existentes.

Si actualizas una instalación existente, conserva una copia protegida y revisa las filas incompatibles antes de validar la nueva restricción. Aplica la segunda migración antes de publicar el cliente que usa la versión 2. El cliente convierte los datos compatibles al guardarlos.

Mantén activa la [seguridad por fila](https://supabase.com/docs/guides/database/postgres/row-level-security). Comprueba con dos cuentas de prueba que cada una solo pueda acceder a sus propios datos y que el acceso anónimo esté denegado.

## Cómo se sincronizan los cambios

La biblioteca local y la de la cuenta se guardan por separado. Consulta cómo [copiar tus datos locales](guide.md#copiar-los-datos-locales-a-tu-cuenta). Si otro dispositivo guarda una versión más reciente, vuelve a abrir la ficha y revisa los cambios antes de guardar.

## Direcciones de retorno

En **Authentication → URL Configuration**, configura la dirección principal de la aplicación y las [direcciones de retorno permitidas](https://supabase.com/docs/guides/auth/redirect-urls). Usa direcciones exactas y añade `http://127.0.0.1:5173/` solo si vas a probar el acceso local.

## Correo

Activa el registro y la confirmación por correo. Configura el [servicio de correo](https://supabase.com/docs/guides/auth/auth-smtp) directamente en Supabase.

Prueba **Crear cuenta** y **Olvidé mi contraseña** con una dirección que controles. Abre cada enlace en el mismo navegador y dispositivo donde lo solicitaste. Las [pruebas automatizadas](development.md#pruebas-de-cuentas) simulan los envíos.
