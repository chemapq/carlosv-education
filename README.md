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

## Zoho (`/api/v1`, contrato en `/api/v1/openapi.json`)

Arquitectura acordada por Leo con Paco (técnico de Zoho de Carlos V) el 1/10/2026: **Zoho consulta nuestra API a demanda; la app no escribe en Zoho.**

- `GET /api/v1/alumnos?desde=` — alumnos (con cuenta o solo lead) nuevos o con cambios, con su último nivel.
- `GET /api/v1/alumnos/{email}` — ficha con todo el histórico de niveles.
- `GET /api/v1/evaluaciones?desde=` — cada test terminado: idioma, nivel, fecha, tipo y si se hizo con sesión (`verificado`).
- `PUT /api/v1/alumnos/{email}/canal` — Zoho marca B2B (viene con un grupo, `ID_presupuesto_grupo`): la web deja de ofrecerle cursos y pago (`/recomendacion` y `checkout-curso`).

Autenticación: `Authorization: Bearer <ZOHO_API_KEY>`. Las fotos del proctoring nunca salen por la API.
