# Carlos V Education · Evaluador de nivel de español

Cliente: Carlos V Education. Construido por Rodrigo Poblete (Awakelab), cedido a Awakelab el 29/9/2026.
Next.js 16 + Postgres + Stripe + Claude. Se despliega como app de Node, sin Docker, con Nginx delante: [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md).
Plan de trabajo y decisiones: [docs/PLAN.md](docs/PLAN.md).

```bash
npm ci
npm run dev    # http://localhost:3018 — sin DATABASE_URL usa PGlite (Postgres embebido) en .data/pg
npm test       # capa de datos y API v1 contra Postgres en memoria
```

## Variables de entorno (en el servidor, nunca en el repo)

En el servidor van en `.env.local` (permisos 600). Plantilla: [`.env.example`](.env.example).

| Variable | Para qué | Obligatoria en producción |
| --- | --- | --- |
| `DATABASE_URL` | Postgres de la red de Awakelab (esquema en `lib/schema.ts`, se aplica solo) | Sí (o `PGLITE_DIR` en QA) |
| `PGLITE_DIR` | Base embebida en esa carpeta (QA, sin Postgres) | Sí, si no hay `DATABASE_URL` |
| `AUTH_SECRET` | Firma de la cookie de sesión | Sí (sin ella el login falla) |
| `SUPERADMIN_PASSWORD` | Contraseña del superadmin al sembrarlo | Sí (sin ella no se siembra) |
| `ZOHO_API_KEY` | Clave con la que Zoho llama a `/api/v1` | Sí (sin ella la API está cerrada) |
| `STRIPE_SECRET_KEY` | Pago del certificado y reserva de cursos | Para cobrar |
| `ANTHROPIC_API_KEY` | Orientación y corrección abierta | Para la IA |
| `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_ENV` | Pago con PayPal (`live` en producción; si no, sandbox) | Para cobrar |
| `RETENCION_DIAS` | Borrado de datos personales de la entrada B (30 por defecto) | No |
| `AUDIO_DIR`, `AUDIO_RETENCION_DIAS` | Grabaciones de la fase 2 (por defecto junto a la base de PGlite o en `.data/audios`, 365 días: un curso) | No |
| `ELEVENLABS_API_KEY` | Voz de Cristina (cuenta de ElevenLabs de Awakelab); sin ella, la voz del navegador | No |
| `VOZ_DIR` | Caché de los MP3 de Cristina (por defecto junto a la base de PGlite o en `.data/voz`) | No |
| `ZOHO_CRM_CLIENT_ID`, `ZOHO_CRM_CLIENT_SECRET`, `ZOHO_CRM_REFRESH_TOKEN` | Escribir en el Zoho CRM de Carlos V desde el evaluador (`lib/zoho.ts`). Sin ellas no se escribe nada. El refresh token se genera con `node scripts/zoho-refresh-token.mjs` | Para sincronizar |
| `URL_PUBLICA` | Dominio público con `https://` (enlaces de grupos, vuelta de Stripe y PayPal) | Sí |
| `SUPERADMIN_EMAIL` | Email del superadmin (por defecto `super@carlosv.education`) | No |
| `GRUPOS_ACTIVO`, `GRUPOS_DIR` | `1` activa el gestor de grupos; carpeta de sus documentos (por defecto junto a la base de PGlite o en `.data/grupos`). También hace falta para el enlace de grupo del test (`?grupo=`) | Para el enlace de grupo |
| `NEXT_PUBLIC_GESTOR_GRUPOS` | `1` **al compilar** enseña las pantallas del gestor de grupos (`/admin/grupos`, `/grupos`, `/programa`). Sin ella están ocultas y redirigen; hoy no se pone en ningún servidor | No |
| `MAP_ACTIVO`, `MAP_API_KEY`, `MAP_EMPRESA_ID`, `MAP_TAXONOMY_ID`, `MAP_BASE_URL` | Conexión con MAP (Mindcolab); `MAP_ACTIVO=1` para activarla | No |
| `CVE_CLAUDE_MODEL`, `CVE_GRADER_MODEL`, `MODELO_VOZ`, `ELEVEN_URL` | Cambiar los modelos de IA y de voz | No |
| `ZOHO_CRM_ACCOUNTS_URL`, `ZOHO_CRM_API_URL`, `ZOHO_CRM_VERSION` | Región y versión (por defecto `https://accounts.zoho.eu`, `https://www.zohoapis.eu`, `v8`) | No |

## Voz de Cristina (y de Fer)

Lo que la web lee en voz alta (test de nivel, `/evaluacion` y Orientación, en los 13 idiomas) suena con una voz de ElevenLabs que elige el alumno: Mujer, Cristina, la misma de OpositaFijo y hosts-jev (voz, modelo y ajustes de `opositafijo/voz.mjs`), u Hombre, Fer (`Tm8bVnJtlhPQUOb8KzSd`, el Tadeo de hosts-jev), con los mismos ajustes. Las dos leen todos los idiomas: no hay voces nativas por idioma. La elección se guarda en el navegador (`cve_voz`). Todo lo que suena se puede pausar y seguir.

- El navegador pide `GET /api/voz/{huella}`: la huella es el SHA-256 de la voz y la frase (`lib/vozFrases.ts`) y el texto no sale del navegador.
- El servidor solo locuta frases fijas de la web: guiones del banco (también los aprobados en `/docente`), preguntas, instrucciones y la entrevista de Orientación (`lib/vozPermitidos.ts`). Una huella que no es de esas da 404 y no llega a ElevenLabs. Nada de lo que escribe o dice el alumno va a ElevenLabs: lo que ha dicho él se repite con la voz del navegador.
- Cada frase se locuta una vez por voz y queda en `VOZ_DIR`. Son 314 frases y 22.746 caracteres por voz (unos 45.500 con las dos): es lo más que se puede gastar, una vez.
- Sin clave, con ElevenLabs caído o con más de 4 locuciones nuevas a la vez, la página sigue con la voz del navegador.
- La clave se pone con `scripts/configurar-voz-carlosv.sh` del proyecto "Servidor AWS" (la copia dentro del servidor desde hosts-jev, que usa las dos voces, sin mostrarla, y comprueba que las dos responden).

## Zoho (`/api/v1`, contrato en `/api/v1/openapi.json`)

Arquitectura acordada por Leo con Paco (técnico de Zoho de Carlos V) el 1/10/2026: Zoho consulta nuestra API a demanda. Zoho nunca llegó a implementar esa importación; desde el 9/12/2026 **la app también escribe en Zoho** (ver «Escritura en Zoho desde el evaluador»).

- `GET /api/v1/alumnos?desde=` — alumnos (con cuenta o solo lead) nuevos o con cambios, con su último nivel.
- `GET /api/v1/alumnos/{email}` — ficha con todo el histórico de niveles.
- `GET /api/v1/evaluaciones?desde=` — cada test terminado: idioma, nivel, fecha, tipo y si se hizo con sesión (`verificado`).
- `PUT /api/v1/alumnos/{email}/canal` — Zoho marca B2B (viene con un grupo, `ID_presupuesto_grupo`): la web deja de ofrecerle cursos y pago (`/recomendacion` y `checkout-curso`).

Autenticación: `Authorization: Bearer <ZOHO_API_KEY>`. Las fotos del proctoring nunca salen por la API.

### Escritura en Zoho desde el evaluador (9/12/2026)

Además de la API de lectura, cuando alguien deja sus datos en el evaluador (`/api/leads`), se registra (`/api/auth/register`) o cambia sus datos de contacto en el perfil (`/api/profile`; guardar el resultado o la orientación no cuenta), `lib/zoho.ts` la busca en Zoho (primero en Personas, luego en Leads), después de responder al alumno.

El email no basta para identificar: un padre puede usar el mismo para varios hijos, y una persona puede venir con un email nuevo. Por eso se busca en cascada. Antes, la ficha que se usó la última vez para ese email (tabla `zoho_fichas`), si encajan nombre y fecha: Zoho tarda en indexar las fichas nuevas y, sin esto, el resultado del test (segundos después del inicio) creaba un segundo lead.

| Paso | Búsqueda | Confirmación | Qué se hace |
| --- | --- | --- | --- |
| 1 | Email (Zoho busca en todos los campos de email, también `Email_personal`) | Mismo nombre de pila y primer apellido (sin tildes ni mayúsculas) y fecha de nacimiento que no se contradiga | **Es la persona**: se completa su ficha (solo los campos vacíos) |
| 1 | Igual, pero encajan varias fichas | — | **Duda** |
| 2 | Teléfono | Nombre o fecha de nacimiento, sin contradecirse | **Duda** |
| 3 | Fecha de nacimiento | Nombre de pila y primer apellido | **Duda** |
| — | Nada encaja | — | Lead nuevo |

- **Es la persona**: solo se rellenan los campos que la ficha tiene vacíos; un dato que ya existe (teléfono, fecha, país…) no se cambia nunca desde la web, porque el email y el nombre no prueban quién es (11/12/2026, petición de Santiago). Corregir un dato que ya está en Zoho lo hace el comercial. Vale también para los cambios del perfil.
- **Duda** (opción B): no se toca ninguna ficha. Se crea un lead nuevo con la etiqueta **«Posible Duplicado»** (una sola para todos: Zoho admite 100 etiquetas de 25 caracteres) y en `Description` una línea por ficha con la que coincide: «Posible duplicado de la Persona 1024… (mismo teléfono)» o «… del Lead …». Un comercial lo revisa y las fusiona (acordado con Carlos V el 14/12/2026).
- **«¿Vienes con un grupo o agencia?» = sí**: el lead nuevo va con `Canal = B2B`; uno que ya existe, solo si lo tenía vacío (Carlos V, 14/12/2026). En la web no cambia: lo que dice el alumno no le quita los cursos ni el pago.
- **Personas**: si tiene `ID_presupuesto_grupo` relleno **y** `Canal` distinto de B2C (o vacío), viene con un grupo y aquí queda como B2B (sin cursos ni pago). Si no, queda como B2C y se le puede enviar información comercial. Si es solo una posible coincidencia con una Persona de grupo, también queda como B2B, por prudencia.

Campos que se escriben (Personas = `Contacts`; nombres leídos del CRM de Carlos V el 9/12/2026):

| Dato del evaluador | Personas | Leads |
| --- | --- | --- |
| Nombre, apellidos, email, teléfono | `First_Name`, `Last_Name`, `Email`, `Phone` | igual |
| Fecha de nacimiento | `Date_of_Birth` | `Fecha_de_nacimiento` |
| Sexo (mujer / hombre / no_indica) | `Sexo` (Femenino / Masculino / Prefiero no decir) | igual |
| País de residencia, nacionalidad | `Pais_actual`, `Nacionalidad` y `Pais_de_origen` (el listado de Carlos V lleva ahí el «país de origen») | igual |
| Aceptó la privacidad y la evaluación con IA y voz (al enviar el resultado del test) | `Aceptacion_T_C` | igual |
| `utm_campaign` | `Nombre_de_Campa_a` | igual |
| Origen (solo al crear el lead) | — | `Lead_Source` = «Evaluador de Nivel» (las Personas que crea el gestor de grupos llevan «App Carlos V Education») |

Solo se envían campos con valor (nunca se borra lo que ya hay en Zoho), y en los desplegables solo valores que Zoho ya tiene (unos 40 países se escriben distinto y se omiten). No se escribe `Acepta_recibir_info_comercial`: ese consentimiento solo lo da la persona y el evaluador no lo pregunta. Si Zoho falla, el alumno no lo nota.

**Resultado del test** (`lib/zohoTest.ts`, 14/12/2026, con el listado de campos de Carlos V «Test de nivel – campos para Zoho»). Cada test es una fila del subformulario del test de nivel de la ficha que eligió la cascada de arriba (o la del enlace `?id=`): `Informacion_Test_de_Nivel` en Leads, `Informacion_academica` en Personas (mismos campos). Siempre `Tipo_de_entrada` = «Test de Nivel» e `Idioma` = «Español»; en Personas, además, `Alumno` = true.

| Momento | Campos de la fila | `Estado_Correccion` |
| --- | --- | --- |
| Test (gramática, lectura, audición) | `Fecha_test_evaluacion`, `Nivel_Gramatica` / `Aciertos_Gramatica`, `Nivel_Lectora` / `Aciertos_Lectora`, `Nivel_Auditiva` / `Aciertos_Auditiva`, `Nota_Intermedia` (0–10, media de las tres), `Nivel_Intermedio_Adjudicado` (nivel provisional) | En curso |
| Fase 2 (`/produccion`), misma fila | `Texto_Expresion_Escrita`, `Nivel_Expresion_Escrita` (con varias tareas, el más bajo), `Nivel_Expresion_Oral`, `Precorreccion_IA` (nivel propuesto, comentario de cada tarea y transcripción), `Enlace_Grabacion_Oral` (`URL_PUBLICA/api/docente/audios/<id>`, pide sesión de profesor) | Pendiente revisión humana |
| Validación del profesor (`/docente`) | `Nivel_idioma_global` (nivel definitivo) y su comentario al final de `Precorreccion_IA` | Completado y validado |

No se rellenan `Profesor_Revisor` (tiene que ser un usuario de Zoho) ni `Area`. Se envía en segundo plano y con reintentos (columnas `zoho_*` de `evaluaciones`): si la ficha todavía no existe (la sincronización está en cola) se espera; si deja de existir, se abandona y queda en el log como `[zoho] test no enviado: revisar a mano`. El test clásico antiguo no se envía.

**Lead convertido en Persona** (p. ej. antes de que valide el profesor). Las reglas de conversión de Carlos V copian las filas a la Persona, pero con otro ID y **sin `Tipo_de_entrada`** (comprobado en el sandbox, 14/12/2026). La app sigue al lead hasta su Persona (`GET Leads/<id>?converted=true` → `$converted_detail.contact`), reconoce allí la fila del test por la fecha, la nota y los aciertos, y la completa (vuelve a poner `Tipo_de_entrada`); si no la encuentra, añade una fila entera. Desde entonces ese email y su test apuntan a la Persona. En el log: `[zoho] lead convertido: el test va a su Persona`.

```sql
select id, email, zoho_pendiente, zoho_intentos, zoho_error, zoho_modulo, zoho_ficha, zoho_fila from evaluaciones where zoho_pendiente or zoho_error is not null;
```

**Usuario de las escrituras.** Zoho firma cada cambio con el usuario que generó el refresh token. Carlos V quiere que sea **Sistemas Carlos V** (`sistemas@carlosveducation.com`, superadmin de su Zoho): el Self Client de producción lo tiene que crear y autorizar esa cuenta (Juan Antonio o Paco).

**Reintentos** (`lib/zohoCola.ts`). Si Zoho no responde (red, caída, límite de peticiones, token), el envío se guarda en la tabla `zoho_pendientes` y se reintenta cada minuto con esperas crecientes: 1, 5, 15 y 30 minutos, y luego cada hora, hasta 24 intentos (~1 día). Si llegan datos nuevos de la misma persona mientras hay algo pendiente, se suman al pendiente (mandan los nuevos), para que un reintento antiguo nunca pise datos recientes. Un dato que Zoho rechaza (HTTP 400) no se reintenta. Lo que no sale queda con `estado = 'fallido'` y en el log como `[zoho] envío abandonado: revisar a mano`. Al enviarse, la fila se borra; la purga diaria (`RETENCION_DIAS`) borra lo que quede.

```sql
select email, estado, intentos, ultimo_error, proximo from zoho_pendientes order by id;
```

**Entornos.** QA usa el **sandbox** de Zoho de Carlos V: `ZOHO_CRM_API_URL=https://sandbox.zohoapis.eu` y un refresh token con acceso al sandbox (el mismo Self Client que producción). Producción usa `https://www.zohoapis.eu`. En el servidor van en `.env.local`, junto al resto de secretos ([docs/DESPLIEGUE.md](docs/DESPLIEGUE.md)).

**Enlace del grupo** (11/12/2026). Cada programa del gestor de grupos tiene su enlace del test de nivel, `/test-adaptativo?grupo=<código del programa>` (se copia en `/admin/grupos/<id>`). Con él no se pregunta si viene con un grupo. El lead nuevo va con `Canal = B2B` y en la descripción el grupo, el colegio y el nº de presupuesto; un lead que ya existe solo recibe `Canal = B2B` si lo tenía vacío, y una Persona no se toca (el enlace no verifica quién es). En la web queda como B2B, con el presupuesto del programa: no se le ofrecen cursos ni pago. En `/api/v1` sale como `grupo_enlace`. Solo vale con el programa abierto o cerrado y con `GRUPOS_ACTIVO=1`; un código que no existe se ignora y el test pregunta como siempre.

**Gestor de grupos.** Escribe en Zoho programas (presupuestos), participantes, familias, bajas y cobros con el mismo cliente: ver [docs/GESTOR_GRUPOS.md](docs/GESTOR_GRUPOS.md#escritura-en-zoho-10122026).

Pendiente de decidir: [preguntas para Carlos V](docs/ZOHO_PREGUNTAS_CARLOS_V.md) y [ajustes en la app para Santiago](docs/ZOHO_PARA_SANTIAGO.md) (países e identificación por email).

## Informe del 23/10 (Carlos V)

- Test: banco de Carlos V en `lib/bancoCV.ts` (60 de gramática, 3 lecturas y 3 audios, con preguntas abiertas), etiqueta de nivel en cada pregunta, velocidad del audio 0,85x–1,1x, distintivo y aviso legal.
- Fase 2 en `/produccion`: tareas escritas y orales por tramo, grabación de 1 a 3 minutos, pre-corrección con las rúbricas de Carlos V (`lib/correccion.ts`) y validación docente en `/docente` (rol `docente`, lo crea el superadmin en `/admin`).
- Audios para Zoho: `GET /api/v1/audios`, `GET /api/v1/audios/{id}` y `DELETE` para confirmar; sin confirmar se borran a los 7 días.
- Banco asistido por IA: `/docente` → Banco de preguntas; solo lo aprobado entra en el test (`/api/banco`).
- Formulario: nacionalidad, llegada prevista a España, consentimiento de voz e IA; QR del aula con `utm_*` en `/admin`; botón de soporte técnico (`/api/v1/soporte`).

