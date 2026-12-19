# Calculadora — aplicación web científica

Calculadora web estática, en español, con arquitectura MVC, motor matemático propio basado en aritmética racional con `BigInt`, modo científico, Centro de conversiones de diez categorías, módulo «Finanzas y compras», plantillas matemáticas reutilizables, solucionador paso a paso, Modo gráfico interactivo, estadística, cuadernos de cálculo y proyectos, y una biblioteca organizada para historial y favoritos. Incluye historial local y sincronización opcional mediante Supabase Edge Functions. Se compila como archivos estáticos compatibles con GitHub Pages; no necesita un servidor Node.js permanente en producción.

> **Estado de esta copia v1.24.4:** añade navegación lateral agrupada y contraíble, navegación semántica con enlaces reales, breadcrumbs, buscador global con acceso a páginas, acciones, proyectos, favoritos e historial, creación rápida, centro de notificaciones local, menú de usuario y tema. El estado del sidebar y de sus grupos se conserva en este dispositivo. El diseño adapta el lateral como drawer hasta 960 px. La barra superior conserva el cambio estándar/científico solo en la calculadora. La búsqueda Ctrl/Cmd + K permite abrir secciones y recuperar registros/proyectos. Las páginas legales abren en la misma pestaña y devuelven a la vista previa, el modal de cuenta y la pestaña de registro/login que estaban abiertos. El recorte del avatar ahora combina zoom y arrastre para encuadrar la imagen. Se mejoran el textarea de biografía, el indicador de fortaleza, los controles de contraseña, los botones destructivos, el panel TOTP y la pantalla de carga temática. El cierre masivo de sesiones valida y conserva la sesión actual y comprueba que las demás queden revocadas. Supabase `pelanbadatwmwsutssjh` se mantiene activo; `account-security` está desplegada en v9 y las otras funciones conservan sus versiones anteriores. El frontend se publica como sitio estático en GitHub Pages; el ZIP no contiene claves secretas. La bandeja de notificaciones mantiene los avisos locales importantes; no representa un servicio push o correo en tiempo real. Esta entrega añade metadatos por tipo de documento, canonical y tarjetas sociales descriptivas, robots noindex para el dashboard, iconos PWA PNG, precargas de recursos esenciales, actualización del color de la interfaz del navegador y resolución del tema antes del primer render. El perfil y los datos de nube se consultan en paralelo después de restaurar la sesión. La tarjeta de actividad reciente se convierte en un disclosure compacto en móvil y conserva su expansión por dispositivo. El botón de contraer lateral cierra el drawer móvil y devuelve el foco al botón de apertura; el topbar de las vistas sin selector de modo mantiene ambas filas y su altura; el símbolo de búsqueda queda ópticamente centrado.

**Estado previo v1.14.0:** mejoró el inicio de sesión con correo y contraseña, opción «Mantener sesión iniciada», recuperación, acceso passwordless mediante código de correo y limitación de intentos. El token de acceso permanece en `sessionStorage`; el token de renovación solo se guarda en `localStorage` cuando el usuario lo solicita. **Estado previo v1.13.0:** incorporó el registro con consentimiento legal versionado, el Centro de datos y privacidad, y la exportación/eliminación de cuenta. Se mantiene arquitectura MVC y compatibilidad estática con GitHub Pages.

## Plantillas matemáticas con variables (v1.4.0)

El módulo **Plantillas** permite crear fórmulas reutilizables sin usar `eval()` ni `new Function()`. El motor identifica variables escritas como identificadores (`precio_unitario`, `cantidad`, `margen`) y genera campos configurables con nombre, descripción, unidad, obligatoriedad y valor predeterminado. Las fórmulas se evalúan mediante el mismo motor matemático seguro que utiliza la calculadora.

Incluye categorías, búsqueda, favoritas independientes de los favoritos de expresiones, edición, duplicación, enlaces compartibles e historial de ejecuciones por plantilla. Cada ejecución guarda los valores utilizados, la fórmula y el resultado; se puede recuperar desde el historial incluso si después se elimina la plantilla original.

Las plantillas se almacenan localmente para invitados. Con una cuenta y sincronización activada, se sincronizan a través de la Edge Function `cloud-data` y la tabla privada `public.math_templates`. Los enlaces compartidos contienen la definición de la fórmula y sus variables, pero no los valores de ejecuciones, datos de cuenta ni identificadores internos.

### Sintaxis de fórmulas

- Identificadores de variables: letras y guion bajo, por ejemplo `precio_unitario` o `mano_obra`.
- Operadores y funciones: los admitidos por la calculadora estándar/científica, incluidos `+`, `-`, `*`, `/`, `^`, `%`, paréntesis y funciones científicas.
- Máximo 20 variables y 512 caracteres por fórmula.
- Valores decimales: admite punto o coma en los campos numéricos. No se deben introducir símbolos de moneda ni separadores de miles.
- Variables opcionales sin valor utilizan su valor predeterminado; si no se especifica, se utiliza `0`.

### Correcciones de interacción incluidas

- Una misma expresión ya calculada no genera registros repetidos al pulsar Enter o `=` varias veces. Cambiar la expresión, el modo o la configuración de precisión permite registrar un nuevo cálculo.
- Las confirmaciones y capturas de texto para limpiar el historial, guardar/renombrar favoritos y eliminar plantillas usan diálogos propios de la aplicación en lugar de `window.confirm()` o `window.prompt()`.
- Limpiar el historial conserva favoritos y plantillas; las ejecuciones se eliminan junto con el resto del historial.

### Sincronización Supabase

La migración `20261214013439_math_templates_and_template_history.sql` amplía el discriminador del historial con `template` y crea `public.math_templates`. RLS permanece habilitado sin políticas de acceso directo para `anon` o `authenticated`; la Edge Function aplica la sesión personalizada y usa el cliente privilegiado únicamente en el servidor. La aplicación no incluye claves secretas.

### Seguridad de la cuenta

Desde Preferencias, las cuentas conectadas pueden cambiar su contraseña verificando la contraseña actual. El cambio conserva la sesión que lo solicita y revoca las demás sesiones activas. El correo nuevo se solicita con contraseña actual y solo se aplica después de confirmar un enlace de un solo uso enviado mediante Resend; la confirmación revoca las sesiones existentes y requiere iniciar sesión con la nueva dirección.

La configuración de correo necesita `RESEND_API_KEY` y `MAIL_FROM` como secretos de Edge Functions. La clave privada nunca se incluye en el cliente ni en este repositorio.


## Solucionador de operaciones y ecuaciones (v1.5.0)

El módulo **Solucionador** explica el orden de evaluación de operaciones y ofrece un procedimiento verificable. En aritmética reutiliza el mismo parser y evaluador de la calculadora, conserva los paréntesis como grupos explícitos y presenta las reducciones intermedias. Respeta los porcentajes contextuales del teclado (por ejemplo, `200 + 10% = 220`) y la unidad angular elegida para funciones trigonométricas.

Incluye tres herramientas:

- **Operaciones:** desarrollo por prioridad matemática, paréntesis, porcentajes, factoriales y funciones científicas soportadas por el motor.
- **Ecuaciones:** ecuaciones de una variable `x` de primer y segundo grado. Explica la ordenación de términos, el despeje o discriminante, la fórmula general cuando corresponde y la comprobación por sustitución.
- **Sistemas 2 × 2:** sistemas de dos ecuaciones lineales en `x` e `y`, resueltos por determinantes (regla de Cramer), con clasificación de solución única, infinitas soluciones o sistema incompatible y verificación.

El solucionador trabaja con números reales. Las raíces cuadráticas irracionales se identifican como aproximadas. Los sistemas no lineales, ecuaciones de grado superior, álgebra simbólica general y raíces complejas están fuera del alcance de esta versión; la interfaz lo comunica sin presentar resultados parciales como si fueran soluciones completas. Los procedimientos se guardan como registros `solution`, se pueden buscar y recuperar desde el historial, y se sincronizan mediante el contrato de sesión personalizado de Supabase.

## Modo gráfico interactivo (v1.6.0)

El módulo **Modo gráfico** representa hasta tres funciones simultáneas `f(x)`, `g(x)` y `h(x)` usando el mismo parser y las mismas funciones científicas de la calculadora. No utiliza `eval()` ni `new Function()`: para cada muestra sustituye `x` por un valor numérico y delega la evaluación al motor matemático existente.

Incluye intervalos X/Y configurables, ajuste automático del eje Y, selección independiente de grados/radianes, zoom con rueda o botones, desplazamiento por arrastre, lectura de coordenadas al mover el cursor, tabla de nueve valores, raíces aproximadas e intersecciones. El algoritmo muestrea 801 puntos por función y refina raíces por cambio de signo o mínimos tangenciales; no es un sistema algebraico simbólico ni garantiza detectar discontinuidades o raíces extremadamente estrechas. Los resultados se limitan al intervalo visible y se muestran como aproximaciones numéricas.

Las gráficas se pueden guardar, abrir y eliminar desde una colección propia, separada de los favoritos de expresiones y de las plantillas. El historial también conserva las funciones, el intervalo y el ángulo del cálculo para recuperar su contexto. El trazado funciona localmente y sin conexión después de cargar los recursos; la cuenta y Supabase solo se requieren para sincronizar la colección y el historial entre dispositivos. Se admiten hasta 100 gráficas guardadas por cuenta.

La unidad angular se guarda con cada gráfica: abrir una gráfica trigonométrica no cambia el significado de `sin(x)` aunque después se modifique la preferencia angular global de la calculadora.

## Módulo de estadística y análisis de datos (v1.7.0)

El módulo **Estadística** permite pegar conjuntos numéricos y trabajar con cuatro análisis. La estadística descriptiva informa cantidad, suma, media, mediana, moda (incluye empates), mínimo, máximo, rango, varianza y desviación estándar, rango intercuartílico, cuartiles y percentiles P10, P25, P50, P75, P90, P95 y P99. El usuario elige explícitamente varianza muestral (divisor `n − 1`) o poblacional (divisor `n`). Los cuartiles y percentiles utilizan interpolación lineal tipo 7 (R-7).

La distribución de frecuencias selecciona automáticamente una tabla discreta para conjuntos con pocos valores únicos o intervalos por regla de Sturges; también permite elegir entre 2 y 40 intervalos. Presenta frecuencias absolutas, relativas y acumuladas, además de un histograma Canvas. La regresión lineal simple ajusta por mínimos cuadrados ordinarios y presenta pendiente, intercepto, correlación de Pearson `r`, `R²`, error estándar, diagrama de dispersión, recta estimada, predicciones y residuos. La comparación de dos conjuntos muestra los mismos indicadores descriptivos y diferencias `B − A`.

Se pueden pegar datos separados por punto y coma, espacios o saltos de línea; se admiten punto o coma decimal y notación científica. Cada conjunto admite hasta 5.000 valores finitos entre `−10¹²` y `10¹²`. No se admiten separadores de miles. Se controlan datos no numéricos, conjuntos vacíos, cantidades X/Y distintas, X constantes e intervalos inválidos. Los gráficos se dibujan localmente en Canvas 2D; no se carga ninguna biblioteca externa. Los resultados son numéricos de doble precisión: no debe interpretarse la correlación como causalidad ni utilizar estos indicadores como sustituto de una prueba inferencial apropiada.

Los análisis se guardan localmente para invitados y pueden sincronizarse entre dispositivos al iniciar sesión y activar la sincronización. Cada cuenta admite hasta 100 análisis y 30.000 observaciones agregadas sincronizables. Se conserva el tipo de análisis, datos originales, opciones, fechas y nombre/descripción; al abrir un análisis se reconstruye el formulario y se recalculan los resultados. Los análisis se almacenan en `public.saved_analyses`, con RLS y grants privados, y solo se leen/escriben desde `cloud-data` después de validar el token de sesión propio y aplicar el `user_id` derivado en el servidor. La importación de archivos CSV queda como una ampliación posterior; esta versión admite pegar datos.

## Cuadernos de cálculo y proyectos (v1.8.0)

El módulo **Proyectos** permite crear cuadernos independientes del historial para reunir operaciones y notas en torno a una tarea. Cada proyecto admite nombre, descripción y hasta 20 secciones; las secciones pueden renombrarse, añadirse o eliminarse. Al eliminar una sección, sus elementos se trasladan a una sección vecina para evitar pérdidas accidentales.

Cada sección admite cálculos y notas. Los cálculos pueden añadirse desde el resultado actual de la calculadora o desde registros del historial y conservan una **instantánea independiente** de la expresión, resultado, modo, tipo de operación y metadatos recuperables. Por tanto, limpiar o borrar el historial no elimina el contenido ya incorporado al cuaderno. Los elementos admiten título, descripción, nota, cambio de sección y, cuando corresponda, una cantidad de referencia con unidad que se puede incluir en el resumen. El cálculo se puede recuperar para continuar trabajando con su expresión o su herramienta compatible.

El resumen del proyecto cuenta secciones, cálculos y notas, y agrupa las cantidades incluidas por unidad para evitar sumar magnitudes incompatibles. Los escenarios guardan nombre, total, unidad y nota; el comparador muestra diferencia y variación porcentual únicamente cuando ambos escenarios usan la misma unidad. Se pueden duplicar proyectos, guardar la estructura como plantilla y crear proyectos independientes desde esas plantillas. La duplicación genera nuevos identificadores de proyecto, secciones y elementos para que las copias no compartan identidad.

Los proyectos y plantillas se guardan localmente para invitados y se pueden sincronizar entre dispositivos al iniciar sesión y activar la sincronización. Cada cuenta admite hasta 100 proyectos/plantillas; cada proyecto admite 20 secciones, 100 elementos en total y 20 escenarios. Las instantáneas de cálculo se conservan dentro del proyecto y no dependen del registro original del historial. Se exporta el proyecto como JSON o CSV; el CSV incluye secciones, cálculos, notas, importes de referencia y escenarios, y neutraliza valores que podrían interpretarse como fórmulas al abrirlos en una hoja de cálculo. En v1.10.0, el CSV puede importarse como operaciones básicas de historial; para restaurar el proyecto completo con secciones, notas y escenarios se utiliza JSON.

Las plantillas se muestran como estructuras reutilizables; no se editan como proyectos activos. Los proyectos y sus elementos pueden modificarse independientemente. La sincronización utiliza `public.saved_projects` y `cloud-data`; las lecturas, inserciones y eliminaciones se filtran por la identidad de cuenta derivada de la sesión personalizada validada en el servidor. Los datos no se exponen directamente al navegador.

## Organización avanzada del historial y favoritos (v1.9.0)

La biblioteca amplía las vistas existentes de **Historial** y **Favoritos**; no crea un segundo historial ni otra sección de favoritos. Los registros admiten hasta 12 etiquetas de hasta 32 caracteres, normalizadas y sin duplicados. Se sugieren `Personal`, `Trabajo`, `Estudios`, `Compras`, `Materiales` y `Finanzas`, aunque el usuario puede escribir etiquetas propias. Las etiquetas se conservan en el historial y en el favorito correspondiente.

La vista Historial combina búsqueda por expresión, resultado, descripción, tipo o etiqueta, filtros por periodo, intervalo de fechas, modo estándar/científico, etiqueta y resultado exacto/aproximado. También permite ordenar por fecha reciente/antigua, nombre o frecuencia de uso. La vista Favoritos utiliza los mismos filtros avanzados y añade selección de colección. Los intervalos de fecha invertidos se señalan antes de filtrar. Abrir una operación incrementa su contador de uso y registra la última utilización.

Las colecciones agrupan favoritos sin duplicar ni mover sus operaciones. Admiten nombre, descripción, color, duplicación, edición y eliminación independiente. Crear o eliminar una colección no altera los favoritos que contiene. Al eliminar un favorito, se limpian sus referencias de las colecciones para evitar elementos huérfanos.

La selección múltiple permite marcar favoritos desde el historial, asignar etiquetas, exportar CSV, eliminar o quitar favoritos y copiar operaciones seleccionadas a un proyecto. Las copias añadidas a un proyecto guardan instantáneas independientes. La exportación CSV utiliza protección contra inyección de fórmulas en hojas de cálculo. Cambiar de vista de biblioteca o de colección limpia la selección activa para evitar acciones sobre elementos ocultos.

Los campos de nombre y descripción del editor de proyectos usan ahora la misma superficie, bordes, foco y tipografía que los formularios del resto de la aplicación; en pantallas táctiles conservan un tamaño de fuente que evita el zoom automático del navegador móvil.

La migración `20261214034407_history_tags_and_favorite_collections.sql` incorpora `tags`, `usage_count` y `last_used_at` a las tablas existentes y crea `public.saved_favorite_collections`. RLS está habilitado, los permisos directos de `PUBLIC`, `anon` y `authenticated` están revocados y `service_role` se utiliza solo desde `cloud-data` después de verificar la sesión personalizada. La función lee/escribe colecciones por usuario, valida UUID, color, longitud de etiquetas, tamaño de colecciones y tipos de registro.

## Exportación, importación y compartición (v1.10.0)

Desde Historial, Favoritos, colecciones y Proyectos se puede abrir el asistente de transferencia. Ofrece una vista previa con el alcance y el número de elementos antes de iniciar la descarga o la restauración. En la exportación se puede incluir u omitir fechas y descripciones; las expresiones se pueden omitir en CSV/PDF/TXT, pero se conservan obligatoriamente en JSON para que los respaldos sigan siendo restaurables.

- **JSON:** respaldo versionado (`calculadora-data-backup`) que puede incluir historial, favoritos, colecciones, plantillas, proyectos con secciones/notas/escenarios, gráficas, análisis estadísticos y preferencias visuales permitidas. No exporta credenciales, tokens, sesiones, claves ni el ajuste de sincronización de la cuenta.
- **CSV:** formato compatible con hojas de cálculo. Se importa como operaciones simples de historial mediante las columnas `Expresión` y `Resultado`; la exportación neutraliza texto que pueda interpretarse como fórmula por una hoja de cálculo, sin convertir literales numéricos negativos en texto.
- **PDF y texto:** documentos de lectura e impresión. El PDF se genera localmente con fuentes estándar y no necesita bibliotecas o servicios externos.
- **Enlace de una expresión:** desde el resultado actual o una operación individual se abre una revisión previa que permite incluir resultado, fecha y descripción de forma independiente. Se comparte mediante el diálogo nativo del dispositivo cuando está disponible o se copia el enlace. La expresión viaja en el fragmento URL (`#share=`), no se guarda en una tabla ni se envía en la petición HTTP a Supabase. **Cualquier persona que reciba el enlace puede leer los datos incluidos**, por lo que no se deben compartir expresiones o descripciones sensibles. Al abrirlo, la calculadora vuelve a evaluar la expresión localmente y advierte si el resultado compartido no coincide.

La importación admite JSON y CSV de hasta 8 MB. Antes de confirmar, valida estructura, identificadores, límites y relaciones entre elementos. La combinación utiliza identificadores: agrega registros nuevos, no sobrescribe registros locales con el mismo ID y evita duplicar entradas. Las colecciones descartan referencias a favoritos ausentes. Las preferencias importadas se limitan a tema, precisión, unidad angular, modo predeterminado y formato numérico; nunca cambian la sincronización ni claves/campos arbitrarios. La importación CSV reconstruye únicamente operaciones aritméticas básicas; omite filas tipadas (conversiones, finanzas, gráficas y análisis) que perderían sus metadatos. No restaura proyectos ni análisis tipados; para recuperar esos módulos se debe utilizar JSON.

La descarga usa el gestor de archivos del navegador; la compartición usa `navigator.share` si está disponible y, en su defecto, el portapapeles. No se añade un servicio de almacenamiento público ni se generan enlaces que expongan el resto de la cuenta. La funcionalidad es local y no requiere migraciones nuevas: al sincronizar una importación con la cuenta, se reutiliza la sesión personalizada y `cloud-data` v18 ya existente.

## Compatibilidad de sincronización de plantillas

El servicio de sincronización adapta la representación local de las plantillas al contrato remoto actual (`formula`, claves de variables y `templateRun`) y la convierte de nuevo al recuperar datos. Se conserva la instantánea de la plantilla y los valores usados en cada ejecución, incluso si luego la plantilla activa cambia. El backend acepta el rango completo configurado en la aplicación: nombres de hasta 80 caracteres, categorías de hasta 60 y descripciones de hasta 500.

## 1. Funcionalidades

- Operaciones básicas encadenadas, paréntesis, signos, decimales, porcentajes y edición de expresiones.
- Precedencia matemática, potencias asociativas a la derecha, multiplicación implícita y parser seguro sin `eval()` ni `new Function()`.
- Modo científico: `sin`, `cos`, `tan`, inversas trigonométricas, `sqrt`, `cbrt`, `root`, potencias, `log`, `ln`, `abs`, `inv`, `exp`, factorial y módulo.
- Selector de grados/radianes; constantes `PI` y `e`.
- Centro de conversiones: longitud, masa, temperatura, superficie, volumen, velocidad, tiempo, presión, energía y almacenamiento digital. Admite intercambio de unidades, conversión inmediata, resultados copiables y recientes integrados con el historial.
- Motor de conversiones con factores racionales exactos, tratamiento afín de temperatura y validación del cero absoluto. Los prefijos decimales (kB/MB/GB/TB) se distinguen de los binarios (KiB/MiB/GiB/TiB).
- Módulo **Finanzas y compras** con doce herramientas: precio final con descuentos consecutivos e impuesto configurable; precio antes de impuestos; comparación de hasta tres productos; precio por unidad de contenido; margen y markup; incremento/reducción porcentual; cuota y tabla de amortización con abonos extra; comparación de préstamos; interés simple; interés compuesto con aportes; meta de ahorro y comparación de escenarios.
- Desgloses que explican de dónde sale cada total, comparan costos y exponen los supuestos utilizados. Los códigos de moneda son configurables (por ejemplo, COP, USD o EUR), pero no se realiza conversión de divisas ni se consultan cotizaciones externas.
- Las tasas e impuestos son valores introducidos por el usuario; la aplicación no fija obligaciones fiscales, no representa tasas legales o de mercado vigentes ni constituye una oferta de crédito o una promesa de rendimiento. Los modelos de amortización y crecimiento son estimaciones con supuestos explícitos.
- Memoria `MC`, `MR`, `M+`, `M-` y `MS`.
- Historial local de hasta 500 operaciones, búsqueda de texto, filtros por periodo y fecha exacta, modo, etiquetas, favoritos y precisión; orden por fecha, nombre o frecuencia de uso; selección múltiple, asignación de etiquetas, exportación CSV, eliminación y envío a proyectos.
- Favoritos con nombre, descripción opcional, etiquetas, frecuencia de uso, colecciones personalizadas, filtros avanzados, ordenación y acciones múltiples; recuperación de expresiones y registros tipados.
- Plantillas matemáticas con variables: fórmulas parametrizadas, categorías, variables obligatorias/opcionales, valores predeterminados, unidades, duplicación, favoritos propios, enlaces para compartir e historial de ejecuciones recuperable.
- Solucionador: procedimientos aritméticos paso a paso, ecuaciones lineales y cuadráticas de una variable, sistemas lineales 2 × 2, comprobaciones y recuperación del procedimiento desde el historial.
- Modo gráfico: hasta tres funciones en paralelo, intervalos X/Y, autoescala, grados/radianes, zoom, desplazamiento, lectura de coordenadas, tabla de valores, raíces aproximadas, intersecciones y colección de gráficas guardadas.
- Cuadernos de proyectos: secciones, cálculos con instantáneas independientes del historial, notas, importes de referencia, resumen por unidad, escenarios comparables, duplicación, plantillas reutilizables y exportación JSON/CSV.
- Portabilidad: respaldos JSON, exportación CSV/PDF/texto, importación JSON/CSV con vista previa, combinación sin sobrescritura y enlaces compartibles de una sola expresión con consentimiento explícito.
- Preferencias de tema, precisión de presentación, unidad angular y sincronización automática opcional.
- Perfil editable desde Preferencias: nombre, nombre de usuario único y avatar privado; el avatar se muestra en `account-avatar`. La etiqueta de cuenta prioriza usuario, nombre y correo, en ese orden. El archivo de imagen se valida por formato y tamaño, se guarda en el bucket privado `avatars` y se presenta mediante una URL firmada temporal.
- Persistencia local en IndexedDB, con fallback a `localStorage` si IndexedDB no está disponible.
- Cuenta opcional de autenticación personalizada, Edge Functions, sesiones con token de acceso y renovación, recuperación de contraseña mediante Resend y datos en la nube.
- PWA ligera: recursos estáticos cacheados para abrir la calculadora sin conexión después de la primera carga correcta; el Service Worker actualiza la caché con los módulos gráficos, estadísticos, de proyectos y de organización de biblioteca, transferencia de datos, sincronización multidispositivo de v1.11.0 y el centro de privacidad «Mis datos» de v1.13.0.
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
├── models/         calculadora, conversiones, finanzas, plantillas, solucionador, gráficas, estadística, proyectos/cuadernos, historial, preferencias y usuario
├── repositories/   persistencia local
├── services/       motores matemático, de conversiones, financiero, gráfico y estadístico; proyectos; DataTransferService; solucionador; API, autenticación, perfiles y sincronización
├── utils/          formato, identificadores y escape de texto
├── views/          renderizado del DOM, incluida la visualización Canvas 2D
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
    └── cloud-data/       historial, favoritos, análisis, proyectos y preferencias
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
- El proyecto Supabase `pelanbadatwmwsutssjh` se verificó `ACTIVE_HEALTHY` el 19 de diciembre de 2026, con 24 migraciones registradas. Edge Functions activas: `profile` v2, `login` v7, `account-security` v9, `session` v5, `register` v9 y `cloud-data` v21, entre las nueve funciones del proyecto. La publicación de esta versión del frontend en GitHub Pages es independiente y aún no se ha realizado.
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

El proyecto incluye `supabase/config.toml`, las seis migraciones base y dos migraciones incrementales para los registros de conversiones y finanzas. Se eliminaron de este paquete tres archivos históricos duplicados que habrían aparecido como migraciones pendientes y podían intentar recrear objetos ya existentes. En la raíz del proyecto:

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
6. `20261207064318_account_email_change_and_password.sql`: incorpora el flujo seguro de cambio de correo y contraseña.
7. `20261213181125_conversion_history_metadata.sql`: añade `record_type` y `metadata` al historial para sincronizar conversiones sin alterar las filas antiguas.
8. `20261214012109_finance_history_metadata.sql` y 9. `20261214012151_finance_history_metadata.sql`: amplían el discriminador para admitir `finance` y conservan el índice por usuario, tipo y fecha. Son dos entradas remotas con el mismo SQL idempotente; ambas están aplicadas y versionadas localmente para mantener la lista sincronizada.
10. `20261214013439_math_templates_and_template_history.sql`: crea la tabla privada `math_templates` y permite `record_type = 'template'` para guardar ejecuciones en el historial.
11. `20261214013755_math_templates_angle_mode.sql`: conserva la selección DEG/RAD de cada plantilla.
12. `20261214015158_solution_history_metadata.sql`: permite guardar procedimientos paso a paso con `record_type = 'solution'`.
13. `20261214021139_graph_mode_saved_graphs.sql`: amplía el historial con `graph` y crea la colección privada de gráficas guardadas.
14. `20261214022021_saved_graph_angle_mode.sql`: guarda el modo angular `DEG`/`RAD` por gráfica.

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

Las funciones modificadas para el perfil integral ya se desplegaron en el proyecto remoto y se verificaron como activas: `profile` v2, `login` v7 y `account-security` v9. No es necesario repetir el despliegue para utilizar esta versión. Si modificas esos fuentes y vuelves a desplegarlos con Supabase CLI, conserva `verify_jwt = false` conforme a `supabase/config.toml` y publica cada función por separado:

```bash
supabase functions deploy profile --no-verify-jwt
supabase functions deploy login --no-verify-jwt
supabase functions deploy account-security --no-verify-jwt
supabase functions list
```

No despliegues desde una copia antigua de `supabase/functions`; utiliza siempre los archivos de esta versión y revisa primero la migración pendiente.

El `config.toml` establece `verify_jwt = false` para estas funciones porque **no utilizan JWT de Supabase Auth**. El handler verifica la publishable key de la aplicación, limita métodos/orígenes y valida el token opaco propio en `X-Session-Token` para las rutas protegidas. No cambies esa configuración sin implementar primero otro mecanismo de autenticación compatible.

## 11. Autenticación propia y sesiones

La aplicación no utiliza `supabase.auth.*`, `auth.users` ni la autenticación nativa de Supabase.

- El registro y el login procesan credenciales en Edge Functions.
- Las contraseñas se almacenan con Argon2id (hash PHC, salt aleatorio, 19.456 KiB de memoria, 2 iteraciones y paralelismo 1).
- Se emiten tokens de acceso y renovación aleatorios de 256 bits. PostgreSQL guarda solo sus hashes SHA-256.
- El token de acceso dura 15 minutos; el refresh token se renueva al utilizarse y su vigencia máxima de inactividad es de 24 horas para sesiones temporales o 30 días para sesiones recordadas.
- Logout revoca la sesión. Restablecer la contraseña consume un token de un solo uso y revoca las sesiones existentes. Cambiar la contraseña exige la contraseña actual, conserva la sesión utilizada y revoca las demás.
- El rate limiting se realiza en PostgreSQL por ruta, dirección de red y sujeto con ventanas atómicas.

### Límite de almacenamiento de sesión en GitHub Pages

GitHub Pages y `*.supabase.co` son sitios de distinto origen. Esta entrega no depende de cookies `HttpOnly` cross-site, porque su disponibilidad se ve afectada por políticas de cookies de terceros y las restricciones del navegador. El frontend conserva el token de acceso y el refresh token en `sessionStorage` (solo en la pestaña/origen) y, si el navegador lo bloquea, mantiene la sesión en memoria hasta cerrar o recargar la pestaña.

`sessionStorage` **no es inmune a XSS**: un script ejecutado en el mismo origen podría leerlo. La CSP del documento reduce algunas superficies (scripts solo desde el mismo origen, sin `unsafe-inline` ni `unsafe-eval`), el contenido se inserta escapado y no se usan CDN, pero ninguna de estas medidas promete protección absoluta. El alojamiento GitHub Pages no permite configurar todos los encabezados HTTP del servidor; la CSP aquí se declara mediante meta y algunas directivas solo se pueden aplicar como encabezados.

## 12. Sincronización de datos

Los cálculos, conversiones, resultados de Finanzas y compras, plantillas, ejecuciones y procedimientos del solucionador se guardan localmente por defecto. Las migraciones de plantillas, solucionador, modo gráfico, estadística y cuadernos están aplicadas y `cloud-data` v21 está desplegada; el backend sincroniza operaciones, conversiones, finanzas, ejecuciones de plantillas, procedimientos, gráficas, análisis estadísticos y proyectos con sus plantillas, notas, secciones, escenarios e instantáneas autónomas. La sincronización sigue siendo opcional y requiere iniciar sesión y activar la opción correspondiente. Para sincronizar:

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


## Perfil, seguridad y acceso (v1.16.0)

- **Información personal:** nombre y apellido separados, nombre de usuario único, avatar en bucket privado, biografía de hasta 240 caracteres, cargo, empresa, URL web/social, teléfono con código de país, país/ciudad/dirección, zona horaria e idioma preferido. El ID de cuenta y el correo principal se muestran como solo lectura.
- **Avatar:** JPEG, PNG y WebP, recorte centrado con zoom, validación del formato real en servidor, tamaño máximo de 1,4 MB, ruta aislada por usuario y URL firmada temporal.
- **Correo:** el correo no se sobrescribe desde el perfil. La solicitud requiere contraseña actual y el cambio solo se aplica al consumir el enlace de confirmación de un solo uso enviado mediante Resend.
- **Contraseña:** requiere la contraseña actual, valida la nueva y conserva la sesión que ejecuta la operación mientras revoca las demás.
- **TOTP:** enrolamiento compatible con aplicaciones autenticadoras estándar (secreto aleatorio, URI `otpauth`, ventana de 30 segundos, HMAC-SHA1 conforme al estándar), prueba obligatoria antes de activar y diez códigos de respaldo de un solo uso almacenados solo como hashes. Los secretos se cifran con AES-GCM en el servidor. El inicio de sesión con contraseña o código por correo solicita el segundo factor antes de crear la sesión.
- **Sesiones:** lista hasta 50 sesiones activas con navegador, sistema operativo, tipo de dispositivo, última actividad y país aproximado cuando lo informa el proxy. Se pueden revocar sesiones individuales o todas las demás. Las sesiones anteriores a la captura de User-Agent pueden mostrar datos no disponibles.
- **Notificaciones:** se guardan preferencias separadas por canal (correo, push y SMS) y categoría (seguridad, actividad y novedades). Las notificaciones críticas de seguridad no se pueden desactivar. Guardar una preferencia no significa que exista un servicio push/SMS o automatización de correo habilitado.
- **Tema y formularios:** tema claro/oscuro/automático, contador de biografía, medidor de fortaleza, diálogos propios para cambios sin guardar y confirmaciones de seguridad.
- **Arranque y páginas legales:** la pantalla de carga cubre la restauración de sesión y obtención inicial del perfil/datos; Términos y Privacidad adoptan el tema de la aplicación y sus enlaces vuelven al historial previo o reconstruyen la ventana de cuenta como alternativa.

`profile` v2, `login` v7 y `account-security` v9 están activas con `verify_jwt = false` porque la aplicación conserva autenticación personalizada; las funciones validan la sesión propia a través de `X-Session-Token`. `session` v5, `register` v9 y `cloud-data` v21 siguen activas. Las tablas personales, preferencias de notificación, sesiones y factores TOTP tienen RLS activo, con lectura denegada a `anon` y `authenticated` y acceso solo para `service_role` desde las funciones.

**Límites de esta entrega:** no hay proveedor SMS ni push configurado; por tanto el teléfono no se marca como verificado y esos canales no generan entregas. Passkeys no está habilitado. El idioma elegido ajusta formatos regionales compatibles, pero la interfaz no está traducida íntegramente. Debe conservarse estable la clave `APP_TOTP_ENCRYPTION_KEY` (mínimo 32 caracteres) si se define; si no, el backend puede derivarla de la clave secreta del proyecto disponible en el entorno de Edge Functions. No se inspeccionó el valor de los secretos ni se realizó una prueba de envío o una prueba E2E desde navegador con cuenta real.

## 14. Centro de datos y privacidad personal (v1.13.0)

La sección **Mis datos** separa lo que permanece en este dispositivo de lo que ya está guardado en la cuenta. El inventario remoto incluye perfil y recuentos de historial, favoritos, colecciones, proyectos/cuadernos, plantillas, gráficas, análisis, preferencias, eventos de sincronización y archivos privados del perfil. En modo invitado muestra los registros locales y permite exportar una copia local.

- **Copia completa:** descarga un archivo JSON que combina datos sincronizados de la cuenta, avatar(es) recuperados del bucket privado y el estado/borradores locales del dispositivo actual. Los datos de otros dispositivos solo aparecen cuando ya están sincronizados. Se excluyen `password_hash`, sesiones, tokens de recuperación/cambio de correo y claves del servidor.
- **Eliminar historial:** borra el historial remoto y local sin eliminar favoritos, colecciones, proyectos ni plantillas.
- **Eliminar favoritos seleccionados:** elimina únicamente los favoritos marcados y actualiza las referencias en las colecciones para evitar elementos huérfanos; el historial de operaciones permanece.
- **Borrar datos locales:** cierra la sesión del dispositivo y elimina solo el almacén IndexedDB y la clave local propios de Calculadora. No ejecuta `localStorage.clear()` ni borra los datos de la cuenta remota.
- **Desactivar sincronización:** conserva los datos en la nube. La preferencia se guarda en cuenta y dispositivo; `cloud-data` v21 también rechaza en servidor cualquier sincronización de dispositivos con estado local desactualizado (`SYNC_DISABLED`). La reactivación se hace desde Mis datos o Preferencias.
- **Eliminar cuenta:** operación separada que exige contraseña actual, límite de intentos y escribir exactamente `ELIMINAR MI CUENTA`. El backend borra los archivos del bucket privado, revoca las sesiones y elimina la fila de `app_users`; las 12 relaciones verificadas usan `ON DELETE CASCADE` para eliminar los registros asociados. Es irreversible.

`account-security` v9 realiza las consultas y operaciones bajo la identidad recuperada de `X-Session-Token`, nunca mediante un `user_id` confiado al navegador. No se utiliza Supabase Auth.

### Registro de procesos en PowerShell

`npm run verify` informa con marcas de tiempo las etapas de sintaxis, pruebas y build, el archivo que se comprueba, la duración de cada proceso, errores, trazas y resumen. `npm run dev` registra peticiones HTTP, códigos 4xx/5xx, errores de lectura/servidor y excepciones del proceso. En desarrollo local, los errores JavaScript no controlados, rechazos de promesas y fallos de arranque capturados por la aplicación se envían al endpoint temporal `127.0.0.1` y se muestran en esa misma terminal; no se configura telemetría hacia un servidor remoto ni se envían errores desde GitHub Pages. Los errores que una función captura y resuelve sin registrarlos no se convierten automáticamente en fallos de terminal; sus mensajes siguen disponibles en la interfaz y en el flujo de verificación correspondiente.

También se eliminó el segundo caret superpuesto bajo la flecha del selector `template-category-filter`.

## 15. Pruebas

### Comprobaciones ejecutables

```bash
npm run check
npm test
npm run build
```

La verificación de v1.16.0 se ejecutó con `npm run verify`: sintaxis de 95 archivos JavaScript, 192 selectores/contratos HTML, **258 pruebas aprobadas** y compilación estática generada en `dist/`. Esto valida sintaxis, contratos y pruebas automatizadas; no sustituye una prueba E2E de navegador con una cuenta real.

La suite `tests/unit/data-transfer.test.js` y `data-transfer-ui.test.js` verifica los respaldos JSON, CSV, PDF y texto, la protección frente a fórmulas CSV, los límites/validaciones de importación, preferencias permitidas y enlaces aislados de una sola expresión. La suite `tests/unit/engine.test.js` comprueba aritmética/precedencia, decimales, semántica de porcentajes, funciones científicas y ángulos, constantes/multiplicación implícita, factorial/módulo, errores de dominio y extremos. `tests/unit/unit-conversion.test.js` verifica las diez categorías, factores, temperatura, precisión, almacenamiento decimal/binario, validación e intercambio exacto de unidades. `tests/unit/finance.test.js` cubre descuentos, impuestos, comparación de precios, margen, variaciones porcentuales, préstamos, amortización, intereses y metas de ahorro. `tests/unit/math-solver.test.js` y `tests/unit/solver-ui.test.js` verifican procedimientos aritméticos y algebraicos. `tests/unit/graph.test.js`, `tests/unit/graph-ui.test.js` y `tests/unit/cloud-graph-sync.test.js` verifican muestreo, raíces cruzadas y tangenciales, intersecciones, ángulos, navegación, historial y sincronización de gráficas. Las suites de proyectos (`project-model`, `project-ui`, `cloud-project-sync`), estadística, transferencia de datos, historial/favoritos, plantillas, perfiles y contratos Supabase comprueban además el modelo de cuadernos, duplicación, plantillas, escenarios, exportación, validación de instantáneas y permisos por cuenta. `tests/database/security-smoke.sql` es una comprobación manual de RLS y privilegios para ejecutar después de aplicar las migraciones en una base de pruebas.

### Estado remoto verificado — 14 de diciembre de 2026 (America/Bogota)

El proyecto Supabase `pelanbadatwmwsutssjh` está `ACTIVE_HEALTHY` sobre PostgreSQL 17 y tiene 24 migraciones aplicadas. `calculation_history` admite `calculation`, `conversion`, `finance`, `template`, `solution` y `graph`; existen las colecciones privadas de plantillas, gráficas, análisis, proyectos, favoritos y eventos de sincronización. Las Edge Functions relevantes están activas en `cloud-data` v21, `profile` v2, `account-security` v9, `register` v9, `login` v7 y `session` v5. La nueva migración de perfil crea los datos personales, las preferencias de notificación y las tablas privadas de TOTP/desafíos; RLS está activo y `anon`/`authenticated` no tienen permisos de lectura sobre ellas. `calculation_history.updated_at` permite detectar modificaciones locales frente a la línea base remota; la selección de módulos evita enviar o sobrescribir módulos excluidos. La función `cloud-data` valida hasta 200 plantillas matemáticas, 100 gráficas, 100 análisis y 100 proyectos/plantillas de proyecto; limita cada proyecto a 20 secciones, 100 elementos y 20 escenarios, además de preservar instantáneas autónomas de los cálculos.

Las nueve funciones mantienen `verify_jwt=false` de forma intencionada porque utilizan autenticación propia, no Supabase Auth. Las Edge Functions comprueban la clave pública, las rutas privadas verifican la sesión personalizada y los permisos directos de `anon` y `authenticated` sobre el historial siguen denegados. La publishable key del frontend coincide con la clave pública habilitada del proyecto. La configuración externa de Resend no se pudo verificar y el frontend no se publicó en GitHub Pages durante esta entrega.

El preflight CORS mantiene `OPTIONS` sin cuerpo con estado `204`. Los orígenes locales admitidos son `localhost`, `127.0.0.0/8` y `::1` por HTTP en cualquier puerto; el origen de GitHub Pages es exacto.

La consulta de issues de Supabase no devolvió advertencias ni problemas críticos. Permanecen avisos informativos de RLS habilitado sin políticas (intencional con permisos de tabla cerrados) e índices no usados (esperables antes de que haya tráfico). La consulta SQL confirmó que `anon` y `authenticated` no tienen `SELECT` sobre el historial y que `service_role` conserva los permisos de backend.

Las migraciones de plantillas, solucionador, modo gráfico, estadística, proyectos, biblioteca, sincronización offline y perfil integral, las restricciones, RLS y permisos de la base de datos y los despliegues de `cloud-data` v21, `profile` v2, `login` v7, `account-security` v9 y `register` v9 se verificaron directamente mediante Supabase. No se ejecutó una invocación HTTP autenticada de extremo a extremo con una sesión real de usuario en esta tarea, por lo que la sincronización de proyectos nuevos requiere esa última comprobación desde una cuenta iniciada; no se afirma que se haya completado una sincronización real desde el navegador. La presencia y validez de `RESEND_API_KEY` y `MAIL_FROM` sigue pendiente de comprobación en Supabase Secrets.
## 16. Solución de problemas

**La calculadora no abre o los módulos fallan:** usa un servidor HTTP local (`npm run dev`); no abras `index.html` con `file://`.

**Las funciones responden `ORIGIN_NOT_ALLOWED`:** los orígenes admitidos incluyen `https://deividd11.github.io` y los servidores locales en `localhost`, `127.0.0.0/8` y `::1` por HTTP en cualquier puerto; para un dominio propio, añade su origen exacto en `APP_ALLOWED_ORIGINS` (sin ruta ni barra final). No se admiten otros subdominios `github.io` automáticamente.

**Las funciones responden `APPLICATION_KEY_INVALID`:** confirma que el valor publicado en `src/config/supabase.config.js` coincide con una clave del objeto `SUPABASE_PUBLISHABLE_KEYS` del proyecto (o con `SUPABASE_PUBLISHABLE_KEY`/`SUPABASE_ANON_KEY` de un entorno local compatible).

**Las funciones responden `INTERNAL_ERROR`:** revisa Edge Function Logs; verifica que se aplicaron todas las migraciones y que la Edge Function tiene acceso a `SUPABASE_URL` y a `SUPABASE_SECRET_KEYS.default` o a una clave privilegiada backend compatible.

**No llega un correo de recuperación o confirmación de cambio de correo:** comprueba que `RESEND_API_KEY` y `MAIL_FROM` estén configurados en Supabase Secrets y que el remitente pertenezca a un dominio verificado en Resend. `APP_PUBLIC_URL` es opcional y por defecto apunta a `https://deividd11.github.io/Calculadora/`. Sin las credenciales o con un rechazo de Resend, no se simula el envío y se elimina el token temporal. El cambio de correo devuelve un error claro para que el usuario sepa que no se envió.

**GitHub Pages muestra 404 o faltan recursos:** comprueba que Pages use GitHub Actions, que `dist/` sea el artefacto y que el sitio se publique desde la rama/URL correcta. No cambies las rutas relativas por `/src/...` si la app está alojada bajo el subdirectorio de un repositorio.

## 17. Seguridad y límites conocidos

- Nunca se incluye `service_role`, una secret key, contraseña PostgreSQL ni secretos Resend en el frontend.
- No se usa Supabase Auth. El sistema de identidad personalizado requiere mantener y auditar su propio ciclo de vida.
- La publishable key identifica la aplicación, no autentica al usuario.
- Las Edge Functions usan una clave privilegiada que omite RLS; la función debe comprobar siempre identidad, propiedad y autorización antes de cualquier operación.
- Las contraseñas no se recuperan ni se guardan en texto plano. Los tokens de sesión/reset se guardan en DB como hashes.
- CORS restringe orígenes de navegador, pero no es autenticación ni bloquea clientes externos; por eso se valida también `apikey`, sesión y rate limit.
- El motor decimal exacto no convierte todas las funciones científicas a precisión arbitraria; las trascendentes usan IEEE-754. En Finanzas y compras, los cálculos de precios/descuentos utilizan racionales; las proyecciones de préstamos, interés compuesto y metas emplean aritmética de punto flotante con redondeo monetario a dos decimales y se presentan como estimaciones.
- No se implementan verificación inicial del correo durante el registro, perfiles múltiples por usuario ni sincronización Realtime. La cuenta sí permite solicitar el cambio de correo mediante contraseña actual y confirmación del nuevo correo, y eliminar la cuenta tras confirmación destructiva y contraseña actual. Los enlaces de expresiones son compartición voluntaria mediante URL y no son privados frente a quien reciba el enlace.
- Historial local máximo 500; la nube admite hasta 500 registros de historial, 500 favoritos, 200 plantillas y 100 gráficas guardadas por cuenta en esta versión.
- El graficador numérico utiliza hasta 801 muestras por función y admite tres funciones; la detección de raíces e intersecciones es aproximada y puede no detectar raíces muy estrechas, asíntotas o singularidades fuera de la malla de muestreo.

## 18. Estructura completa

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
│   ├── models/{CalculatorModel.js,ConversionModel.js,FinanceModel.js,MathTemplateModel.js,SolverModel.js,GraphModel.js,ExpressionModel.js,HistoryModel.js,PreferencesModel.js,UserModel.js}
│   ├── repositories/LocalRepository.js
│   ├── services/{ApiService.js,AuthenticationService.js,CalculatorEngine.js,CloudSyncService.js,FinanceService.js,MathTemplateService.js,MathSolverService.js,GraphService.js,ProfileService.js,UnitConversionService.js}
│   ├── styles/{calculator.css,conversions.css,finances.css,templates.css,projects.css,transfer.css,privacy.css,auth.css,legal.css,layout.css,main.css,records.css,reset.css,responsive.css,variables.css}
│   ├── utils/format.js
│   └── views/{CalculatorView.js,FinanceView.js,MathTemplateView.js,SolverView.js,GraphView.js}
├── supabase/
│   ├── config.toml
│   ├── functions/
│   │   ├── deno.json
│   │   ├── _shared/{auth.ts,cors.ts,crypto.ts,database.ts,email.ts,http.ts,security.ts,sessions.ts,totp.ts}
│   │   └── {account-security,cloud-data,login,logout,password-recovery,password-reset,profile,register,session}/index.ts
│   └── migrations/{20261206063741_initial_schema.sql,20261206063743_security_and_functions.sql,20261206063745_indexes_and_constraints.sql,20261206064147_restrict_rls_auto_enable_execution.sql,20261207055433_user_profiles_and_private_avatars.sql,20261207064318_account_email_change_and_password.sql,20261213181125_conversion_history_metadata.sql,20261214012109_finance_history_metadata.sql,20261214012151_finance_history_metadata.sql,20261214013439_math_templates_and_template_history.sql}
├── terms.html / privacy-policy.html
├── sw.js
├── tests/
│   ├── database/security-smoke.sql
│   └── unit/{engine.test.js,data-transfer.test.js,data-transfer-ui.test.js,unit-conversion.test.js,finance.test.js,finance-ui.test.js,math-template.test.js,supabase-contract.test.js}
└── dist/ (generado y verificado por npm run build)
```

## 19. Licencia

Este proyecto se distribuye bajo la licencia MIT. Consulta `LICENSE`.


## Experiencia sin conexión y sincronización multidispositivo (v1.11.0)

La calculadora continúa guardando operaciones y recursos en el repositorio local; la nueva versión agrega transparencia y control sobre la sincronización existente. El centro de sincronización muestra la última sincronización, cambios locales pendientes, conteos locales/remotos por módulo, conflictos y hasta 50 eventos recientes de los dispositivos asociados a la cuenta. Se puede reintentar manualmente y elegir por separado Historial, Favoritos y colecciones, Proyectos, Herramientas guardadas (plantillas, gráficas y análisis) y Preferencias. Los módulos excluidos no se envían ni se reemplazan desde el servidor.

Las modificaciones concurrentes del mismo registro se comparan contra una línea base por dispositivo. Cuando ambas versiones cambiaron, el sistema no aplica «última escritura gana»: muestra ambas versiones y sus fechas, y permite conservar la local, conservar la remota o conservar ambas como registros independientes. Los conflictos permanecen visibles como sincronización parcial hasta su resolución. Los eventos remotos se almacenan en `public.app_sync_events`; los errores y eventos offline se conservan localmente.

La migración `20261214042242_offline_sync_conflicts_and_sync_history` añade `calculation_history.updated_at`, el índice de modificaciones y la tabla de eventos privada. RLS está habilitado, los roles `PUBLIC`, `anon` y `authenticated` no reciben permisos directos, y las operaciones se realizan a través de `cloud-data` v19 tras validar `X-Session-Token`. La versión PWA renueva la caché a `calculadora-static-v21`.

La exportación de historial PDF usa texto WinAnsi escapado y offsets PDF medidos en bytes; CSV mantiene resultados numéricos negativos como números y neutraliza los campos de texto que podrían ser interpretados como fórmulas; TXT contiene resumen y detalle de cada operación.

`npm run verify` ejecuta el análisis de sintaxis/selectores, 258 pruebas unitarias y la compilación estática de v1.16.0. No se realizó una invocación HTTP autenticada de extremo a extremo con una cuenta real en navegador; por tanto, esa comprobación queda pendiente. Esta copia tampoco se ha publicado en GitHub Pages.


## Registro y consentimiento legal (v1.13.0)

El registro solicita nombre completo, correo, contraseña y aceptación obligatoria de los Términos de servicio y la Política de privacidad. La contraseña se valida en tiempo real y también se verifica en la Edge Function (`register`); se requiere un mínimo de 10 caracteres, mayúscula, minúscula, número y símbolo. No se duplica el campo de contraseña. El campo honeypot se valida en el servidor y el endpoint conserva el límite de intentos existente.

La aceptación se almacena en `public.app_user_consents` con versión y fecha. La creación del usuario y del consentimiento se realiza mediante `public.register_app_user_with_consent` en una transacción; la función solo se concede a `service_role`, y la tabla mantiene RLS activo sin permisos para `anon` o `authenticated`. La exportación del centro de privacidad incluye estos registros.

Documentos publicados con el proyecto: `terms.html` y `privacy-policy.html`. Son textos informativos iniciales y deben revisarse legalmente antes de presentarlos como asesoría o cumplimiento integral de GDPR/LGPD u otra jurisdicción.


## Navegación y experiencia de escritorio/móvil (v1.17.0)

El lateral se divide en CÁLCULO, ANÁLISIS, ORGANIZACIÓN y CUENTA; los enlaces son elementos `<a>` con URL, `aria-current="page"` y título visible en el modo contraído. Los grupos guardan su estado en `localStorage` y el ancho contraído se persiste por separado. En pantallas de hasta 960 px se usa un drawer con fondo modal y bloqueo/restauración del scroll. La barra superior añade migas de pan, búsqueda `Ctrl/Cmd + K`, acciones rápidas, centro de avisos y menú de usuario. La búsqueda incluye secciones, acciones, historial, favoritos y proyectos locales. La app no tiene multi-tenancy ni organizaciones múltiples; por eso se identifica el espacio personal sin presentar un selector que no tendría opciones reales.

Los enlaces legales permanecen en la misma pestaña. Al regresar se usa el historial de navegación si está disponible y se conserva como alternativa una URL que restaura el modal de cuenta, la vista actual y la pestaña de autenticación. El avatar se puede ampliar y desplazar antes de guardarlo; el recorte final se realiza en un canvas cuadrado. Los estilos usan las variables de tema de la aplicación también durante la pantalla inicial.

`account-security` v9 verifica que la sesión que solicita cerrar las demás siga activa, la excluye expresamente de la actualización, vuelve a comprobar que no se haya revocado y confirma que no queda ninguna otra sesión activa. La interfaz solo presenta éxito si recibe esa confirmación del servidor.


## Header y estados visuales (v1.17.0)

El header utiliza tres zonas: contexto y migas de pan a la izquierda, búsqueda global en el centro y utilidades a la derecha. La marca móvil es un enlace real al inicio y se incluye un enlace para saltar directamente al contenido principal. El encabezado se mantiene sticky, reduce distracción al desplazarse hacia abajo en pantallas pequeñas y vuelve a mostrarse al subir; no se oculta mientras hay un menú desplegable abierto, foco de teclado o drawer lateral activo.

La barra lateral colapsada evita el desbordamiento horizontal; el logotipo, indicador de sesión y estado del espacio quedan centrados. Los estados de sesión local y espacio personal se muestran en rojo cuando no hay una cuenta autenticada y en verde cuando existe una sesión restaurada o iniciada. Los popovers de crear, notificaciones y usuario se anclan al viewport en móviles para no salir por el borde izquierdo. El botón Crear conserva un solo icono, y el indicador del menú de usuario se centra con CSS. Los controles de recordar sesión y aceptación de términos usan superficies y estados de foco acordes con los temas claro y oscuro. El service worker cambia a caché v27 para que los clientes instalados soliciten la nueva interfaz.

La verificación de v1.17.0 se ejecutó con `npm run verify`: sintaxis de 96 archivos JavaScript, 192 selectores/contratos HTML, **265 pruebas aprobadas (0 fallidas)** y compilación estática generada en `dist/`. Esto valida sintaxis, contratos y pruebas automatizadas; no sustituye una prueba visual E2E en todos los dispositivos.


## Footer y navegación legal contextual (v1.19.0)

El pie de página se mantiene intencionadamente compacto porque Calculadora es una aplicación privada de trabajo, no una landing comercial ni una tienda. Incluye identidad y versión, copyright con año dinámico, enlaces a ayuda, Términos, Privacidad y «Mis datos». No se muestran newsletter, redes sociales, carrito, métodos de pago ni un gestor de cookies inexistente. La navegación del footer utiliza enlaces HTML reales y `nav[aria-label="Enlaces del pie de página"]`. Los documentos legales se abren en la misma pestaña y guardan la vista que estaba activa; el modal de cuenta y su pestaña solo se restauran cuando realmente estaban abiertos.

Se elimina el ocultamiento inteligente del header durante el desplazamiento móvil: el header permanece sticky y solo modifica su sombra al desplazarse. Así se evita el movimiento de traslación que podía producir un pequeño salto visual. En el sidebar contraído, el logotipo permanece centrado y el control de expansión se recoloca sin empujar la marca hacia el borde. El service worker usa `calculadora-static-v29` e incluye el CSS del footer para que se invaliden los estilos antiguos.

La verificación de v1.19.0 se ejecutó con `npm run verify`: sintaxis de 97 archivos JavaScript, 192 selectores/contratos HTML, **270 pruebas aprobadas (0 fallidas)** y compilación estática generada en `dist/`. La inspección automatizada no sustituye una prueba visual E2E en todos los dispositivos.


## v1.19.0 — estructura de vistas y estados accesibles

- Se etiquetaron semánticamente las 12 vistas del dashboard y sus títulos principales (`aria-labelledby`), manteniendo un único `h1` por vista.
- Se añadieron estilos reutilizables para estados de carga con skeleton, vacío y error, con soporte para movimiento reducido.
- Los paneles asíncronos de privacidad y sesiones ahora anuncian carga/estado y ofrecen una acción de reintento clara cuando falla la consulta.
- Los popovers del encabezado se cierran al hacer clic fuera o pulsar Escape; solo uno puede permanecer abierto. En móvil comparten un anclaje calculado respecto al header y no se salen del viewport.
- Se corrigió la distribución móvil del centro de búsqueda y las acciones, y se centró el icono de colapsar el sidebar.
- El service worker usa `calculadora-static-v30` e incluye `body.css` en el shell offline.


## v1.20.0 — metadatos web y arranque móvil

- La aplicación (dashboard) declara `noindex, nofollow, noarchive`; sus vistas se tratan como una sola URL canónica. Términos y Política de privacidad tienen títulos, descripciones, canonical, Open Graph y Twitter Cards propios.
- Se incorporó una imagen social PNG de 1200 × 630 y los iconos PWA PNG de 180, 192 y 512 px, sin dependencias externas.
- El tema se resuelve antes de cargar la hoja principal; se actualizan `theme-color` y `color-scheme` y se suprimen las transiciones de color hasta completar la restauración de preferencias.
- `main.css`, el módulo de entrada y los recursos de tema reciben prioridad de carga; las solicitudes independientes del perfil y los datos de nube arrancan en paralelo al restaurar una sesión.
- La actividad reciente permanece abierta en escritorio y se presenta como un disclosure compacto en móvil; su estado móvil es recordado por dispositivo.
- Las vistas actualizan el título y la descripción del documento al cambiar de sección; el service worker usa `calculadora-static-v30`.
- `npm run verify` finalizó con 99 archivos JavaScript válidos, 192 selectores/contratos y **286 pruebas aprobadas (0 fallidas)**; el build estático se generó correctamente.

La URL canónica de producción se mantiene en `https://deividd11.github.io/Calculadora/`. El dashboard usa `noindex`; las páginas legales son indexables y mantienen su propia URL canónica.


## v1.21.0 — edición directa, exportación profesional y operaciones seguras

- La navegación a cualquier apartado devuelve el documento al inicio, incluso al volver a seleccionar la vista activa.
- El modal de transferencia bloquea el desplazamiento del documento y restaura la posición original al cerrarse, incluso con Escape.
- La exportación CSV utiliza un esquema de columnas estable y etiquetas españolas consistentes para historial, favoritos, proyectos y registros seleccionados; conserva la protección contra inyección de fórmulas en hojas de cálculo.
- Los documentos PDF incorporan cabecera de marca, jerarquía tipográfica, bandas para registros, separadores y numeración de páginas; el TXT tiene portada textual, metadatos y bloques legibles. JSON sigue siendo el único formato restaurable sin pérdida.
- Las operaciones de exportación/importación, eliminación de datos, gestión de sesiones y sincronización muestran la pantalla de carga global y la retiran también cuando se produce un error.
- La expresión matemática se puede editar directamente en escritorio y móvil. El cursor y la selección se conservan al pulsar las teclas de la calculadora, permitiendo insertar o reemplazar partes intermedias.
- El panel de sincronización separa visualmente las notas de sus acciones. El service worker renueva la caché a `calculadora-static-v31`.
- `npm run verify` valida sintaxis, estructura, contratos, pruebas y compilación estática antes de empaquetar.


## v1.22.0 — operaciones con feedback, edición de expresiones y tema claro refinado

- La selección del historial y del resto de la navegación lleva la vista al inicio; se fuerza el desplazamiento inmediato para que el contenido no quede a mitad de página.
- El modal de transferencia bloquea el scroll del documento mientras está abierto y restaura la posición al cerrarse, incluida la tecla Escape.
- Las exportaciones CSV utilizan un esquema uniforme con campos de historial y proyectos; el PDF tiene identidad visual, cabecera, numeración y mantiene cada registro completo en una sola página; el TXT incluye portada textual, metadatos y bloques de detalle. JSON continúa siendo el formato de respaldo restaurable.
- Las eliminaciones de registros, favoritos, colecciones, plantillas, gráficas, análisis, proyectos y elementos de proyecto muestran la pantalla de operación; también la muestran los procesos de perfil, seguridad, credenciales, recuperación, TOTP, exportación, importación y sincronización manual.
- El campo de expresión admite selección y edición directa en escritorio y móvil. La posición inicial se sitúa al final de la expresión restaurada y la selección se conserva al utilizar el teclado propio.
- El tema claro diferencia con más claridad la superficie principal, las superficies elevadas y el fondo del espacio de trabajo. Se reforzaron líneas, textos secundarios, acentos y sombras; el tema oscuro conserva su paleta.
- El panel de ajustes separa las notas informativas de sus botones de acción. El service worker renueva la caché a `calculadora-static-v32`.
- `npm run verify` valida sintaxis, selectores, contratos, pruebas y compilación estática antes de empaquetar.


## v1.23.0 — navegación centrada, operaciones con feedback y tema claro

- Cualquier selección de navegación devuelve la vista al inicio, incluso al volver a seleccionar el apartado activo.
- El modal de transferencia fija el fondo, bloquea el scroll y restaura la posición al cerrarse, también con Escape.
- CSV de proyectos conserva expresiones, fechas, descripciones y notas por defecto; las opciones de privacidad permiten excluirlas explícitamente. PDF mantiene cada registro con sus detalles, con cabecera de marca, paginación y pie de página; TXT tiene portada y bloques legibles. JSON sigue siendo el único formato restaurable sin pérdida.
- Las acciones destructivas y tareas de duración perceptible muestran la pantalla global de operación y la retiran en `finally`, también cuando ocurre un error.
- La expresión admite edición y selección directa en escritorio y móvil, y conserva el rango al pulsar el teclado propio.
- Se refinó el tema claro con fondos, superficies, divisiones, texto y acentos por capas; `theme-color` está sincronizado entre la app y las páginas legales.
- Se reforzaron las pruebas de scroll lock, selección de expresión, operaciones, contraste y exportación. El service worker renueva la caché a `calculadora-static-v33`.
- `npm run verify` valida sintaxis, estructura, selectores, contratos, pruebas y compilación estática antes de empaquetar.


## v1.24.0 — restauración de sesión y marca móvil

- La restauración de una sesión recordada y la renovación de un access token próximo a caducar ocurren antes de consultar recursos privados. Así se evita la petición inicial sin `X-Session-Token` que generaba un `401` transitorio en el navegador.
- La renovación distingue errores de sesión de otros `401`: un error de contraseña actual u otra validación de negocio ya no dispara una renovación innecesaria. Los refresh tokens expirados se detectan localmente; las fallas de red no borran la sesión.
- Se sincroniza la rotación de tokens entre pestañas cuando el navegador ofrece `BroadcastChannel` y se serializan renovaciones con Web Locks cuando están disponibles. No se persiste en `localStorage` el access token ni el refresh token de sesiones que no eligieron «Recordarme».
- Los estilos del sidebar contraído se limitan a escritorio (desde 961 px). En tablet y móvil el drawer recupera el ancho completo y la marca conserva el nombre, el símbolo y el espaciado sin quedar recortada.
- El service worker renueva la caché a `calculadora-static-v35`.
- El fallo del job `database-backups` mostrado en el registro pertenece a «Nuestro rincón» (`tiqbmuubpbmxqvtkcdhq`), no a Calculadora (`pelanbadatwmwsutssjh`). La copia de Calculadora incluye únicamente el workflow de GitHub Pages; no contiene ni modifica el pipeline de backup ajeno. El job de backup requiere configurar sus variables y credenciales como secretos del Environment `database-backups` en el repositorio correspondiente.
- Verificación local de la versión: **300 pruebas aprobadas**, 101 archivos JavaScript revisados, 192 selectores/contratos HTML y build estático generado correctamente.


## v1.24.1 — sincronización de migración Supabase

- Se incorpora `20261219061306_add_app_login_challenges_user_id_index.sql`, aplicada y verificada en el proyecto remoto. El índice cubre la clave foránea `app_login_challenges.user_id` para tareas de mantenimiento y eliminaciones en cascada.
- Se actualiza `docs/ESTADO-SUPABASE.md` con el inventario de 24 migraciones, el estado real de RLS/permisos, el almacenamiento privado de avatares y el diagnóstico de los dos `401` del endpoint `session`.
- No se cambian políticas RLS ni se abre acceso directo a tablas. La autenticación sigue siendo personalizada; no se activa Supabase Auth ni se cambia `verify_jwt=false`.
- Los dos `401` registrados correspondían a la acción `validate` con un access token ya no válido, y no a la publishable key o al Data API. El cliente renovado comprueba/restaura la sesión antes de consultar datos privados. El servidor debe seguir rechazando sesiones realmente revocadas o expiradas.
- La modificación es aditiva: no elimina registros, no invalida sesiones activas y no requiere volver a desplegar Edge Functions.


## v1.24.2 — saneamiento de integración y validación preventiva

- Se consolida el árbol fuente sin marcadores de conflicto de Git en controladores, pruebas, páginas ni archivos de configuración.
- `npm run check` inspecciona los archivos de código y configuración para detectar marcadores `<<<<<<<`, `=======` y `>>>>>>>` antes de la compilación.
- La comprobación HTML valida que todos los atributos `id` de `index.html` sean únicos, además de verificar los selectores esenciales. Esto evita regresiones como la duplicación de `#expression-input`.
- Se renueva la caché del service worker a `calculadora-static-v37` para que los navegadores soliciten los archivos de esta versión.
- Se mantienen las 24 migraciones versionadas y las Edge Functions existentes. Esta entrega no requiere migraciones nuevas ni cambios en Supabase.
- `npm run verify` ejecuta comprobación de sintaxis e integridad, pruebas unitarias y compilación estática.


## v1.24.3 — limpieza segura de migraciones duplicadas

- Se identificó que el fallo del job de GitHub Actions no era una prueba intermitente: el repositorio contenía dos archivos SQL heredados que no forman parte del historial de migraciones remoto verificado.
- Se incorpora `npm run clean:migration-drift`, que elimina únicamente esos dos archivos si su contenido coincide byte por byte con las migraciones canónicas correspondientes. Si un archivo tiene contenido diferente o falta su referencia canónica, el proceso se detiene sin borrar archivos.
- La limpieza no ejecuta SQL, no modifica PostgreSQL, no cambia Edge Functions y no requiere migraciones nuevas en Supabase.
- La prueba de contrato conserva la lista exacta de las 24 migraciones verificadas; se agregan pruebas de la limpieza segura y de su protección ante contenido inesperado.
- Se renueva la caché del service worker a `calculadora-static-v37`.
- La ejecución de la limpieza todavía era manual en esta versión; la v1.24.4 la integra en los ciclos npm `precheck` y `pretest`.


## v1.24.4 — limpieza automática y segura de migraciones heredadas

- El fallo de CI se debía a dos migraciones heredadas que permanecían en el repositorio después de extraer un ZIP sobre una carpeta existente. Las copias antiguas son idénticas byte por byte a sus migraciones canónicas: `20261213120000_conversion_history_metadata.sql` y `20261213190000_finance_history_metadata.sql`.
- Los ciclos npm `precheck` y `pretest` ejecutan `scripts/clean-migration-drift.mjs` antes de la comprobación y de las pruebas. Así, tanto GitHub Actions como la ejecución local eliminan únicamente esos archivos cuando coinciden exactamente con su migración canónica.
- Si alguna copia tiene contenido distinto o falta su referencia canónica, la limpieza se detiene antes de borrar candidatos; requiere revisión manual. No ejecuta SQL, no modifica Supabase y no toca otras migraciones.
- Se añade una prueba de contrato que garantiza que los ciclos `precheck` y `pretest` permanezcan conectados al limpiador seguro.
- Se actualiza la caché del service worker a `calculadora-static-v38` y la versión visible a `v1.24.4`.
- El conjunto canónico permanece en 24 migraciones; no hay cambios de base de datos ni despliegues de Edge Functions.
