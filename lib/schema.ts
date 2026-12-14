// Esquema de la base (Postgres ≥ 13). Idempotente: lib/pg.ts lo aplica al conectar.
// Acceso solo desde el servidor de la app; Zoho lee por la API (/api/v1), nunca por la base.
export const SCHEMA = `
create table if not exists users (
  id         uuid primary key,
  email      text unique not null,
  name       text,
  phone      text,
  lang       text,
  role       text not null default 'student',   -- student | docente | admin | superadmin | grupo
  salt       text not null,
  hash       text not null,
  consent    boolean not null default false,
  profile    jsonb,        -- objetivo, apellidos, país, fecha de nacimiento, verificación de identidad
  result     jsonb,        -- último resultado (compatibilidad con el front)
  results    jsonb,        -- historial completo del front (incluye evidencia de proctoring)
  created_at timestamptz not null default now()
);
create index if not exists users_role_idx on users (role);

create table if not exists config (
  id   text primary key,   -- siempre 'singleton'
  data jsonb not null
);

-- Captación desde el test sin cuenta (inicio y resultado)
create table if not exists leads (
  id               uuid primary key default gen_random_uuid(),
  name             text,
  last_name        text,
  email            text,
  phone            text,
  country          text,
  birth_date       text,
  level            text,
  "grammarPercent" numeric,
  pronunciation    numeric,
  goals            jsonb,
  lang             text,
  stage            text,   -- start | result
  ts               timestamptz not null default now()
);
create index if not exists leads_email_idx on leads (lower(email));
create index if not exists leads_ts_idx on leads (ts desc);

-- Intentos del test adaptativo con su traza (para calibrar la dificultad de los ítems)
create table if not exists adaptive_runs (
  id           uuid primary key default gen_random_uuid(),
  email        text,
  objective    text,
  global_level text,
  avg_theta    numeric,
  skills       jsonb,
  responses    jsonb,
  created_at   timestamptz not null default now()
);

-- Histórico de niveles: una fila por test terminado. Es lo que Zoho importa.
create table if not exists evaluaciones (
  id          uuid primary key default gen_random_uuid(),
  email       text not null,
  idioma      text not null default 'Español',
  nivel       text not null,              -- A1…C2
  tipo        text not null,              -- clasico | adaptativo | certificacion | final (comprensión + expresión)
  verificado  boolean not null default false, -- true si el test se hizo con sesión iniciada
  detalle     jsonb,                      -- puntuaciones (gramática, pronunciación…)
  created_at  timestamptz not null default now()
);
create index if not exists evaluaciones_email_idx on evaluaciones (lower(email));
create index if not exists evaluaciones_ts_idx on evaluaciones (created_at);

-- Canal comercial que marca Zoho por la API (B2B = viene con un grupo: sin pago ni info comercial)
create table if not exists crm_canal (
  email                text primary key,  -- en minúsculas
  canal                text not null check (canal in ('B2B', 'B2C')),
  id_presupuesto_grupo text,
  updated_at           timestamptz not null default now()
);

-- Diagnóstico profesional con MAP Habilidades (fase 2): CV → habilidades ESCO → brecha frente a la ocupación.
-- El CV no se guarda aquí: solo el job_id de MAP y el resumen que se enseña y que lee Zoho.
create table if not exists map_targets (
  ocupacion  text primary key,   -- clave de lib/ocupaciones.ts
  target_id  integer not null,   -- perfil objetivo creado en MAP
  code       text,               -- ocupación ESCO
  nombre     text,
  created_at timestamptz not null default now()
);
create table if not exists diagnosticos (
  id         uuid primary key default gen_random_uuid(),
  email      text,
  ocupacion  text not null,
  job_id     integer not null,
  estado     text not null default 'pending',  -- pending | running | completed | failed
  resumen    jsonb,                             -- {cobertura, tiene[], faltan[], total, habilidades[]}
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists diagnosticos_email_idx on diagnosticos (lower(email));
-- Extracciones que la persona pidió borrar y MAP no confirmó: hay que pedir la purga a MindColab.
create table if not exists map_purgas (
  job_id     integer primary key,
  motivo     text,
  created_at timestamptz not null default now()
);

-- Acta 20/10: entrada A (enlace desde Zoho con el ID de su ficha) = solo identificador + resultados,
-- sin datos personales. Entrada B (web) = lead con datos y la pregunta de grupo/agencia.
alter table evaluaciones add column if not exists id_zoho text;
alter table evaluaciones alter column email drop not null;
create index if not exists evaluaciones_zoho_idx on evaluaciones (id_zoho);
alter table adaptive_runs add column if not exists id_zoho text;
alter table leads add column if not exists from_agency boolean;
alter table leads add column if not exists group_reason text;
-- Enlace del grupo (11/12/2026): /test-adaptativo?grupo=<codigo del programa del gestor de grupos>.
alter table leads add column if not exists grupo text;

-- Pagos (PayPal, 21/10). Referencia del alumno: ID de Zoho o, si vino por la web, su email.
-- estado: creado (pedido abierto en PayPal) | pagado (capturado, importe comprobado) | error
create table if not exists pagos (
  id         text primary key,                -- ID del pedido en la pasarela
  pasarela   text not null,
  producto   text not null,                   -- certificado_nivel | reserva_curso
  id_zoho    text,
  email      text,
  importe    numeric(10,2) not null,          -- EUR
  estado     text not null default 'creado',
  captura_id text,
  detalle    jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  pagado_at  timestamptz
);
create index if not exists pagos_zoho_idx on pagos (id_zoho);
create index if not exists pagos_email_idx on pagos (email);

-- Informe del 23/10: llegada prevista a España y origen del test (QR del aula, campaña).
alter table leads add column if not exists arrival_planned boolean;
alter table leads add column if not exists arrival_date text;
alter table leads add column if not exists utm jsonb;
alter table leads add column if not exists origin_country text;
-- 12/11: sexo (mujer | hombre | no_indica), para no duplicar alumnos en el CRM.
alter table leads add column if not exists sexo text;

-- Incidencias técnicas del botón de soporte (informe 23/10, 2.4.B): las lee sistemas, no el profesorado.
-- Validación docente de la fase 2 (Zoho ve los cambios en /api/v1/evaluaciones?desde=).
alter table evaluaciones add column if not exists updated_at timestamptz;

-- Banco asistido por IA (lib/bancoIA): propuestas de Claude que Desarrollo Académico aprueba en /docente.
create table if not exists banco_propuestas (
  id           serial primary key,
  nivel        text not null,
  destreza     text not null,                 -- gramatica | lectora | auditiva
  item         jsonb not null,                -- {instr, prompt, context?, text?, guion?, ok?, mal?, accept?, pcic}
  estado       text not null default 'pendiente', -- pendiente | aprobada | descartada
  creado_por   text,
  revisado_por text,
  created_at   timestamptz not null default now(),
  revisado_at  timestamptz
);

-- Grabaciones de la expresión oral (lib/audios): hasta que Zoho las descarga y confirma, como mucho 7 días.
create table if not exists audios (
  id            text primary key,              -- uuid; el fichero es <AUDIO_DIR>/<id>.<ext>
  evaluacion_id uuid,
  tarea         text not null,
  id_zoho       text,
  email         text,
  mime          text not null,
  bytes         integer not null,
  duracion      integer,                      -- segundos
  created_at    timestamptz not null default now()
);
create index if not exists audios_ts_idx on audios (created_at);

-- Envíos a Zoho que fallaron y se reintentan (lib/zohoCola.ts). Lleva datos personales: se borra al
-- enviarse y, si no, a los RETENCION_DIAS (lib/retencion.ts).
create table if not exists zoho_pendientes (
  id           serial primary key,
  email        text not null,               -- en minúsculas; uno por email: los datos nuevos se suman al pendiente
  datos        jsonb not null,               -- DatosEvaluador
  estado       text not null default 'pendiente' check (estado in ('pendiente', 'fallido')),
  intentos     integer not null default 0,
  ultimo_error text,
  proximo      timestamptz not null default now(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create unique index if not exists zoho_pendientes_email_idx on zoho_pendientes (email) where estado = 'pendiente';
create index if not exists zoho_pendientes_proximo_idx on zoho_pendientes (proximo) where estado = 'pendiente';

create table if not exists soporte (
  id         serial primary key,
  email      text,
  id_zoho    text,
  mensaje    text not null,
  pagina     text,
  navegador  text,
  created_at timestamptz not null default now()
);

-- Resultado del test en Zoho (14/12/2026): cada test es una fila del subformulario del test de nivel
-- de la ficha (Leads: Informacion_Test_de_Nivel; Personas: Informacion_academica). La fase 2 y la
-- validación del profesor completan la misma fila. zoho_pendiente = hay algo que enviar (lib/zohoTest.ts).
alter table evaluaciones add column if not exists zoho_pendiente boolean not null default false;
alter table evaluaciones add column if not exists zoho_modulo text;   -- Leads | Contacts
alter table evaluaciones add column if not exists zoho_ficha text;    -- ID de la ficha
alter table evaluaciones add column if not exists zoho_fila text;     -- ID de la fila del subformulario
alter table evaluaciones add column if not exists zoho_base uuid;     -- fase 2: evaluación del test que completa
alter table evaluaciones add column if not exists zoho_intentos integer not null default 0;
alter table evaluaciones add column if not exists zoho_proximo timestamptz not null default now();
alter table evaluaciones add column if not exists zoho_error text;
create index if not exists evaluaciones_zoho_pend_idx on evaluaciones (zoho_proximo) where zoho_pendiente;

-- Ficha de Zoho de cada email, según la última sincronización (lib/zoho.ts): ahí van sus tests.
create table if not exists zoho_fichas (
  email      text primary key,               -- en minúsculas
  modulo     text not null,                  -- Leads | Contacts
  id         text not null,
  updated_at timestamptz not null default now()
);
`;
