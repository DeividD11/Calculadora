# Estado de integración remota con Supabase

**Fecha de verificación:** 7 de diciembre de 2026  
**Proyecto:** `Calculadora`  
**Project ref:** `pelanbadatwmwsutssjh`  
**URL:** `https://pelanbadatwmwsutssjh.supabase.co`

## Estado remoto confirmado

- Proyecto en estado `ACTIVE_HEALTHY` (PostgreSQL 17).
- Seis migraciones registradas en el historial remoto.
- Ocho tablas de la aplicación creadas y con RLS activo, incluida `email_change_tokens`.
- No hay permisos de tabla para `anon` ni `authenticated`; el acceso a datos se realiza desde Edge Functions con la clave privilegiada de servidor.
- Las funciones sensibles SQL `consume_rate_limit` y `complete_password_reset` son `SECURITY INVOKER`, no ejecutables por `anon` ni `authenticated`, y solo tienen ejecución concedida a `service_role`.
- La función de event trigger `rls_auto_enable()` conserva su trigger, pero ya no puede ejecutarse directamente por `PUBLIC`, `anon`, `authenticated` ni `service_role`.
- Nueve Edge Functions desplegadas y reportadas como `ACTIVE`: `register`, `login`, `logout`, `session`, `password-recovery`, `password-reset`, `cloud-data`, `profile` y `account-security`.
- Todas usan `verify_jwt = false` intencionadamente: la aplicación no utiliza Supabase Auth. Cada función valida manualmente la publishable key; las rutas privadas validan el token de sesión propio mediante su hash almacenado en PostgreSQL.
- CORS admite `localhost`, loopback IPv4 (`127.0.0.0/8`) y loopback IPv6 (`::1`) por HTTP en cualquier puerto, además del origen exacto de producción `https://deividd11.github.io`; otros orígenes requieren una entrada exacta en `APP_ALLOWED_ORIGINS`. No hay una aceptación comodín de `*.github.io`.
- Las siete funciones base están desplegadas en versión 4; `profile` está desplegada en versión 1 y `account-security` en versión 2. El manejador `OPTIONS` devuelve `204` sin cuerpo: el cuerpo en una respuesta `204` había provocado respuestas `500` durante los preflight.
- La función de correo usa por defecto `https://deividd11.github.io/Calculadora/` y rechaza cualquier `APP_PUBLIC_URL` que no coincida exactamente con el origen y subdirectorio aprobados.

## Historial remoto

| Versión remota | Migración |
|---|---|
| `20261206063741` | Esquema inicial |
| `20261206063743` | RLS, permisos y funciones SQL |
| `20261206063745` | Índices y restricciones |
| `20261206064147` | Restricción de ejecución del event trigger |
| `20261207055433` | Perfil de usuario y almacenamiento privado de avatares |
| `20261207064318` | Cambio verificado de correo y contraseña para autenticación propia |

Los archivos bajo `supabase/migrations/` están versionados con los mismos prefijos remotos para que las futuras migraciones locales mantengan la trazabilidad.

## Resultados de seguridad

La revisión remota no devolvió issues de severidad `warning` ni `critical`. Permanecen dos tipos de avisos informativos:

1. **RLS sin políticas:** intencional para este modelo. Como no se conceden permisos a los roles públicos ni hay políticas que abran filas, el acceso directo queda denegado. Solo el backend privilegiado accede y verifica la identidad propia.
2. **Índices sin uso:** esperable antes de que existan datos y tráfico en las tablas.

La migración del perfil añade `username` y `avatar_path` a `app_users`, con índice único para el nombre de usuario. El bucket `avatars` fue verificado como privado (`public=false`), con límite de 1,5 MB y tipos JPEG, PNG y WebP. La nueva función `profile` valida `X-Session-Token` para leer/actualizar el perfil, subir/quitar avatares y devuelve una URL firmada temporal de siete días; las imágenes no son públicas. La tabla `email_change_tokens` mantiene los hashes de tokens de cambio de correo con expiración de 30 minutos. `account-security` verifica la contraseña actual antes de cambiar correo o contraseña, utiliza Resend para confirmar la nueva dirección y revoca las sesiones según la operación. El cambio de correo exige confirmación explícita en la aplicación; un previsualizador de enlaces no consume el token. Los correos de solicitudes locales usan el mismo origen loopback y puerto variable que inició la acción; producción usa la URL exacta de GitHub Pages. El frontend valida JPEG/PNG/WebP y limita el archivo a 1,4 MB antes de enviarlo a la función, que vuelve a comprobar el tipo real mediante la firma binaria. La inspección de este cambio no modificó el contenido de las cuentas existentes.

## Configuración externa pendiente

La recuperación de contraseña y el cambio de correo no enviarán mensajes hasta configurar en **Supabase Dashboard → Edge Functions → Secrets**:

- `RESEND_API_KEY`: clave privada del proveedor Resend.
- `MAIL_FROM`: remitente en un dominio verificado por Resend.
- `APP_PUBLIC_URL`: opcional; por defecto ya se utiliza `https://deividd11.github.io/Calculadora/`. Si se configura debe coincidir exactamente.

No se inventaron ni almacenaron credenciales de correo. El endpoint mantiene una respuesta genérica para no revelar si el correo existe; si Resend no está configurado, no simula el envío y elimina el token temporal.

## Límites de la verificación

El estado `ACTIVE` confirma que las Edge Functions fueron aceptadas y desplegadas por Supabase. La presencia/validez de `RESEND_API_KEY` y `MAIL_FROM` no es visible desde las herramientas de inspección utilizadas y debe verificarse en Supabase Secrets. El entorno de trabajo no pudo resolver el dominio externo por DNS para ejecutar una invocación HTTP real desde `curl`; tampoco había Supabase CLI ni Deno local. La inspección de registros había mostrado preflight `OPTIONS` con HTTP 500, y el manejador compartido tenía una respuesta 204 con cuerpo; se corrigió y se desplegó la respuesta sin cuerpo en las siete funciones base y se reutiliza en `profile` y `account-security`. Por ello todavía no se declara una prueba HTTP end-to-end posterior al despliegue de registro/login, rotación de sesión, sincronización entre cuentas o entrega real de correo. Esas pruebas deben hacerse desde el sitio ya publicado o desde un entorno con conectividad de red a la instancia.
