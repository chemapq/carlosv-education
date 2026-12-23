// ============================================================
// Capa de datos — Carlos V Education
// Postgres (lib/pg.ts): DATABASE_URL en producción, PGlite en desarrollo y tests.
// Los llamadores (route handlers) importan estas funciones.
// ============================================================

import { randomUUID } from "crypto";
import { query } from "./pg";

export type Role = "student" | "docente" | "admin" | "superadmin" | "grupo"; // docente: valida la fase 2 en /docente · grupo: cuenta del gestor de grupos

export type IdVerification = {
  doc?: string | null; // foto del documento de identidad (dataURL JPEG)
  photo?: string | null; // selfie de referencia (dataURL JPEG)
  name?: string; // titular declarado (= cuenta)
  at?: string; // fecha de la verificación
};

export type UserProfile = {
  objective?: string; // turista | pce | cert_prof | vivir_trabajar | negocios | cultura
  depth?: "soft" | "standard" | "deep";
  sector?: string;
  text?: string;
  idVerification?: IdVerification; // última verificación de identidad (DNI + selfie), aunque no se complete el examen
  // Datos que exige Zoho CRM (Last_Name, Pais_actual, Date_of_Birth)
  lastName?: string;
  country?: string;
  birthDate?: string; // YYYY-MM-DD
  fromAgency?: boolean; // respuesta en el alta a "¿vienes con un grupo o agencia?"
  groupReason?: string; // summer | school | uni | erasmus | other
  arrivalPlanned?: boolean | null; // «¿Tienes prevista tu llegada a España?» (informe 23/10)
  arrivalDate?: string; // fecha estimada, AAAA-MM-DD
  fase2At?: string; // última vez que entregó la expresión escrita y oral (ISO)
};

export type ProctorEvidence = {
  verified?: boolean; // identidad confirmada con cámara antes del examen
  name?: string; // nombre declarado (= titular de la cuenta)
  photo?: string | null; // foto de identidad de referencia / selfie (dataURL JPEG reducido)
  doc?: string | null; // foto del documento de identidad capturada al inicio (dataURL JPEG)
  checks?: number; // controles de presencia realizados durante el examen
  biometric?: boolean; // se realizó cotejo facial (rostro contra foto de referencia)
  matches?: number; // controles en los que el rostro coincidió con la referencia
  mismatches?: number; // controles con rostro que NO coincidió
  similarity?: number | null; // similitud media 0–100 de los controles con rostro
};

export type TestResult = {
  level?: string;
  grammarPercent?: number;
  pronunciation?: number | null;
  type?: "adaptive" | "cert"; // modo de evaluación
  proctor?: ProctorEvidence; // evidencia de verificación de identidad (solo certificación)
  at?: string;
};

export type User = {
  id: string;
  email: string;
  name?: string;
  phone?: string;
  lang?: string;
  role: Role;
  salt: string;
  hash: string;
  consent: boolean;
  profile?: UserProfile;
  result?: TestResult; // último test (compatibilidad)
  results?: TestResult[]; // historial de tests aplicados (avance)
  createdAt: string;
};

export type ServiceItem = { id: string; name: string; price: number; desc?: string; active: boolean };

export type Config = {
  currency: string;
  certificatePrice: number;
  services: ServiceItem[];
  params: Record<string, string | number | boolean>;
};

export const DEFAULT_CONFIG: Config = {
  currency: "EUR",
  certificatePrice: 9.9,
  services: [
    { id: "cert", name: "Certificado de nivel MCER", price: 9.9, active: true },
    { id: "curso-online", name: "Curso de español online (mensual)", price: 120, active: true },
    { id: "plan-llegada", name: "Asesoría · Plan de llegada a España", price: 250, active: true },
    { id: "pce", name: "Preparación PCE / acceso a universidad", price: 480, active: true },
    { id: "cert-prof", name: "Certificado de profesionalidad", price: 600, active: true },
    { id: "homologacion", name: "Acompañamiento de homologación", price: 350, active: true },
  ],
  params: { ivaPct: 21, validezDias: 30, matricula: 50 },
};


// ============================================================
// Usuarios
// ============================================================
type PgRow = Record<string, unknown>;

// Columnas Postgres (snake_case) ↔ tipo User (camelCase). Solo created_at difiere.
function rowToUser(r: PgRow): User {
  const { created_at, ...rest } = r;
  const c = created_at as Date | string | undefined;
  return { ...(rest as Omit<User, "createdAt">), createdAt: c instanceof Date ? c.toISOString() : (c ?? "") };
}

const COLS = ["email", "name", "phone", "lang", "role", "salt", "hash", "consent", "profile", "result", "results"] as const;
const JSONB = new Set(["profile", "result", "results"]);
const val = (k: string, v: unknown) => (JSONB.has(k) ? (v === undefined ? null : JSON.stringify(v)) : v);
const cast = (k: string, i: number) => (JSONB.has(k) ? `$${i}::jsonb` : `$${i}`);

export async function getUserByEmail(email: string): Promise<User | null> {
  const rows = await query(`select * from users where email = $1 limit 1`, [email.trim().toLowerCase()]);
  return rows[0] ? rowToUser(rows[0]) : null;
}

export async function getUserById(id: string): Promise<User | null> {
  const rows = await query(`select * from users where id = $1 limit 1`, [id]);
  return rows[0] ? rowToUser(rows[0]) : null;
}

export async function listUsers(): Promise<User[]> {
  return (await query(`select * from users order by created_at desc`)).map(rowToUser);
}

export async function createUser(u: Omit<User, "id" | "createdAt">): Promise<User> {
  const data: Record<string, unknown> = { ...u, email: u.email.trim().toLowerCase() };
  const cols = COLS.filter((k) => data[k] !== undefined);
  try {
    const rows = await query(
      `insert into users (id, ${cols.join(", ")}) values ($1, ${cols.map((k, i) => cast(k, i + 2)).join(", ")}) returning *`,
      [randomUUID(), ...cols.map((k) => val(k, data[k]))]
    );
    return rowToUser(rows[0]);
  } catch (e) {
    if ((e as { code?: string }).code === "23505") throw new Error("email_exists"); // unique violation
    throw e;
  }
}

export async function updateUser(id: string, patch: Partial<User>): Promise<User | null> {
  // id y email no se cambian
  const cols = COLS.filter((k) => k !== "email" && patch[k] !== undefined);
  if (!cols.length) return getUserById(id);
  const rows = await query(
    `update users set ${cols.map((k, i) => `${k} = ${cast(k, i + 2)}`).join(", ")} where id = $1 returning *`,
    [id, ...cols.map((k) => val(k, patch[k]))]
  );
  return rows[0] ? rowToUser(rows[0]) : null;
}

export async function deleteUser(id: string): Promise<boolean> {
  return (await query(`delete from users where id = $1 returning id`, [id])).length > 0;
}

// ============================================================
// Configuración (fila única)
// ============================================================
export async function getConfig(): Promise<Config> {
  const rows = await query<{ data: Config }>(`select data from config where id = 'singleton'`);
  if (rows[0]) return { ...DEFAULT_CONFIG, ...rows[0].data };
  await setConfig(DEFAULT_CONFIG); // sembrar la primera vez
  return DEFAULT_CONFIG;
}

export async function setConfig(config: Config): Promise<Config> {
  await query(`insert into config (id, data) values ('singleton', $1::jsonb) on conflict (id) do update set data = excluded.data`, [
    JSON.stringify(config),
  ]);
  return config;
}

// Sembrar cuenta superadmin la primera vez (idempotente)
export async function ensureSuperadmin(makeCreds: () => { salt: string; hash: string }): Promise<{ created: boolean; email: string }> {
  const email = (process.env.SUPERADMIN_EMAIL || "super@carlosv.education").trim().toLowerCase();
  if ((await query(`select 1 from users where role = 'superadmin' limit 1`)).length) return { created: false, email };
  const { salt, hash } = makeCreds();
  const rows = await query(
    `insert into users (id, email, name, role, salt, hash, consent) values ($1, $2, 'Superadmin', 'superadmin', $3, $4, true)
     on conflict (email) do nothing returning id`,
    [randomUUID(), email, salt, hash]
  );
  return { created: rows.length > 0, email };
}

// ============================================================
// Evaluaciones (histórico que importa Zoho) y canal comercial (lo marca Zoho)
// ============================================================
export type Evaluacion = {
  email?: string | null;
  idZoho?: string | null; // entrada A: ID de la ficha de Zoho, sin datos personales
  nivel: string;
  tipo: "clasico" | "adaptativo" | "certificacion" | "final"; // final = comprensión + expresión (lib/nivelFinal.ts)
  verificado: boolean;
  idioma?: string;
  detalle?: Record<string, unknown>;
};

// Nivel MCER limpio ("b1+" → "B1"); null si no lo es.
export function nivelMcer(level?: string): string | null {
  const m = /^[ABC][12]/i.exec((level || "").trim());
  return m ? m[0].toUpperCase() : null;
}

export async function registrarEvaluacion(e: Evaluacion): Promise<void> {
  const nivel = nivelMcer(e.nivel);
  const email = e.email?.trim().toLowerCase() || null;
  const idZoho = idZohoValido(e.idZoho) ? e.idZoho : null;
  if (!nivel || (!email && !idZoho)) return;
  // El test adaptativo va a Zoho como fila del subformulario del test de nivel (lib/zohoTest.ts).
  await query(`insert into evaluaciones (email, id_zoho, idioma, nivel, tipo, verificado, detalle, zoho_pendiente) values ($1, $2, $3, $4, $5, $6, $7::jsonb, $8)`, [
    email,
    idZoho,
    e.idioma || "Español",
    nivel,
    e.tipo,
    e.verificado,
    e.detalle ? JSON.stringify(e.detalle) : null,
    e.tipo === "adaptativo",
  ]);
}

/** ID de ficha de Zoho tal como llega en el enlace (?id=): alfanumérico, sin datos personales. */
export function idZohoValido(v: unknown): v is string {
  return typeof v === "string" && /^[A-Za-z0-9_.-]{1,64}$/.test(v);
}

export const MOTIVOS_GRUPO = ["summer", "school", "uni", "erasmus", "other"] as const;

/** ¿Se le puede vender? false solo si Zoho lo ha marcado como B2B (grupo). */
export async function esComercial(email: string): Promise<boolean> {
  const rows = await query<{ canal: string }>(`select canal from crm_canal where email = $1`, [email.trim().toLowerCase()]);
  return rows[0]?.canal !== "B2B";
}
