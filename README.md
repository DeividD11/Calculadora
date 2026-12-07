# Calculadora — aplicación web científica

Calculadora web estática, en español, con arquitectura MVC, motor matemático propio basado en aritmética racional con `BigInt`, historial y favoritos locales, modo científico y sincronización opcional mediante Supabase Edge Functions. Se compila como archivos estáticos compatibles con GitHub Pages; no necesita un servidor Node.js permanente en producción.

> **Estado de esta copia:** se conserva la interfaz modular MVC del ZIP local y se incorpora el mismo flujo de recuperación por Resend que está desplegado en Supabase, con enlace fijo a `https://deividd11.github.io/Calculadora/`. Esta versión es una entrega local: **no se ha subido a GitHub ni modifica el sitio publicado**. El backend Supabase asociado ya tiene el esquema, el bucket privado de avatares y nueve Edge Functions desplegadas. El envío real de correo sigue dependiendo de `RESEND_API_KEY` y `MAIL_FROM` configurados como secretos en Supabase; sus credenciales nunca se incluyen en este ZIP.


### Seguridad de la cuenta

Desde Preferencias, las cuentas conectadas pueden cambiar su contraseña verificando la contraseña actual. El cambio conserva la sesión que lo solicita y revoca las demás sesiones activas. El correo nuevo se solicita con contraseña actual y solo se aplica después de confirmar un enlace de un solo uso enviado mediante Resend; la confirmación revoca las sesiones existentes y requiere iniciar sesión con la nueva dirección.

La configuración de correo necesita `RESEND_API_KEY` y `MAIL_FROM` como secretos de Edge Functions. La clave privada nunca se incluye en el cliente ni en este repositorio.

## 1. Funcionalidades

- Operaciones básicas encadenadas, paréntesis, signos, decimales, porcentajes y edición de expresiones.
- Precedencia matemática, potencias asociativas a la derecha, multiplicación implícita y parser seguro sin `eval()` ni `new Function()`.
- Modo científico: `sin`, `cos`, `tan`, inversas trigonométricas, `sqrt`, `cbrt`, `root`, potencias, `log`, `ln`, `abs`, `inv`, `exp`, factorial y módulo.
- Selector de grados/radianes; constantes `PI` y `e`.
- Memoria `MC`, `MR`, `M+`, `M-` y `MS`.
- Historial local de hasta 500 operaciones, búsqueda, filtro de favoritas/hoy/últimos siete días, recuperación, copia, marcación de favoritos y eliminación individual o total.
- Favoritos con nombre, descripción opcional, última utilización y recuperación de la expresión.
- Preferencias de tema, precisión de presentación, unidad angular y sincronización automática opcional.
- Perfil editable desde Preferencias: nombre, nombre de usuario único y avatar privado; el avatar se muestra en `account-avatar`. La etiqueta de cuenta prioriza usuario, nombre y correo, en ese orden. El archivo de imagen se valida por formato y tamaño, se guarda en el bucket privado `avatars` y se presenta mediante una URL firmada temporal.
- Persistencia local en IndexedDB, con fallback a `localStorage` si IndexedDB no está disponible.
- Cuenta opcional de autenticación personalizada, Edge Functions, sesiones con token de acceso y renovación, recuperación de contraseña mediante Resend y datos en la nube.
- PWA ligera: recursos estáticos cacheados para abrir la calculadora sin conexión después de la primera carga correcta.
- Diseño adaptable a escritorio, tablet y teléfono. Los controles principales son operables con teclado y pantalla táctil.

## 2. Tecnologías

| Área | Tecnología |
|---|---|
| Frontend | HTML5, CSS3, JavaScript ES Modules (ECMAScript moderno) |
| Aritmética exacta | `BigInt` y racionales propios |
| Persistencia local | IndexedDB; fallback `localStorage` |
| Backend | Supabase Edge Functions (Deno/TypeScript) |
| Datos | Supabase PostgreSQL |
| Hash de contraseñas | Argon2id mediante `hash-wasm` fijado a `4.13.0` |
| Cliente de base de datos en Edge | `@supabase/supabase-js` fijado a `2.95.0` |
| Pruebas locales | Node.js `node:test` |
| Publicación | GitHub Pages + GitHub Actions |

El frontend no instala dependencias npm ni descarga librerías desde CDN: el navegador carga módulos JavaScript propios. Node.js solo se usa para herramientas locales de comprobación, compilación y servidor de desarrollo; no participa en producción.

## 3. Arquitectura MVC

```text
src/
├── config/          configuración pública de Supabase
├── controllers/    coordinación de acciones y estados de interfaz
├── models/         estado de calculadora, expresión, historial, preferencias y usuario
├── repositories/   persistencia local
├── services/       motor matemático, API, autenticación, perfiles y sincronización
├── utils/          formato, identificadores y escape de texto
├── views/          renderizado del DOM
└── styles/         estilos por responsabilidad

supabase/
├── migrations/     esquema, permisos/RLS, funciones SQL e índices
└── functions/
    ├── _shared/    CORS, validación, hashing, sesiones, DB y respuestas
    ├── register/   alta de cuenta
    ├── login/      inicio de sesión
    ├── logout/     revocación de sesión
    ├── session/    validación y renovación de tokens
    ├── password-recovery/ solicitud de recuperación
    ├── password-reset/   consumo único del token de recuperación
    ├── profile/          perfil propio y avatares privados
    └── cloud-data/       historial, favoritos y preferencias
```

**Models** mantienen estado y reglas de dominio. **Views** representan el DOM y escapan los valores insertados. **Controllers** reciben eventos y coordinan los módulos. **Services** contienen el motor de expresiones y las operaciones de red. **Repositories** gestionan IndexedDB/localStorage. Las Edge Functions validan y autorizan las solicitudes antes de acceder a PostgreSQL.

## 4. Motor matemático y semántica

### Operaciones y precedencia

El motor utiliza un parser Pratt que construye una representación sintáctica; no interpreta texto como código JavaScript. La potencia es asociativa a la derecha: `2^3^2` equivale a `2^(3^2)`. El signo unario tiene menor precedencia que la potencia: `-2^2` equivale a `-(2^2)`. Se admiten expresiones como `2(3+4)`, `2PI` y `2sin(30)` mediante multiplicación implícita.

### Porcentajes

- `200 + 10%` → `220` (aumentar 200 en un 10 %).
- `200 - 10%` → `180` (reducir 200 en un 10 %).
- `200 × 10%` → `20`.
- `200 ÷ 10%` → `2000`.
- `10%` → `0.1`.

El porcentaje a la derecha de una suma/resta se calcula respecto al operando izquierdo. En multiplicación/división y como expresión independiente representa el valor dividido por 100.

### Precisión y aproximaciones

Las operaciones `+`, `-`, `×`, `÷`, módulo y potencias con exponente entero utilizan racionales basados en `BigInt`; `0.1 + 0.2` se representa como `0.3`. Las raíces se calculan con aproximación racional de hasta 42 posiciones decimales. Las funciones trascendentes y las potencias de exponente no entero utilizan las funciones matemáticas del motor ECMAScript (IEEE-754 binary64) y se convierten a una representación decimal racional para seguir procesando la expresión. No es un motor de precisión arbitraria para trigonometría/logaritmos.

El resultado se redondea solo para presentarlo; el objeto racional se conserva durante la evaluación. Para resultados extremos se utiliza notación científica. El botón de copiar utiliza una representación decimal exacta cuando el racional tiene decimal finito; para racionales no terminantes y funciones aproximadas copia una notación científica finita.

### Límites deliberados

- Expresión: máximo 512 caracteres y 256 tokens.
- Exponente entero: máximo valor absoluto 1.000.
- Índice de raíz: entero de 1 a 128.
- Factorial: enteros entre 0 y 1.000.
- Magnitud intermedia: hasta 10.000 dígitos por numerador/denominador; las potencias y raíces también tienen controles para evitar cálculos desmesurados.
- Precisión de presentación configurable: 6 a 24 decimales.

Estos topes reducen el riesgo de congelar el navegador con expresiones deliberadamente costosas. `tan(90)` en grados se trata como singularidad; raíces pares de negativos, logaritmos fuera de dominio, división por cero, factoriales no enteros/negativos y resultados no finitos producen errores controlados.

## 5. Requisitos previos

- Node.js 20 o superior (recomendado Node.js 22) para pruebas, servidor local y compilación.
- Git.
- Supabase CLI reciente para el backend y las migraciones.
- El proyecto Supabase `pelanbadatwmwsutssjh` asociado a esta aplicación ya tiene el esquema y las Edge Functions desplegadas; el acceso al Dashboard se necesita para gestionar secretos y futuras migraciones.
- Un dominio de envío verificado y API key de Resend, solo si se activa la recuperación por correo.

## 6. Instalación y ejecución local

Descomprime el ZIP y entra a la carpeta del proyecto:

```bash
cd calculadora
npm run dev
```

Abre la dirección que muestre el servidor local (`npm run dev`). El servidor local sirve archivos estáticos y no se utiliza en producción. Las Edge Functions aceptan `localhost`, direcciones loopback IPv4 (`127.0.0.0/8`) y loopback IPv6 (`::1`) por HTTP en cualquier puerto; no es necesario registrar un puerto de desarrollo.

No hace falta `npm install`: no existen dependencias npm de frontend. Los módulos se cargan nativamente desde el navegador.

## 7. Configuración pública de Supabase

La configuración pública está en:

`src/config/supabase.config.js`

Ya contiene el proyecto indicado:

- URL: `https://pelanbadatwmwsutssjh.supabase.co`
- Publishable Key: la clave `sb_publishable_...` proporcionada para esta aplicación.

La publishable key es visible en el navegador por diseño y **no** concede identidad ni autorización de usuario. No la utilices para abrir tablas privadas. Las solicitudes a las funciones se identifican con `apikey` y, cuando corresponde, con `X-Session-Token`; el backend valida la sesión personalizada.

## 8. Preparar Supabase CLI y migraciones

El proyecto ya incluye `supabase/config.toml` y las cinco migraciones que corresponden al historial remoto actual. Se eliminaron de este paquete tres archivos históricos duplicados que habrían aparecido como migraciones pendientes y podían intentar recrear objetos ya existentes. En la raíz del proyecto:

```bash
supabase login
supabase link --project-ref pelanbadatwmwsutssjh
supabase migration list
```

Antes de modificar el proyecto remoto, revisa el destino y el historial. Supabase CLI v3 incorpora comandos remotos explícitos y confirmación para operaciones en proyectos alojados. Flujo recomendado:

```bash
supabase db push --dry-run --remote
```

Revisa el plan, confirma que se aplica al proyecto correcto y verifica que no contenga operaciones destructivas. Haz backup de los datos si el proyecto ya contiene información. Solo después de esa revisión y autorización aplica:

```bash
supabase db push --remote --yes
supabase migration list
```

Las migraciones son:

1. `20261206063741_initial_schema.sql`: usuarios propios, sesiones, historial, favoritos, preferencias, tokens de recuperación y rate limits.
2. `20261206063743_security_and_functions.sql`: RLS, revocación de privilegios públicos, grants de backend y funciones internas de rate limiting y restablecimiento transaccional de contraseña.
3. `20261206063745_indexes_and_constraints.sql`: índices auxiliares y restricciones adicionales.
4. `20261206064147_restrict_rls_auto_enable_execution.sql`: conserva el event trigger de RLS, pero elimina su ejecución directa por roles de aplicación.
5. `20261207055433_user_profiles_and_private_avatars.sql`: añade `username` y `avatar_path` a `app_users`, crea el índice único de usuario y configura el bucket privado `avatars`.

Si necesitas generar otra migración, utiliza `supabase migration new nombre_descriptivo`; no reutilices ni reescribas una migración ya aplicada.

### Modelo de permisos

RLS está habilitado en las tablas. `anon` y `authenticated` no reciben acceso directo ni políticas de lectura/escritura. Las Edge Functions acceden con la clave secreta del servidor, pero **cada función comprueba la sesión, obtiene `userId` desde el token validado y filtra por ese `userId`**. El identificador enviado por el navegador nunca se usa como prueba de identidad.

La clave privilegiada omite RLS: por ese motivo la autorización a nivel de función sigue siendo obligatoria. Las funciones SQL auxiliares son `SECURITY INVOKER`, no se conceden a roles públicos y se ejecutan desde el contexto de backend.

## 9. Secretos y configuración de Edge Functions

No agregues secretos a `src/`, `public/`, `dist/`, GitHub Pages ni a este ZIP. Supabase proporciona `SUPABASE_URL` y, en proyectos con las nuevas API keys, `SUPABASE_SECRET_KEYS` y `SUPABASE_PUBLISHABLE_KEYS`. El backend lee `SUPABASE_SECRET_KEYS.default`; como fallback acepta `SUPABASE_SECRET_KEY`, `APP_SERVICE_ROLE_KEY` o la variable legacy `SUPABASE_SERVICE_ROLE_KEY`.

Para ejecutar Edge Functions localmente, crea `supabase/functions/.env` a partir de `.env.example` y mantenlo fuera de Git. El origen de producción ya está fijado en el código como `https://deividd11.github.io`; los orígenes de desarrollo `localhost` y loopback también están admitidos en cualquier puerto HTTP. `APP_ALLOWED_ORIGINS` solo se utiliza para añadir dominios propios y debe contener el **origen**, no una ruta. Nunca uses `*`.

En Supabase, configura `RESEND_API_KEY` y `MAIL_FROM` desde **Dashboard → Edge Functions → Secrets** para habilitar el envío real. `MAIL_FROM` debe pertenecer a un dominio verificado en Resend. `APP_PUBLIC_URL` es opcional: el backend utiliza por defecto `https://deividd11.github.io/Calculadora/` y, si se define, exige que coincida exactamente con ese origen y subdirectorio. No copies `.env` al repositorio. Las claves privadas de Supabase y Resend deben permanecer en el entorno seguro del backend.

### Recuperación de contraseña

El endpoint de recuperación devuelve un mensaje genérico para no revelar si una cuenta existe. El enlace se genera como `https://deividd11.github.io/Calculadora/?reset=TOKEN`. `APP_PUBLIC_URL` solo puede sobrescribir el valor por defecto si coincide exactamente con la URL pública aprobada. El correo se envía únicamente si `RESEND_API_KEY` y `MAIL_FROM` están configurados y Resend acepta la solicitud. Sin esas credenciales o si Resend rechaza el mensaje, no se simula el envío y el token temporal se elimina. El cambio de correo se tramita en `account-security`: se verifica la contraseña actual, se envía un enlace de confirmación a la nueva dirección y el usuario debe pulsar el botón de confirmación en la aplicación. Los tokens caducan a los 30 minutos, se almacenan como hashes y se invalidan al confirmarse o al solicitar otro cambio.

## 10. Publicar las Edge Functions

Después de aplicar y verificar las migraciones y configurar los secretos, despliega cada función al proyecto vinculado:

```bash
supabase functions deploy register --yes
supabase functions deploy login --yes
supabase functions deploy logout --yes
supabase functions deploy session --yes
supabase functions deploy password-recovery --yes
supabase functions deploy password-reset --yes
supabase functions deploy cloud-data --yes
supabase functions deploy profile --yes
supabase functions deploy account-security --yes
```

El `config.toml` establece `verify_jwt = false` para estas funciones porque **no utilizan JWT de Supabase Auth**. El handler verifica la publishable key de la aplicación, limita métodos/orígenes y valida el token opaco propio en `X-Session-Token` para las rutas protegidas. No cambies esa configuración sin implementar primero otro mecanismo de autenticación compatible.

## 11. Autenticación propia y sesiones

La aplicación no utiliza `supabase.auth.*`, `auth.users` ni la autenticación nativa de Supabase.

- El registro y el login procesan credenciales en Edge Functions.
- Las contraseñas se almacenan con Argon2id (hash PHC, salt aleatorio, 19.456 KiB de memoria, 2 iteraciones y paralelismo 1).
- Se emiten tokens de acceso y renovación aleatorios de 256 bits. PostgreSQL guarda solo sus hashes SHA-256.
- El token de acceso dura 15 minutos; el refresh token se rota y tiene una ventana de 14 días.
- Logout revoca la sesión. Restablecer la contraseña consume un token de un solo uso y revoca las sesiones existentes. Cambiar la contraseña exige la contraseña actual, conserva la sesión utilizada y revoca las demás.
- El rate limiting se realiza en PostgreSQL por ruta, dirección de red y sujeto con ventanas atómicas.

### Límite de almacenamiento de sesión en GitHub Pages

GitHub Pages y `*.supabase.co` son sitios de distinto origen. Esta entrega no depende de cookies `HttpOnly` cross-site, porque su disponibilidad se ve afectada por políticas de cookies de terceros y las restricciones del navegador. El frontend conserva el token de acceso y el refresh token en `sessionStorage` (solo en la pestaña/origen) y, si el navegador lo bloquea, mantiene la sesión en memoria hasta cerrar o recargar la pestaña.

`sessionStorage` **no es inmune a XSS**: un script ejecutado en el mismo origen podría leerlo. La CSP del documento reduce algunas superficies (scripts solo desde el mismo origen, sin `unsafe-inline` ni `unsafe-eval`), el contenido se inserta escapado y no se usan CDN, pero ninguna de estas medidas promete protección absoluta. El alojamiento GitHub Pages no permite configurar todos los encabezados HTTP del servidor; la CSP aquí se declara mediante meta y algunas directivas solo se pueden aplicar como encabezados.

## 12. Sincronización de datos

Los cálculos se guardan localmente por defecto. Para sincronizar:

1. Crea una cuenta o inicia sesión.
2. En el primer inicio, decide si combinar el historial local con el de la cuenta, usar solo los datos de la cuenta o mantenerlos separados.
3. En Preferencias puedes activar **Sincronizar automáticamente al completar cambios**. Permanece desactivada por defecto.
4. También puedes ejecutar **Sincronizar mis datos** desde el panel de cuenta.

La API usa identificadores UUID del cliente y una restricción única `(user_id, client_id)` para evitar duplicados ante reintentos. Los borrados pendientes se envían como tombstones y se aplican solo dentro del usuario autenticado. Los cambios permanecen localmente cuando falla la conexión. No se usa polling ni Realtime: la sincronización ocurre tras operaciones completadas o por acción del usuario.

El almacenamiento local es un estado por navegador/perfil; si varias cuentas distintas usan el mismo navegador, el diálogo de importación permite decidir expresamente si esos cálculos locales deben combinarse con una cuenta. El servidor siempre limita cada lectura, actualización y eliminación al usuario cuya sesión verificó.

## 13. Compilación de GitHub Pages

```bash
npm run check
npm test
npm run build
```

La compilación genera `dist/`, con HTML, CSS, JavaScript, manifest, icono y service worker. **No copia** las migraciones, Edge Functions, `.env` ni secretos del backend. No hay proceso Node de producción.

Para publicar manualmente, configura GitHub → Settings → Pages → Build and deployment → **GitHub Actions** y sirve `dist/`.

El workflow `.github/workflows/pages.yml` automatiza comprobaciones, pruebas, compilación y publicación en cada push a `main` (o mediante `workflow_dispatch`). Si tu rama principal tiene otro nombre, actualiza el filtro `branches`.

Para un repositorio de proyecto, GitHub Pages publicará normalmente en:

`https://USUARIO.github.io/REPOSITORIO/`

Los recursos se referencian con rutas relativas (`./...`) para funcionar bajo ese subdirectorio. `404.html` proporciona una salida sencilla si alguien llega a una ruta inexistente.

## 14. Pruebas

### Comprobaciones ejecutables

```bash
npm run check
npm test
npm run build
```

La suite `tests/unit/engine.test.js` comprueba aritmética/precedencia, decimales, semántica de porcentajes, funciones científicas y ángulos, constantes/multiplicación implícita, factorial/módulo, errores de dominio y extremos. `tests/database/security-smoke.sql` es una comprobación manual de RLS y privilegios para ejecutar después de aplicar las migraciones en una base de pruebas.

### Estado remoto verificado — 7 de diciembre de 2026

En el proyecto Supabase `pelanbadatwmwsutssjh` se verificó `ACTIVE_HEALTHY`, PostgreSQL 17, seis migraciones registradas y ocho tablas de la aplicación con RLS activo. Las siete funciones base están activas en versión 4; `profile` está activa en versión 1 y `account-security` en versión 2. Las nueve funciones tienen `verify_jwt=false` de forma intencionada porque utilizan autenticación propia, no Supabase Auth. La función `profile` permite editar nombre y usuario, y gestionar un avatar privado mediante URL firmada temporal. `account-security` permite cambiar contraseña y solicitar/confirmar un cambio de correo; el enlace de correo abre la aplicación y requiere pulsar expresamente «Confirmar cambio de correo». La publishable key del frontend coincide con la clave pública habilitada del proyecto.

El 7 de diciembre de 2026 se corrigió el preflight CORS en las nueve funciones: el manejador `OPTIONS` ahora devuelve `204` sin cuerpo (un cuerpo en una respuesta `204` provoca un error de runtime `500`). Los orígenes locales `localhost`, `127.0.0.0/8` y `::1` por HTTP se validan por host y no por una lista de puertos; el origen de GitHub Pages permanece exacto.

También se comprobó que `anon` y `authenticated` no tienen permisos directos sobre las tablas; las funciones SQL `consume_rate_limit` y `complete_password_reset` son `SECURITY INVOKER` y solo `service_role` puede ejecutarlas. `rls_auto_enable()` no es ejecutable por los roles de aplicación. Los avisos de RLS habilitado sin políticas son informativos y deliberados en este modelo de acceso exclusivo mediante Edge Functions; los avisos de índices no usados son esperables mientras las tablas estén vacías.

La inspección previa de tablas confirmó datos de cuenta/sesión de prueba y registros de rate-limit; no se inspeccionó ni se exportó contenido sensible de perfiles. No se realizó una invocación HTTP completa de registro/login/sincronización ni una prueba de entrega de correo desde este entorno. El estado `ACTIVE` confirma el despliegue, no sustituye esas pruebas funcionales. La presencia y validez de `RESEND_API_KEY` y `MAIL_FROM` debe comprobarse en Supabase Secrets; si faltan, el correo no se enviará.

## 15. Solución de problemas

**La calculadora no abre o los módulos fallan:** usa un servidor HTTP local (`npm run dev`); no abras `index.html` con `file://`.

**Las funciones responden `ORIGIN_NOT_ALLOWED`:** los orígenes admitidos incluyen `https://deividd11.github.io` y los servidores locales en `localhost`, `127.0.0.0/8` y `::1` por HTTP en cualquier puerto; para un dominio propio, añade su origen exacto en `APP_ALLOWED_ORIGINS` (sin ruta ni barra final). No se admiten otros subdominios `github.io` automáticamente.

**Las funciones responden `APPLICATION_KEY_INVALID`:** confirma que el valor publicado en `src/config/supabase.config.js` coincide con una clave del objeto `SUPABASE_PUBLISHABLE_KEYS` del proyecto (o con `SUPABASE_PUBLISHABLE_KEY`/`SUPABASE_ANON_KEY` de un entorno local compatible).

**Las funciones responden `INTERNAL_ERROR`:** revisa Edge Function Logs; verifica que se aplicaron todas las migraciones y que la Edge Function tiene acceso a `SUPABASE_URL` y a `SUPABASE_SECRET_KEYS.default` o a una clave privilegiada backend compatible.

**No llega un correo de recuperación o confirmación de cambio de correo:** comprueba que `RESEND_API_KEY` y `MAIL_FROM` estén configurados en Supabase Secrets y que el remitente pertenezca a un dominio verificado en Resend. `APP_PUBLIC_URL` es opcional y por defecto apunta a `https://deividd11.github.io/Calculadora/`. Sin las credenciales o con un rechazo de Resend, no se simula el envío y se elimina el token temporal. El cambio de correo devuelve un error claro para que el usuario sepa que no se envió.

**GitHub Pages muestra 404 o faltan recursos:** comprueba que Pages use GitHub Actions, que `dist/` sea el artefacto y que el sitio se publique desde la rama/URL correcta. No cambies las rutas relativas por `/src/...` si la app está alojada bajo el subdirectorio de un repositorio.

## 16. Seguridad y límites conocidos

- Nunca se incluye `service_role`, una secret key, contraseña PostgreSQL ni secretos Resend en el frontend.
- No se usa Supabase Auth. El sistema de identidad personalizado requiere mantener y auditar su propio ciclo de vida.
- La publishable key identifica la aplicación, no autentica al usuario.
- Las Edge Functions usan una clave privilegiada que omite RLS; la función debe comprobar siempre identidad, propiedad y autorización antes de cualquier operación.
- Las contraseñas no se recuperan ni se guardan en texto plano. Los tokens de sesión/reset se guardan en DB como hashes.
- CORS restringe orígenes de navegador, pero no es autenticación ni bloquea clientes externos; por eso se valida también `apikey`, sesión y rate limit.
- El motor decimal exacto no convierte todas las funciones científicas a precisión arbitraria; las trascendentes usan IEEE-754.
- No se implementan verificación inicial del correo durante el registro, borrado de cuenta, perfiles múltiples por usuario, compartir cálculos ni sincronización Realtime. El cambio posterior de correo sí exige confirmar la nueva dirección. El perfil de cuenta admite un nombre, un usuario y un avatar por cuenta.
- Historial local máximo 500; datos en nube limitados a 500 filas por categoría en esta versión.

## 17. Estructura completa

```text
calculadora/
├── .github/workflows/pages.yml
├── .env.example
├── .gitignore
├── .nojekyll
├── 404.html
├── LICENSE
├── README.md
├── index.html
├── manifest.webmanifest
├── package.json
├── public/icons/favicon.svg
├── scripts/{build.mjs,check.mjs,serve.mjs}
├── src/
│   ├── config/supabase.config.js
│   ├── controllers/CalculatorController.js
│   ├── main.js
│   ├── models/{CalculatorModel.js,ExpressionModel.js,HistoryModel.js,PreferencesModel.js,UserModel.js}
│   ├── repositories/LocalRepository.js
│   ├── services/{ApiService.js,AuthenticationService.js,CalculatorEngine.js,CloudSyncService.js,ProfileService.js}
│   ├── styles/{calculator.css,layout.css,main.css,records.css,reset.css,responsive.css,variables.css}
│   ├── utils/format.js
│   └── views/CalculatorView.js
├── supabase/
│   ├── config.toml
│   ├── functions/
│   │   ├── deno.json
│   │   ├── _shared/{auth.ts,cors.ts,crypto.ts,database.ts,email.ts,http.ts,security.ts,sessions.ts}
│   │   └── {cloud-data,login,logout,password-recovery,password-reset,profile,register,session}/index.ts
│   └── migrations/{20261206063741_initial_schema.sql,20261206063743_security_and_functions.sql,20261206063745_indexes_and_constraints.sql,20261206064147_restrict_rls_auto_enable_execution.sql,20261207055433_user_profiles_and_private_avatars.sql}
├── sw.js
├── tests/
│   ├── database/security-smoke.sql
│   └── unit/engine.test.js
└── dist/ (generado y verificado por npm run build)
```

## 18. Licencia

Este proyecto se distribuye bajo la licencia MIT. Consulta `LICENSE`.
