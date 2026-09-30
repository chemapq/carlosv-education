# Carlos V Education · Evaluador de nivel de español

Cliente: Carlos V Education. Construido por Rodrigo Poblete (Awakelab), cedido a Awakelab el 29/9/2026.
Next.js 16 + Supabase (eu-west-3) + Stripe + Claude, desplegado en Vercel.

```bash
npm ci
npm run dev          # http://localhost:3018 (sin variables: datos en .data/, Zoho en modo demo)
npm run test:zoho    # reglas de la integración con Zoho
```

## Variables de entorno (Vercel, nunca en el repo)

| Variable | Para qué | Obligatoria en producción |
| --- | --- | --- |
| `AUTH_SECRET` | Firma de la cookie de sesión | Sí (sin ella el login falla) |
| `SUPERADMIN_PASSWORD` | Contraseña del superadmin al sembrarlo | Sí (sin ella no se siembra) |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Persistencia (tablas en `supabase/schema.sql`) | Sí |
| `STRIPE_SECRET_KEY` | Pago del certificado y reserva de cursos | Para cobrar |
| `ANTHROPIC_API_KEY` | Orientación y corrección abierta | Para la IA |
| `ZOHO_CRM_REFRESH_TOKEN`, `ZOHO_CRM_CLIENT_ID`, `ZOHO_CRM_CLIENT_SECRET` | Zoho CRM (Self Client, región EU) | Para Zoho |
| `ZOHO_SUBFORM_LEADS`, `ZOHO_SUBFORM_CONTACTS` | Nombre API de los subformularios si no coincide con el deducido | No |

## Integración con Zoho CRM (`lib/zoho.ts`)

Flujo acordado con Carlos V (documento "Digitalización: Test de Nivel"):

1. Al registrarse o empezar el test: se busca por email en **Personas** (Contacts). Con `ID_presupuesto_grupo` relleno es **B2B**: sin información comercial ni pasarela de pago.
2. Si no es Persona, se busca en **Leads**: si existe se actualizan los datos que dio el usuario (nunca `Canal` ni `Lead_Source`); si no, se crea con `Canal = B2C` y `Lead_Source = Evaluador de Nivel`.
3. Tras cada test se añade una fila al subformulario (`Idioma`, `Nivel_idioma`, `Fecha_test_evaluaci_n`) conservando las demás filas (certificaciones incluidas).

Dónde se engancha: `api/auth/register`, `api/leads` (inicio y resultado sin sesión), `api/profile` (resultado con sesión), `api/adaptive-log` (solo con sesión), `api/agency-check` y `api/checkout-curso` (bloqueo B2B).
Todo se ejecuta con `after()` tras responder: si Zoho falla, el usuario no lo nota y el error queda en los logs de Vercel como `[zoho] ... falló` con el email, para re-sincronizar.
