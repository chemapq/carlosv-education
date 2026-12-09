# Carlos V Education · Evaluador de nivel de español

Cliente: Carlos V Education. Construido por Rodrigo Poblete (Awakelab), cedido a Awakelab el 29/9/2026.
Next.js 16 + Postgres + Stripe + Claude. Se monta en la instancia AWS de Awakelab (antes, Vercel de Rodrigo).
Plan de trabajo y decisiones: [docs/PLAN.md](docs/PLAN.md).

```bash
npm ci
npm run dev    # http://localhost:3018 — sin DATABASE_URL usa PGlite (Postgres embebido) en .data/pg
npm test       # capa de datos y API v1 contra Postgres en memoria
```

## Variables de entorno (en el servidor, nunca en el repo)

| Variable | Para qué | Obligatoria en producción |
| --- | --- | --- |
| `DATABASE_URL` | Postgres de la red de Awakelab (esquema en `lib/schema.ts`, se aplica solo) | Sí (o `PGLITE_DIR` en QA) |
| `PGLITE_DIR` | Base embebida en esa carpeta (QA, hasta tener el Postgres) | No |
| `AUTH_SECRET` | Firma de la cookie de sesión | Sí (sin ella el login falla) |
| `SUPERADMIN_PASSWORD` | Contraseña del superadmin al sembrarlo | Sí (sin ella no se siembra) |
| `ZOHO_API_KEY` | Clave con la que Zoho llama a `/api/v1` | Sí (sin ella la API está cerrada) |
| `STRIPE_SECRET_KEY` | Pago del certificado y reserva de cursos | Para cobrar |
| `ANTHROPIC_API_KEY` | Orientación y corrección abierta | Para la IA |
| `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_ENV` | Pago con PayPal (`live` en producción; si no, sandbox) | Para cobrar |
| `RETENCION_DIAS` | Borrado de datos personales de la entrada B (30 por defecto) | No |
| `AUDIO_DIR`, `AUDIO_RETENCION_DIAS` | Grabaciones de la fase 2 (por defecto `/datos/audios`, 7 días) | No |
| `ELEVENLABS_API_KEY` | Voz de Cristina (cuenta de ElevenLabs de Awakelab); sin ella, la voz del navegador | No |
| `VOZ_DIR` | Caché de los MP3 de Cristina (por defecto `/datos/voz`) | No |

## Voz de Cristina (y de Fer)

Lo que la web lee en voz alta (test de nivel, `/evaluacion` y Orientación, en los 13 idiomas) suena con una voz de ElevenLabs que elige el alumno: Mujer, Cristina, la misma de OpositaFijo y hosts-jev (voz, modelo y ajustes de `opositafijo/voz.mjs`), u Hombre, Fer (`Tm8bVnJtlhPQUOb8KzSd`, el Tadeo de hosts-jev), con los mismos ajustes. Las dos leen todos los idiomas: no hay voces nativas por idioma. La elección se guarda en el navegador (`cve_voz`). Todo lo que suena se puede pausar y seguir.

- El navegador pide `GET /api/voz/{huella}`: la huella es el SHA-256 de la voz y la frase (`lib/vozFrases.ts`) y el texto no sale del navegador.
- El servidor solo locuta frases fijas de la web: guiones del banco (también los aprobados en `/docente`), preguntas, instrucciones y la entrevista de Orientación (`lib/vozPermitidos.ts`). Una huella que no es de esas da 404 y no llega a ElevenLabs. Nada de lo que escribe o dice el alumno va a ElevenLabs: lo que ha dicho él se repite con la voz del navegador.
- Cada frase se locuta una vez por voz y queda en `VOZ_DIR`. Son 314 frases y 22.746 caracteres por voz (unos 45.500 con las dos): es lo más que se puede gastar, una vez.
- Sin clave, con ElevenLabs caído o con más de 4 locuciones nuevas a la vez, la página sigue con la voz del navegador.
- La clave se pone con `scripts/configurar-voz-carlosv.sh` del proyecto "Servidor AWS" (la copia dentro del servidor desde hosts-jev, que usa las dos voces, sin mostrarla, y comprueba que las dos responden).

## Zoho (`/api/v1`, contrato en `/api/v1/openapi.json`)

Arquitectura acordada por Leo con Paco (técnico de Zoho de Carlos V) el 1/10/2026: **Zoho consulta nuestra API a demanda; la app no escribe en Zoho.**

- `GET /api/v1/alumnos?desde=` — alumnos (con cuenta o solo lead) nuevos o con cambios, con su último nivel.
- `GET /api/v1/alumnos/{email}` — ficha con todo el histórico de niveles.
- `GET /api/v1/evaluaciones?desde=` — cada test terminado: idioma, nivel, fecha, tipo y si se hizo con sesión (`verificado`).
- `PUT /api/v1/alumnos/{email}/canal` — Zoho marca B2B (viene con un grupo, `ID_presupuesto_grupo`): la web deja de ofrecerle cursos y pago (`/recomendacion` y `checkout-curso`).

Autenticación: `Authorization: Bearer <ZOHO_API_KEY>`. Las fotos del proctoring nunca salen por la API.

## Informe del 23/10 (Carlos V)

- Test: banco de Carlos V en `lib/bancoCV.ts` (60 de gramática, 3 lecturas y 3 audios, con preguntas abiertas), etiqueta de nivel en cada pregunta, velocidad del audio 0,85x–1,1x, distintivo y aviso legal.
- Fase 2 en `/produccion`: tareas escritas y orales por tramo, grabación de 1 a 3 minutos, pre-corrección con las rúbricas de Carlos V (`lib/correccion.ts`) y validación docente en `/docente` (rol `docente`, lo crea el superadmin en `/admin`).
- Audios para Zoho: `GET /api/v1/audios`, `GET /api/v1/audios/{id}` y `DELETE` para confirmar; sin confirmar se borran a los 7 días.
- Banco asistido por IA: `/docente` → Banco de preguntas; solo lo aprobado entra en el test (`/api/banco`).
- Formulario: nacionalidad, llegada prevista a España, consentimiento de voz e IA; QR del aula con `utm_*` en `/admin`; botón de soporte técnico (`/api/v1/soporte`).

