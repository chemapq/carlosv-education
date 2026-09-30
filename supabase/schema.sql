-- ============================================================
-- Carlos V Education — esquema de persistencia durable (Supabase / Postgres)
-- ============================================================
-- Ejecutar UNA vez en el SQL Editor del proyecto Supabase (o vía CLI).
-- Es idempotente (create ... if not exists): se puede reejecutar sin daño.
--
-- Arquitectura de acceso: la app tiene su PROPIA autenticación (scrypt salt+hash
-- + cookie de sesión firmada), NO usa Supabase Auth. Todo el acceso a datos ocurre
-- en route handlers de servidor con el SERVICE ROLE KEY, que BYPASSA RLS.
-- Por eso activamos RLS SIN políticas: con la anon/publishable key nada es
-- accesible (defensa en profundidad); solo el servidor (service role) lee/escribe.
-- El service role key es secreto: va únicamente en variables de entorno del
-- servidor (Vercel / .env.local), nunca con prefijo NEXT_PUBLIC_.
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- Usuarios ----------
create table if not exists public.users (
  id         uuid primary key default gen_random_uuid(),
  email      text unique not null,
  name       text,
  phone      text,
  lang       text,
  role       text not null default 'student',   -- student | admin | superadmin
  salt       text not null,
  hash       text not null,
  consent    boolean not null default false,
  profile    jsonb,        -- UserProfile { objective, depth, sector, text }
  result     jsonb,        -- último TestResult (compatibilidad)
  results    jsonb,        -- historial TestResult[] (incluye evidencia de proctoring)
  created_at timestamptz not null default now()
);
create index if not exists users_email_idx on public.users (email);
create index if not exists users_role_idx  on public.users (role);

-- ---------- Configuración (fila única) ----------
create table if not exists public.config (
  id   text primary key,   -- siempre 'singleton'
  data jsonb not null      -- Config { currency, certificatePrice, services[], params }
);

-- ---------- Leads (captación desde la evaluación) ----------
-- Nota: "grammarPercent" va entrecomillado para conservar la mayúscula y
-- coincidir con la clave JSON que envía /api/leads (PostgREST distingue mayúsculas).
create table if not exists public.leads (
  id               uuid primary key default gen_random_uuid(),
  name             text,
  email            text,
  phone            text,
  level            text,
  "grammarPercent" numeric,
  pronunciation    numeric,
  goals            jsonb,
  lang             text,
  stage            text,   -- start | result
  ts               timestamptz not null default now()
);
create index if not exists leads_email_idx on public.leads (email);
create index if not exists leads_ts_idx     on public.leads (ts desc);

-- ---------- Test adaptativo (Fase A) — intentos para calibración Fase B ----------
-- Cada fila = un intento completo del test adaptativo con su traza de respuestas.
-- Sirve para recalibrar la dificultad a priori de los ítems con datos reales (IRT).
create table if not exists public.adaptive_runs (
  id           uuid primary key default gen_random_uuid(),
  email        text,
  objective    text,
  global_level text,
  avg_theta    numeric,
  skills       jsonb,   -- [{ skill, theta, level, count, correct }]
  responses    jsonb,   -- [{ id, skill, b, correct }] traza ítem a ítem
  created_at   timestamptz not null default now()
);
create index if not exists adaptive_runs_email_idx on public.adaptive_runs (email);
create index if not exists adaptive_runs_ts_idx     on public.adaptive_runs (created_at desc);

-- ---------- RLS: activado sin políticas (solo service role) ----------
alter table public.users         enable row level security;
alter table public.config        enable row level security;
alter table public.leads         enable row level security;
alter table public.adaptive_runs enable row level security;
-- (Sin CREATE POLICY: la anon/publishable key no puede leer ni escribir.
--  El service role usado por el servidor bypassa RLS y opera con normalidad.)
