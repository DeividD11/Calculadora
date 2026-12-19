# Estado de integración remota con Supabase

**Fecha de verificación:** 19 de diciembre de 2026 (America/Bogota)  
**Proyecto:** `Calculadora`  
**Project ref:** `pelanbadatwmwsutssjh`  
**URL:** `https://pelanbadatwmwsutssjh.supabase.co`

## Estado remoto confirmado

- Proyecto en estado `ACTIVE_HEALTHY`, PostgreSQL 17.
- Veinticuatro entradas de migración registradas. Incluyen el esquema original, seguridad, perfil, historial de conversiones, dos aplicaciones idénticas e idempotentes de `finance_history_metadata` (`20261214012109` y `20261214012151`), la migración de plantillas (`20261214013439`), el modo angular de plantillas (`20261214013755`), el tipo de historial de procedimientos (`20261214015158`), el modo gráfico y la colección privada de gráficas (`20261214021139`), la unidad angular de cada gráfica (`20261214022021`), la colección privada de análisis estadísticos (`20261214030340`), la colección privada de proyectos/cuadernos (`20261214033129`), las etiquetas/colecciones de favoritos (`20261214034407`) y la sincronización offline con historial de eventos (`20261214042242`) y el registro de consentimientos legales (`20261214054500`, `20261214054508`).
- Veintiuna tablas de la aplicación con RLS activo, incluidas las nuevas tablas de perfil, preferencias de notificación, factores TOTP, códigos de respaldo y desafíos de inicio de sesión.
- `calculation_history.record_type` permite `calculation`, `conversion`, `finance`, `template`, `solution` y `graph`; `metadata` es `jsonb NOT NULL` con valor predeterminado `{}`. La tabla `public.math_templates` almacena las definiciones con `client_id` por cuenta, JSON de variables, favoritos propios y marcas de tiempo. La tabla `public.saved_graphs` conserva funciones, viewport y modo angular de cada gráfica guardada; `public.saved_analyses` conserva nombre, tipo, conjuntos numéricos, opciones y fechas de los análisis reutilizables; `public.saved_projects` conserva proyectos y plantillas, secciones, notas, escenarios e instantáneas independientes de operaciones; las colecciones utilizan `client_id` por cuenta.
- No hay permisos directos de tabla para `anon` ni `authenticated`. `service_role` conserva los permisos utilizados por las Edge Functions.
- Las funciones sensibles SQL `consume_rate_limit` y `complete_password_reset` son `SECURITY INVOKER`, no ejecutables por `anon` ni `authenticated`, y solo tienen ejecución concedida a `service_role`.
- La función de event trigger `rls_auto_enable()` conserva su trigger, pero no puede ejecutarse directamente por `PUBLIC`, `anon`, `authenticated` ni `service_role`.
- Nueve Edge Functions están `ACTIVE`: `register` v9, `login` v7, `logout`, `session` v5, `password-recovery`, `password-reset`, `cloud-data` v21, `profile` v2 y `account-security` v9.
- `cloud-data` está desplegada en **versión 21**, con validación y sincronización de hasta 200 plantillas matemáticas, 100 gráficas, 100 análisis estadísticos, 100 proyectos/cuadernos y 100 colecciones de favoritos por cuenta; admite hasta 20 secciones, 100 elementos y 20 escenarios por proyecto, con instantáneas de cálculos autónomas del historial. Valida hasta 12 etiquetas únicas por registro, contadores de uso y colecciones con hasta 500 IDs de favoritos.
- Todas las funciones mantienen `verify_jwt = false` intencionadamente porque la aplicación utiliza autenticación personalizada, no Supabase Auth. Las funciones validan la publishable key; las rutas privadas verifican el token de sesión propio mediante su hash almacenado en PostgreSQL.
- CORS admite `localhost`, loopback IPv4 (`127.0.0.0/8`) y loopback IPv6 (`::1`) por HTTP en cualquier puerto, además del origen exacto de producción `https://deividd11.github.io`. No se acepta comodín `*.github.io`.
- El frontend conserva la URL y la publishable key que corresponden al proyecto remoto. No se expone ninguna clave privilegiada en el frontend ni en este ZIP.

## Historial remoto

| Versión remota | Nombre | Estado |
|---|---|---|
| `20261206063741` | Esquema inicial | Aplicada |
| `20261206063743` | Seguridad y funciones SQL | Aplicada |
| `20261206063745` | Índices y restricciones | Aplicada |
| `20261206064147` | Restricción del event trigger | Aplicada |
| `20261207055433` | Perfil y avatares privados | Aplicada |
| `20261207064318` | Cambio de correo y contraseña | Aplicada |
| `20261213181125` | Metadatos de conversiones | Aplicada |
| `20261214012109` | Metadatos de finanzas | Aplicada |
| `20261214012151` | Repetición idempotente de metadatos de finanzas | Aplicada |
| `20261214013439` | Plantillas matemáticas e historial de ejecuciones | Aplicada |
| `20261214013755` | Unidad angular DEG/RAD por plantilla | Aplicada |
| `20261214015158` | Nuevo tipo de historial `solution` | Aplicada |
| `20261214021139` | Colección privada `saved_graphs` y tipo de historial `graph` | Aplicada |
| `20261214022021` | Unidad angular `DEG`/`RAD` por gráfica guardada | Aplicada |
| `20261214030340` | Colección privada `saved_analyses` | Aplicada |
| `20261214033129` | Colección privada `saved_projects` y cuadernos de cálculo | Aplicada |
| `20261214034407` | Etiquetas y uso del historial/favoritos; colección privada `saved_favorite_collections` | Aplicada |
| `20261214042242` | Sincronización offline, conflictos e historial de sincronización | Aplicada |
| `20261214054500` | Registro de consentimientos legales | Aplicada |
| `20261214054508` | RPC y estructura de consentimientos de registro | Aplicada |
| `20261214054805` | Restricción de permisos de RPC de registro | Aplicada |
| `20261214055607` | Sesiones recordadas y códigos de acceso passwordless | Aplicada |
| `20261214060810` | Perfil integral, notificaciones, metadatos de sesión y TOTP | Aplicada |
| `20261219061306` | Índice para la clave foránea `app_login_challenges.user_id` | Aplicada |

Las entradas `20261214012109` y `20261214012151` contienen el mismo SQL idempotente. Ambas se conservan en `supabase/migrations/` para reflejar el historial remoto. La entrada `20261214013439` añade las plantillas; `20261214013755` almacena la unidad angular por plantilla; `20261214015158` admite los procedimientos del solucionador como registros `solution`.

## Sincronización de historial

`cloud-data` v19 valida `record_type = 'template'`, `record_type = 'solution'` y `record_type = 'graph'`, metadatos gráficos, colecciones de hasta 100 gráficas, 100 análisis estadísticos y 100 proyectos/plantillas de proyecto y 100 colecciones de favoritos; admite hasta 12 etiquetas por registro y hasta 500 favoritos por colección, con un máximo de 30.000 valores numéricos para análisis y hasta 10.000 elementos de proyecto agregados por solicitud. Para análisis valida conjuntos entre 1 y 5.000 valores, límites finitos ±10¹², pares X/Y equilibrados, tipos de análisis y opciones de varianza/intervalos. Mantiene las definiciones de plantilla versionadas (`schemaVersion: 1`), hasta 20 variables por plantilla y hasta 200 plantillas por cuenta. Conserva compatibilidad con operaciones, conversiones, finanzas y procedimientos.

Las tablas permanecen inaccesibles directamente para `anon` y `authenticated`. El acceso se hace desde la función con la credencial de servidor, después de comprobar el token de sesión personalizado, derivar el `userId` de la sesión y filtrar por ese propietario. La migración de plantillas no crea usuarios, no reemplaza cuentas ni elimina registros existentes.

## Cuadernos de cálculo y proyectos (v1.8.0)

- `20261214033129_calculation_projects_and_workbooks.sql` crea `public.saved_projects` con `user_id`, `client_id`, nombre, descripción, tipo `project`/`template`, secciones JSONB, escenarios JSONB, referencia de plantilla de origen y marcas de tiempo.
- RLS queda habilitado; se revocan permisos a `PUBLIC`, `anon` y `authenticated` y se concede acceso únicamente a `service_role`. El índice compuesto por `user_id` y `updated_at` facilita la recuperación ordenada por cuenta.
- `cloud-data` v17 valida hasta 100 proyectos/plantillas por cuenta, hasta 20 secciones, 100 elementos totales y 20 escenarios por proyecto, así como IDs únicos, fechas, importes finitos, notas y instantáneas de operaciones. El máximo agregado es 10.000 elementos por solicitud y el payload de proyectos no supera 1,2 MB.
- Cada elemento de cálculo contiene una instantánea validada de la operación original; no depende de que la entrada correspondiente continúe en `calculation_history`. Las operaciones de lectura, upsert y borrado limitan `user_id` a la identidad recuperada desde `X-Session-Token`, nunca a un propietario indicado por el cliente.
- Se soporta exportación JSON y CSV en el frontend; el CSV protege contra fórmulas de hoja de cálculo. La importación de CSV no está incluida.
- La migración, tabla, RLS/grants y despliegue están verificados. No se ha ejecutado una sincronización HTTP autenticada desde un navegador con sesión real.

## Organización avanzada del historial y favoritos (v1.9.0)

- Migración `20261214034407_history_tags_and_favorite_collections.sql`: amplía `calculation_history` y `favorite_calculations` con `tags`, `usage_count` y `last_used_at`; los favoritos conservan además `record_type`, `metadata` e `is_approximate` para recuperar operaciones tipadas.
- Tabla `public.saved_favorite_collections`: guarda nombre, descripción, color y referencias `favorite_ids` con límite de 500. Incluye unicidad por usuario/cliente e índice por propietario y `updated_at`.
- RLS está habilitado; se revocaron permisos de tabla a `PUBLIC`, `anon` y `authenticated`, y se concedieron a `service_role`. La tabla no se consulta directamente desde el navegador.
- `cloud-data` v20 valida hasta 12 etiquetas únicas de 32 caracteres, contadores de uso de 0 a 100.000, hasta 100 colecciones por cuenta y 500 IDs por colección. Las lecturas, upserts y eliminaciones de colecciones filtran por el `user_id` obtenido de `X-Session-Token`.
- Historial y favoritos comparten etiquetas y filtros de fecha, modo, exactitud y nombre/frecuencia; las colecciones agrupan favoritos sin duplicar los registros. La selección múltiple puede asignar etiquetas, exportar CSV, eliminar, marcar favoritos o añadir copias independientes a un proyecto.
- Se verificaron migración, columnas, RLS, grants, índices y despliegue remoto `cloud-data` v18. No se ejecutó una sincronización HTTP autenticada de extremo a extremo desde un navegador con sesión real.

## Exportación, importación y compartición (v1.10.0)

- No se aplicó migración ni se desplegó una función adicional para esta versión. El módulo trabaja en el navegador y reutiliza los modelos, el repositorio local y el contrato `cloud-data` v18 existentes.
- Los respaldos JSON pueden contener historial, favoritos, colecciones, plantillas, proyectos, gráficas y análisis. No incluyen contraseñas, tokens de acceso/renovación, sesiones, claves del proyecto ni el ajuste `syncEnabled`.
- CSV, PDF y texto se generan como archivos en el dispositivo. El CSV protege contra inyección de fórmulas y solo se importa como operaciones simples con columnas de expresión/resultado; los datos tipados se restauran mediante JSON.
- Los enlaces de expresión almacenan una carga mínima codificada en el fragmento de URL (`#share=`). Los fragmentos no forman parte de la petición HTTP al servidor y no se almacenan en Supabase. No obstante, el enlace no está cifrado: cualquier persona que lo reciba puede leer la expresión y los campos opcionales seleccionados. Al abrirlo, el cliente valida la estructura y recalcula la expresión con el motor local seguro.
- La importación se previsualiza y valida antes de confirmar, tiene un límite de 8 MB y no sobrescribe registros que ya existen con el mismo ID. Las preferencias importadas se limitan a opciones visuales y de cálculo; no pueden modificar sincronización o credenciales.
- No hay cambios remotos pendientes para v1.10.0. El proyecto permanece `ACTIVE_HEALTHY`; `cloud-data` v18 sigue `ACTIVE`. No se realizó una sincronización HTTP de extremo a extremo desde una sesión real del navegador ni se publicó la compilación en GitHub Pages.

## Resultados de seguridad

La consulta de issues de Supabase no devolvió advertencias ni problemas críticos después de aplicar `saved_favorite_collections`. Los Advisors conservan avisos informativos:

1. **RLS habilitado sin políticas:** deliberado en este modelo. Sin grants para roles de aplicación, no hay acceso directo; la autorización ocurre en la Edge Function.
2. **Índices sin uso:** esperable con poco tráfico o tablas vacías; no se eliminan automáticamente porque pueden ser útiles cuando aumente el uso.

Las tablas `math_templates`, `saved_graphs`, `saved_analyses`, `saved_projects` y `saved_favorite_collections` conservan RLS activo y solo conceden permisos de tabla al rol de servidor `service_role` (además de `postgres`); no se concedieron permisos a `anon` ni `authenticated`. La tabla `email_change_tokens` conserva hashes de tokens de confirmación de un solo uso. El bucket `avatars` es privado y las funciones existentes siguen vigentes. La migración de plantillas no modificó el sistema de autenticación.

## Configuración externa pendiente de verificación

La presencia y validez de `RESEND_API_KEY` y `MAIL_FROM` no es visible con las herramientas de inspección utilizadas. La recuperación de contraseña y el cambio de correo requieren esos secretos en **Supabase Dashboard → Edge Functions → Secrets**. `APP_PUBLIC_URL` es opcional y, si se configura, debe coincidir exactamente con `https://deividd11.github.io/Calculadora/`.

No se inventaron ni añadieron secretos. Si Resend no está configurado, la aplicación no simula el envío de correo.

## Límites de la verificación

- Las migraciones `20261214013439`, `20261214013755`, `20261214015158`, `20261214021139`, `20261214022021`, `20261214030340`, `20261214033129` y `20261214034407` y `20261214042242` están registradas; se consultaron las estructuras de `math_templates`, `saved_graphs`, `saved_analyses`, `saved_projects`, `saved_favorite_collections`, `user_profiles`, `user_notification_preferences`, `app_user_totp_factors`, `app_user_totp_backup_codes` y `app_login_challenges`, la habilitación RLS, los grants, los índices, las restricciones y los despliegues `cloud-data` v21, `profile` v2, `login` v7, `account-security` v9 y `register` v9 (`ACTIVE`).
- Se verificó con SQL que `anon` y `authenticated` no tienen permisos sobre `calculation_history`, `math_templates`, `saved_graphs` ni `saved_analyses`, mientras que `service_role` conserva los permisos usados por las Edge Functions.
- No se ejecutó una invocación HTTP autenticada de extremo a extremo con una sesión real de usuario en esta tarea. Por tanto, el esquema y el despliegue están verificados directamente en Supabase, pero no se afirma que se haya completado una sincronización real desde el navegador.
- La publicación del frontend en GitHub Pages no se realizó durante esta tarea. El sitio publicado recibirá las nuevas plantillas cuando se publique el ZIP/compilación de esta versión.


## Plantillas matemáticas (v1.4.0)

- Migración: `20261214013439_math_templates_and_template_history.sql` (versión remota `20261214013439`).
- Tabla privada: `public.math_templates` (RLS habilitado; sin políticas para roles públicos; acceso de servidor con `service_role`).
- Historial: nuevo `record_type = 'template'`; los valores, la definición de variables y el resultado quedan en `metadata`.
- Edge Function: `cloud-data` v14 valida hasta 200 plantillas y 20 variables por plantilla, conserva `templateRun` con instantánea de fórmula y variables, valida procedimientos con hasta 64 pasos y permite sincronizar/borrar por `client_id`.
- Autenticación: se conserva el contrato de sesión personalizada mediante `X-Session-Token`; `verify_jwt` de la función permanece desactivado porque la autenticación propia se ejecuta en el handler.


## Solucionador y sincronización de procedimientos (v1.5.0)

- Migración `20261214015158_solution_history_metadata.sql`: `calculation_history.record_type` admite `solution` sin alterar las filas históricas existentes.
- `cloud-data` v14 valida el tipo de solucionador (`arithmetic`, `linear`, `quadratic`, `linear-system`), hasta 64 pasos y hasta dos soluciones; `input` admite 512 caracteres y la unidad angular se valida para procedimientos científicos.
- Los registros de procedimiento utilizan la misma tabla `calculation_history`, bajo el propietario derivado de `X-Session-Token`; no se concedió acceso de tabla a `anon` o `authenticated`.
- El contrato de plantillas se conserva y se amplía para permitir nombres de 80 caracteres, categorías de 60 y descripciones de 500, coherentes con la interfaz. El servicio cliente adapta el modelo MVC local al contrato cloud y viceversa.
- Verificación del esquema, migraciones y despliegue realizada directamente en Supabase. No se hizo una invocación HTTP autenticada de extremo a extremo con una sesión real; esa comprobación debe realizarse desde una cuenta conectada. La publicación del frontend en GitHub Pages no se realizó.


## Modo gráfico y colección guardada (v1.6.0)

- `20261214021139_graph_mode_saved_graphs.sql` crea `public.saved_graphs`, habilita RLS, revoca permisos de `PUBLIC`, `anon` y `authenticated` y concede permisos al rol de servidor; además, amplía el discriminador del historial con `graph`.
- `20261214022021_saved_graph_angle_mode.sql` añade el modo angular `DEG`/`RAD` por gráfica guardada.
- `cloud-data` v14 valida tres ranuras de función (`f`, `g`, `h`), expresiones de hasta 256 caracteres, límites de viewport finitos, unidad angular y fechas; sincroniza y elimina por `client_id` hasta 100 gráficas por cuenta.
- Los registros de historial `graph` conservan la configuración de las funciones, el intervalo y la unidad angular. La recuperación vuelve a calcular las muestras en el cliente; no se sincronizan puntos derivados del Canvas.
- Se verificó que `saved_graphs` existe con RLS activo y que los únicos permisos de aplicación corresponden a `service_role`; no se concedieron permisos a `anon` ni a `authenticated`.
- No se hizo una invocación HTTP autenticada de extremo a extremo con una sesión real. La migración y el despliegue se verificaron directamente en Supabase.


## Estadística y análisis de datos (v1.7.0)

- Migración `20261214030340_statistics_analysis_module.sql`: crea `public.saved_analyses` con conjuntos numéricos y configuración JSONB, propietario `user_id`, `client_id` idempotente, índice por cuenta/fecha, RLS activo y grants solo para `service_role`.
- `cloud-data` v17 valida hasta 100 análisis guardados y 30.000 observaciones agregadas por solicitud. Cada conjunto individual admite 1–5.000 valores finitos dentro de ±10¹². Los análisis disponibles son `descriptive`, `frequency`, `regression` y `comparison`; la regresión exige pares X/Y con la misma longitud y al menos dos observaciones.
- Las lecturas, inserciones, actualizaciones y eliminaciones siempre filtran por el usuario derivado de `X-Session-Token`, nunca por un identificador enviado como propietario desde el navegador. `verify_jwt=false` se conserva porque el handler valida la autenticación propia.
- Se verificó directamente que `saved_analyses` existe, RLS está activo, el índice existe, los grants están concedidos a `service_role` y no hay grants a `anon` o `authenticated`; `cloud-data` v17 aparece `ACTIVE`.
- No se ejecutó una invocación HTTP autenticada de extremo a extremo desde una sesión real del navegador. La publicación en GitHub Pages tampoco se realizó.


## Experiencia sin conexión y sincronización multidispositivo (v1.11.0)

- Se aplicó la migración remota `20261214042242_offline_sync_conflicts_and_sync_history`. Añade `calculation_history.updated_at` y `public.app_sync_events` (id de evento por cliente, id de dispositivo, estado, módulos, resumen y fechas).
- `app_sync_events` tiene RLS habilitado, permisos revocados a `PUBLIC`, `anon` y `authenticated`, y permisos de servidor a `service_role`. Se añadieron los índices `app_sync_events_user_finished_idx` y `calculation_history_user_updated_idx`.
- `cloud-data` está activa en **versión 19**, `verify_jwt=false` porque esta función valida el token de sesión de la aplicación mediante `authenticate(req)` y `X-Session-Token`; no se usa Supabase Auth.
- `cloud-data` valida la selección de módulos (`history`, `favorites`, `projects`, `tools`, `preferences`), omite las escrituras y eliminaciones de módulos deseleccionados, registra hasta 50 eventos recientes y limita consultas/actualizaciones/eliminaciones mediante el `user_id` derivado de la sesión validada.
- Se verificaron `calculation_history.updated_at`, la tabla `app_sync_events`, RLS, permisos por rol, índices, la migración y las funciones remotas. Los chequeos Supabase no devuelven problemas con severidad warning o crítica.
- Las resoluciones de conflictos se mantienen en el cliente: local, remota o ambas como copia independiente. La copia conserva el registro remoto original y genera nuevos identificadores para la versión local duplicada. Los errores offline quedan en el almacenamiento local; los eventos completados se comparten entre dispositivos.
- No se realizó una invocación HTTP autenticada de extremo a extremo desde un navegador con cuenta real, ni se publicó la compilación en GitHub Pages.


## Centro de datos y privacidad personal (v1.13.0)

- Se aplicaron las migraciones idempotentes `20261214054500_registration_legal_consents` y `20261214054508_registration_consent`. El historial remoto quedó en **21 entradas** al cerrar esta versión. El proyecto se verificó `ACTIVE_HEALTHY` sobre PostgreSQL 17.12.
- `register` estaba activa en **versión 7** y `account-security` en **versión 6** al cerrar esta versión. El registro valida nombre, correo, política de contraseña, honeypot y consentimiento explícito. La creación de la cuenta y la evidencia de consentimiento se realiza en una transacción SQL.
- `account-security` mantiene las rutas autenticadas para resumen de datos, lista de favoritos, exportación completa, borrado de historial, borrado selectivo de favoritos y eliminación de cuenta. Ahora incluye los consentimientos en el inventario y en la exportación. Las rutas privadas derivan la identidad de `X-Session-Token`, aplican límites de frecuencia y filtran por el propietario de la sesión.
- La copia de cuenta incluye los registros de `calculation_history`, `favorite_calculations`, `saved_favorite_collections`, `saved_projects`, `math_templates`, `saved_graphs`, `saved_analyses`, `user_preferences`, `app_sync_events`, los metadatos del perfil y los archivos de avatar recuperados del bucket privado `avatars`. Excluye hashes de contraseña, sesiones, tokens de recuperación/cambio de correo y secretos del servidor.
- El borrado selectivo de favoritos retira primero sus referencias de las colecciones del usuario y, solo después, elimina los favoritos. El borrado del historial no toca favoritos ni proyectos.
- La eliminación de cuenta exige contraseña actual, aplica rate limit y elimina los objetos privados del usuario antes de revocar todas sus sesiones y borrar `app_users`. Se confirmó que las **12 claves foráneas** de tablas de datos hacia `app_users` están definidas con `ON DELETE CASCADE`. No se ejecutó el borrado real de una cuenta de usuario durante la verificación.
- El bucket `avatars` es privado. La función lista únicamente el prefijo derivado del usuario autenticado y elimina los archivos de ese prefijo; no se acepta una ruta de Storage suministrada por el cliente.
- `cloud-data` está activa en **versión 21**. Antes de sincronizar, vuelve a consultar `user_preferences.sync_enabled`; si la sincronización está desactivada, responde `423 SYNC_DISABLED`, incluso durante un bootstrap. Así, ningún dispositivo con un estado local antiguo puede continuar enviando cambios después de la desactivación. La acción de actualizar preferencias sigue permitiendo reactivarla.
- Ambas funciones conservan `verify_jwt=false` porque la aplicación utiliza autenticación propia: la clave pública, el origen permitido y la sesión opaca de `X-Session-Token` se validan en el handler. No se habilitó ni utilizó Supabase Auth.
- La consulta remota de issues no devolvió advertencias ni problemas críticos; los controles de seguridad, rendimiento y salud aparecen completos.
- No se ejecutó una exportación autenticada con los datos privados de una cuenta real ni un borrado de cuenta real. Se verificó la presencia del código desplegado, el estado `ACTIVE`, la versión y el contrato de cada endpoint. El frontend no se publicó en GitHub Pages.


## Registro y consentimiento (2026-12-14)

- Migración `20261214054500_registration_legal_consents.sql y 20261214054508_registration_consent.sql`: crea `app_user_consents`, habilita RLS, niega acceso público y define `register_app_user_with_consent` con permisos de ejecución exclusivos para `service_role`.
- La Edge Function `register` valida honeypot, formato, política de contraseña y aceptación/versiones vigentes antes de crear la cuenta. La cuenta y el registro de consentimiento se crean atómicamente.
- `account-security` incorpora los consentimientos al inventario y a la exportación de datos.
- `Mis datos` se actualiza automáticamente tras login/logout cuando esa vista ya está abierta.
- `app_user_consents` tiene RLS activo, sin privilegios para `anon` ni `authenticated`; la función SQL solo permite ejecución desde `service_role`. La verificación de privilegios devolvió `anon/authenticated EXECUTE = false` y `service_role EXECUTE = true`.
- No se creó ninguna cuenta de prueba ni se insertaron consentimientos de prueba en los datos reales.


## Perfil integral, TOTP y sesiones (v1.16.0)

La migración `20261214060810_profile_personal_data_notifications_sessions_totp` añade `user_profiles`, `user_notification_preferences`, `app_user_totp_factors`, `app_user_totp_backup_codes` y `app_login_challenges`; agrega `user_agent` e `ip_country` a `user_sessions`. Las cinco tablas nuevas tienen RLS activo, se revocó acceso a `PUBLIC`, `anon` y `authenticated`, y se concede acceso de servicio a las Edge Functions. Una consulta posterior a la migración confirmó que `anon` y `authenticated` no pueden seleccionar esas tablas y que `service_role` conserva el permiso necesario.

Funciones activas verificadas tras desplegar: `profile` v2, `login` v7 y `account-security` v9; se mantienen `session` v5, `register` v9 y `cloud-data` v21. Todas usan `verify_jwt=false` por la autenticación personalizada y la identidad de cada usuario procede del hash de su token de sesión verificado por la función.

`profile` lee y actualiza los campos de perfil, evita mantener la marca de teléfono verificado al cambiar el número, guarda preferencias por canal y gestiona avatar privado con URL firmada. `account-security` implementa enrolamiento TOTP con clave cifrada AES-GCM, verificación previa a activación y diez códigos de respaldo de un solo uso; la autenticación de acceso no crea la sesión hasta comprobar TOTP. La exportación incluye los campos personales y preferencias de notificación, sin incluir secretos, hashes de contraseña ni sesiones. La lista de sesiones clasifica navegador/SO usando User-Agent almacenado y muestra el código de país del proxy solo como localización aproximada.

El servicio de notificaciones SMS/push no está configurado y el endpoint de verificación telefónica responde como no disponible; estos canales quedan guardados como preferencias y no simulan una entrega. Passkeys tampoco está habilitado. La clave `APP_TOTP_ENCRYPTION_KEY`, cuando se configure, debe permanecer estable para poder descifrar los secretos TOTP ya guardados; en su ausencia se utiliza la clave privada estable que proporciona el entorno del proyecto. Los secretos del servidor no se incluyen en el ZIP. No se ha ejecutado un flujo E2E de TOTP con una cuenta real.


## Revocación segura de sesiones (v1.16.0)

`account-security` v9 valida la sesión actual antes del cierre masivo, actualiza solamente las demás sesiones del mismo usuario, verifica que la sesión actual permanezca activa y consulta que ya no existan otras sesiones no revocadas. La respuesta incluye `currentSessionPreserved: true` y `otherSessionsRemaining: 0`; el frontend no notifica éxito si falta cualquiera de esas condiciones. Se mantiene la autenticación propia basada en `X-Session-Token`, sin Supabase Auth.


## Interfaz de navegación (v1.17.0)

Los cambios de esta versión son de interfaz/experiencia y no introducen migraciones ni cambios en las Edge Functions. Se mantiene el backend de la versión anterior.


## Footer y estabilidad del desplazamiento (v1.18.0)

Esta versión solo modifica la interfaz estática. No requiere migraciones ni despliegues de Edge Functions en Supabase. El footer de la aplicación privada enlaza ayuda, Términos, Privacidad y Mis datos. Los documentos legales mantienen la navegación en la misma pestaña y restauran la vista/modal previo según el contexto real. El header móvil permanece sticky sin animación de ocultamiento para evitar saltos de scroll.


## Revisión de estabilidad y permisos (2026-12-19)

- Proyecto `ACTIVE_HEALTHY`, PostgreSQL 17.12 y nueve Edge Functions `ACTIVE`; no se redeplegaron funciones porque sus contratos y versiones activas coinciden con la arquitectura de autenticación personalizada.
- Las tablas de `public` tienen RLS habilitado. `anon` y `authenticated` no tienen privilegios directos de tabla; los permisos de datos se limitan a `service_role` y las Edge Functions autentican cada sesión y aplican el filtro por `user_id`. Los avisos `rls_enabled_no_policy` son informativos y deliberados para este modelo de acceso cerrado.
- Las funciones RPC de negocio son `SECURITY INVOKER` y solo ejecutables por `service_role`. `rls_auto_enable()` es una función de trigger `SECURITY DEFINER`, sin permiso de ejecución directa para roles de aplicación.
- El bucket `avatars` es privado. Las operaciones se realizan desde `profile` / `account-security` y las URLs se generan con `storage.createSignedUrl`, por lo que el vencimiento se gestiona con el SDK de Storage. No se fabrican tokens firmados manualmente.
- Se verificó que la publishable key activa coincide con las solicitudes recientes registradas; el navegador no usa una clave `sb_secret`.
- La revisión de las últimas 24 horas no encontró errores `ERROR`, `FATAL` o `PANIC` en PostgreSQL ni respuestas no exitosas en la API REST.
- Se observaron dos respuestas `401` en `POST /functions/v1/session`, ambas con cuerpo de solicitud de 21 bytes, correspondiente a `{"action":"validate"}`. Es la rama que valida el access token opaco existente y responde `401` cuando ha caducado o fue revocado. Los registros incluyen renovaciones de sesión exitosas; no es un rechazo de la publishable key ni una caída de la base de datos. La versión de frontend `v1.24.2` conserva la corrección cliente que restaura/renueva la sesión antes de consultar recursos privados. Un `401` debe seguir siendo válido cuando la sesión está realmente revocada o caducada.
- El índice `app_login_challenges_user_id_idx` quedó aplicado y verificado. El aviso de índice sin uso puede permanecer informativo hasta que la tabla acumule actividad; no se deben borrar índices solo por ese aviso.
- `RESEND_API_KEY` y `MAIL_FROM` son secretos no legibles mediante esta auditoría; su presencia y entrega real de correo no se puede confirmar aquí. Tampoco se ejecutó un login/OTP end-to-end con credenciales reales.
