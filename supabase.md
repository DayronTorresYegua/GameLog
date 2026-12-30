# Cuentas de GameLog

[Inicio](README.md) · [Guía de uso](guide.md) · [Desarrollo](development.md)

## Base de datos

El proyecto GameLog ya tiene aplicada la [migración inicial](supabase/migrations/202612300001_library.sql). Si creas otro proyecto, ejecútala una vez desde el editor SQL de Supabase.

La tabla `gamelog_libraries` guarda una fila por usuario. El rol anónimo carece de acceso. Las políticas de Row Level Security limitan lectura, inserción y actualización al identificador de la sesión. Al borrar una cuenta se elimina su fila. Cada escritura comprueba la revisión anterior para evitar que un dispositivo sobrescriba cambios de otro.

El perfil, incluidas las imágenes y sus encuadres, se guarda en JSON. Las portadas personalizadas viajan con la colección. La aplicación escribe la colección completa al editar juegos y solo el perfil al editarlo. Las imágenes grandes aumentan el consumo de almacenamiento y transferencia.

## Cliente web

Usa la URL HTTPS del proyecto sin barra final y la [clave publicable](https://supabase.com/docs/guides/api/api-keys) que empieza por `sb_publishable_`. Ambos valores son visibles en el navegador. La protección de la biblioteca depende de las políticas de la base de datos.

En local, define estos valores en `.env.local` y reinicia Vite. El archivo queda fuera de Git.

```dotenv
VITE_SUPABASE_URL=https://TU_PROYECTO.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_TU_CLAVE_PUBLICA
```

Para conectar otro proyecto, define ambas variables en **Settings → Environment Variables** y vuelve a desplegar.

Nunca pongas una clave secreta, `service_role`, contraseña o credencial privada en una variable `VITE_`.

## Direcciones de retorno

En **Authentication → URL Configuration** guarda la URL HTTPS de producción asignada por Vercel con barra final como **Site URL**. En **Redirect URLs** permite esa misma dirección y, para pruebas locales, `http://127.0.0.1:5173/`. Respeta las mayúsculas y la barra final. Retira la dirección de GitHub Pages cuando termine la migración. Evita comodines que autoricen otros sitios.

## Correo

Comprueba en **Authentication → Providers** que Email y la confirmación de direcciones estén activos. Para enviar confirmaciones y recuperación de contraseña a personas ajenas al equipo, configura [SMTP propio](https://supabase.com/docs/guides/auth/auth-smtp) en Supabase. El servicio de prueba limita destinatarios y frecuencia.
