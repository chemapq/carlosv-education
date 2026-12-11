// ============================================================
// Gestor de grupos — esquema (Postgres ≥ 13, idempotente).
// Va aparte del esquema del evaluador: solo se aplica la primera vez que se usa el gestor,
// y el gestor solo funciona con GRUPOS_ACTIVO=1 (QA). Producción no crea estas tablas.
// Decisiones provisionales de Carlos V: docs/GESTOR_GRUPOS.md.
// ============================================================

import { query } from "../pg";

const SQL = `
-- Programa = el viaje de un colegio (identificador propio; id_zoho cuando Zoho lo cree, decisión 1).
create table if not exists g_programas (
  id             uuid primary key default gen_random_uuid(),
  codigo         text unique not null,           -- para la landing pública /programa/<codigo>
  nombre         text not null,
  colegio        text not null,
  destino        text not null default 'España',
  fecha_inicio   date,
  fecha_fin      date,
  cierre_altas   date,                           -- hasta cuándo se dan de alta o baja participantes (decisión 2)
  descripcion    text,
  recomendaciones text,
  alojamiento    text,                           -- solo en la zona privada y si info_publicada (decisión 9)
  info_publicada boolean not null default false,
  landing_publica boolean not null default false,
  estado         text not null default 'borrador' check (estado in ('borrador','abierto','cerrado','archivado')),
  id_zoho        text,
  archivado_at   timestamptz,
  created_at     timestamptz not null default now()
);

-- Documentos que pide cada programa (decisión 4: configurables; valida CVE).
create table if not exists g_requisitos (
  id           serial primary key,
  programa_id  uuid not null references g_programas(id) on delete cascade,
  nombre       text not null,
  descripcion  text,
  obligatorio  boolean not null default true,
  fecha_limite date,
  orden        integer not null default 0
);

-- Plazos de pago por participante (decisión 7: pagos parciales por plazos).
create table if not exists g_plazos (
  id          serial primary key,
  programa_id uuid not null references g_programas(id) on delete cascade,
  concepto    text not null,
  importe     numeric(10,2) not null check (importe > 0),
  vence       date
);

-- Personas con acceso: profesor, directivo, participante y familia (CVE entra con su cuenta de admin).
-- Acceso por enlace personal: se guarda solo el hash del token (decisiones 3 y 8).
create table if not exists g_personas (
  id              uuid primary key default gen_random_uuid(),
  programa_id     uuid not null references g_programas(id) on delete cascade,
  rol             text not null check (rol in ('profesor','directivo','participante','familia')),
  nombre          text not null,
  email           text,
  menor           boolean not null default false,
  participante_id uuid references g_personas(id) on delete cascade, -- la familia apunta a su participante
  token_hash      text unique,
  activo          boolean not null default true,
  ultimo_acceso   timestamptz,
  created_at      timestamptz not null default now()
);
create index if not exists g_personas_programa_idx on g_personas (programa_id);

-- Cuentas (4/12): cada persona puede ir unida a una cuenta de users (rol 'grupo'); su papel en el viaje es g_personas.rol.
-- Alumnos y familias se registran con la clave de inscripción del programa; profesores y directivos los da de alta CVE.
alter table g_personas add column if not exists user_id uuid references users(id) on delete set null;
create index if not exists g_personas_user_idx on g_personas (user_id);
alter table g_programas add column if not exists clave_alta text unique;

-- API para Zoho (/api/v1/grupos): importación incremental con ?desde= (6/12).
alter table g_programas add column if not exists updated_at timestamptz not null default now();
alter table g_personas add column if not exists updated_at timestamptz not null default now();

-- Escritura en Zoho CRM (lib/grupos/zoho.ts, 10/12/2026).
-- Programa ↔ presupuesto de grupo (Quotes): id_zoho es el ID del registro; zoho_presupuesto, su «ID presupuesto»
-- (el número que ve el comercial y que va en ID_presupuesto_grupo de cada Persona).
alter table g_programas add column if not exists zoho_presupuesto bigint;
-- Cada persona del viaje ↔ su Persona (Contacts) en Zoho. zoho_estado: lo último que se reflejó ('alta' o 'baja').
alter table g_personas add column if not exists id_zoho text;
alter table g_personas add column if not exists zoho_estado text;
-- Cada cobro del gestor ↔ su registro en Cobros (no se duplica al reintentar).
-- La fila se apunta ANTES de crear el cobro en Zoho, con id_zoho vacío («enviando»), y se completa después.
-- Una fila sin id_zoho = el envío se cortó a medias: antes de crear otro, se busca en Zoho (lib/grupos/zoho.ts).
create table if not exists g_zoho_cobros (
  pago_id    text primary key,
  id_zoho    text,
  created_at timestamptz not null default now()
);
alter table g_zoho_cobros alter column id_zoho drop not null;
-- Cola de envíos a Zoho: solo «qué» enviar (tipo + id); los datos se leen al enviar, así nunca se manda
-- algo viejo y no guarda datos personales. Uno pendiente por elemento.
create table if not exists g_zoho_cola (
  id           serial primary key,
  tipo         text not null check (tipo in ('programa', 'persona', 'pago')),
  ref          text not null,
  estado       text not null default 'pendiente' check (estado in ('pendiente', 'fallido')),
  intentos     integer not null default 0,
  ultimo_error text,
  proximo      timestamptz not null default now(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create unique index if not exists g_zoho_cola_ref_idx on g_zoho_cola (tipo, ref) where estado = 'pendiente';
create index if not exists g_zoho_cola_proximo_idx on g_zoho_cola (proximo) where estado = 'pendiente';

-- Ficheros subidos para cada requisito (se guardan en GRUPOS_DIR, no en la base).
create table if not exists g_documentos (
  id              uuid primary key default gen_random_uuid(),
  participante_id uuid not null references g_personas(id) on delete cascade,
  requisito_id    integer not null references g_requisitos(id) on delete cascade,
  fichero         text not null,
  nombre_original text,
  mime            text not null,
  bytes           integer not null,
  estado          text not null default 'subido' check (estado in ('subido','validado','rechazado')),
  nota            text,
  subido_por      uuid,
  revisado_por    text,
  created_at      timestamptz not null default now(),
  revisado_at     timestamptz
);
create index if not exists g_documentos_part_idx on g_documentos (participante_id);

-- Salud (datos especialmente protegidos): solo con consentimiento; en menores, de la familia (anexo de salud).
create table if not exists g_salud (
  participante_id uuid primary key references g_personas(id) on delete cascade,
  alergias        text,
  medicacion      text,
  dieta           text,
  observaciones   text,
  consentimiento  boolean not null default false,
  consentido_por  uuid,
  updated_at      timestamptz not null default now()
);

-- Agenda del viaje (zona privada; se ve cuando CVE la publica).
create table if not exists g_agenda (
  id          serial primary key,
  programa_id uuid not null references g_programas(id) on delete cascade,
  fecha       date not null,
  hora        text,
  titulo      text not null,
  detalle     text,
  publicado   boolean not null default true
);

-- Avisos dentro de la app y registro de comunicaciones (decisión 12: sin correo en el MVP).
create table if not exists g_avisos (
  id          serial primary key,
  programa_id uuid not null references g_programas(id) on delete cascade,
  autor       text not null,
  para        text not null default 'todos' check (para in ('todos','profesores','participantes')),
  texto       text not null,
  created_at  timestamptz not null default now()
);
`;

let listo: Promise<void> | null = null;
/** Crea las tablas del gestor la primera vez (por proceso). Sentencia a sentencia: PGlite no admite varias en query(). */
export function asegurarEsquema(): Promise<void> {
  if (!listo)
    listo = (async () => {
      for (const s of SQL.split(/;\s*\n/)) if (s.replace(/--[^\n]*/g, "").trim()) await query(s);
    })().catch((e) => ((listo = null), Promise.reject(e)));
  return listo;
}

/** Solo tests: volver a aplicar el esquema tras cambiar de base. */
export function reiniciarEsquema() {
  listo = null;
}
