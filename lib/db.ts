// ============================================================
// Capa de datos — Carlos V Education
// Dos backends con la MISMA interfaz:
//  · Supabase/Postgres (REST/PostgREST con service role) si hay
//    SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY → persistencia DURABLE.
//  · Almacén JSON en fichero (local `.data/` · serverless `/tmp` efímero)
//    como fallback de desarrollo.
// Los llamadores (route handlers) no cambian: importan estas funciones.
// ============================================================

import { promises as fs } from "fs";
import os from "os";
import path from "path";
import { randomUUID } from "crypto";
import { SUPABASE_URL as SB_URL, SUPABASE_SERVICE_ROLE_KEY as SB_KEY } from "./supaenv";

const serverless = !!(process.env.VERCEL || process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME);
const DIR = serverless ? path.join(os.tmpdir(), "cve") : path.join(process.cwd(), ".data");
const FILE = path.join(DIR, "cve-db.json");

export type Role = "student" | "admin" | "superadmin";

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

type DB = { users: User[]; config: Config };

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
// Selección de backend
// ============================================================
export const durableStore = !!(SB_URL && SB_KEY);

// ============================================================
// Backend Supabase (PostgREST). El service role bypassa RLS;
// las tablas tienen RLS activo sin políticas → nada accesible con anon key.
// ============================================================
type PgRow = Record<string, unknown>;

async function sbFetch(pathQuery: string, init: (RequestInit & { prefer?: string }) = {}): Promise<Response> {
  const { prefer, headers, ...rest } = init;
  const h: Record<string, string> = {
    apikey: SB_KEY as string,
    Authorization: `Bearer ${SB_KEY}`,
    "content-type": "application/json",
    ...(headers as Record<string, string> | undefined),
  };
  if (prefer) h["Prefer"] = prefer;
  return fetch(`${SB_URL}/rest/v1/${pathQuery}`, { ...rest, headers: h });
}

async function sbOk(r: Response, ctx: string): Promise<PgRow[]> {
  if (!r.ok) throw new Error(`supabase ${ctx} ${r.status}: ${(await r.text().catch(() => "")).slice(0, 300)}`);
  const txt = await r.text();
  return txt ? (JSON.parse(txt) as PgRow[]) : [];
}

// Mapa columnas Postgres (snake_case) ↔ tipo User (camelCase). Solo created_at difiere.
function rowToUser(r: PgRow): User {
  const { created_at, ...rest } = r as PgRow & { created_at?: string };
  return { ...(rest as unknown as Omit<User, "createdAt">), createdAt: created_at ?? "" };
}
function userToRow(u: Partial<User>): PgRow {
  const { createdAt, ...rest } = u;
  const row: PgRow = { ...rest };
  if (createdAt !== undefined) row.created_at = createdAt;
  return row;
}

const enc = encodeURIComponent;

// ============================================================
// Backend fichero JSON (fallback de desarrollo)
// ============================================================
async function fileRead(): Promise<DB> {
  try {
    const raw = await fs.readFile(FILE, "utf8");
    const db = JSON.parse(raw) as DB;
    if (!db.config) db.config = DEFAULT_CONFIG;
    if (!db.users) db.users = [];
    return db;
  } catch {
    return { users: [], config: DEFAULT_CONFIG };
  }
}

async function fileWrite(db: DB): Promise<void> {
  await fs.mkdir(DIR, { recursive: true });
  await fs.writeFile(FILE, JSON.stringify(db, null, 2), "utf8");
}

// ============================================================
// API pública (dispatch Supabase | fichero)
// ============================================================

// ---------- Usuarios ----------
export async function getUserByEmail(email: string): Promise<User | null> {
  const e = email.trim().toLowerCase();
  if (durableStore) {
    const rows = await sbOk(await sbFetch(`users?email=eq.${enc(e)}&limit=1`), "getUserByEmail");
    return rows[0] ? rowToUser(rows[0]) : null;
  }
  const db = await fileRead();
  return db.users.find((u) => u.email === e) ?? null;
}

export async function getUserById(id: string): Promise<User | null> {
  if (durableStore) {
    const rows = await sbOk(await sbFetch(`users?id=eq.${enc(id)}&limit=1`), "getUserById");
    return rows[0] ? rowToUser(rows[0]) : null;
  }
  const db = await fileRead();
  return db.users.find((u) => u.id === id) ?? null;
}

export async function listUsers(): Promise<User[]> {
  if (durableStore) {
    const rows = await sbOk(await sbFetch(`users?order=created_at.desc`), "listUsers");
    return rows.map(rowToUser);
  }
  const db = await fileRead();
  return db.users.slice().sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export async function createUser(u: Omit<User, "id" | "createdAt">): Promise<User> {
  const email = u.email.trim().toLowerCase();
  if (durableStore) {
    const row = userToRow({ ...u, email, id: randomUUID(), createdAt: new Date().toISOString() });
    const r = await sbFetch(`users`, { method: "POST", body: JSON.stringify(row), prefer: "return=representation" });
    if (r.status === 409) throw new Error("email_exists");
    const rows = await sbOk(r, "createUser");
    return rowToUser(rows[0]);
  }
  const db = await fileRead();
  if (db.users.some((x) => x.email === email)) throw new Error("email_exists");
  const user: User = { ...u, email, id: randomUUID(), createdAt: new Date().toISOString() };
  db.users.push(user);
  await fileWrite(db);
  return user;
}

export async function updateUser(id: string, patch: Partial<User>): Promise<User | null> {
  if (durableStore) {
    // No permitir cambiar id/email (paridad con el store de fichero)
    const { id: _id, email: _email, ...safe } = patch;
    void _id;
    void _email;
    const row = userToRow(safe);
    if (Object.keys(row).length === 0) return getUserById(id); // nada que actualizar
    const r = await sbFetch(`users?id=eq.${enc(id)}`, { method: "PATCH", body: JSON.stringify(row), prefer: "return=representation" });
    const rows = await sbOk(r, "updateUser");
    return rows[0] ? rowToUser(rows[0]) : null;
  }
  const db = await fileRead();
  const i = db.users.findIndex((u) => u.id === id);
  if (i === -1) return null;
  db.users[i] = { ...db.users[i], ...patch, id: db.users[i].id, email: db.users[i].email };
  await fileWrite(db);
  return db.users[i];
}

export async function deleteUser(id: string): Promise<boolean> {
  if (durableStore) {
    const r = await sbFetch(`users?id=eq.${enc(id)}`, { method: "DELETE", prefer: "return=representation" });
    const rows = await sbOk(r, "deleteUser");
    return rows.length > 0;
  }
  const db = await fileRead();
  const before = db.users.length;
  db.users = db.users.filter((u) => u.id !== id);
  if (db.users.length === before) return false;
  await fileWrite(db);
  return true;
}

// ---------- Config ----------
export async function getConfig(): Promise<Config> {
  if (durableStore) {
    const rows = await sbOk(await sbFetch(`config?id=eq.singleton&limit=1`), "getConfig");
    const data = rows[0]?.data as Config | undefined;
    if (data) return { ...DEFAULT_CONFIG, ...data };
    await setConfig(DEFAULT_CONFIG); // sembrar la primera vez
    return DEFAULT_CONFIG;
  }
  const db = await fileRead();
  return db.config;
}

export async function setConfig(config: Config): Promise<Config> {
  if (durableStore) {
    // upsert por PK (id = singleton)
    const r = await sbFetch(`config`, {
      method: "POST",
      body: JSON.stringify({ id: "singleton", data: config }),
      prefer: "resolution=merge-duplicates,return=minimal",
    });
    await sbOk(r, "setConfig");
    return config;
  }
  const db = await fileRead();
  db.config = config;
  await fileWrite(db);
  return config;
}

// Sembrar cuenta superadmin la primera vez (idempotente)
export async function ensureSuperadmin(makeCreds: () => { salt: string; hash: string }): Promise<{ created: boolean; email: string }> {
  const email = (process.env.SUPERADMIN_EMAIL || "super@carlosv.education").trim().toLowerCase();
  if (durableStore) {
    const rows = await sbOk(await sbFetch(`users?role=eq.superadmin&limit=1`), "ensureSuperadmin");
    if (rows.length) return { created: false, email };
    const { salt, hash } = makeCreds();
    const row = userToRow({ id: randomUUID(), email, name: "Superadmin", role: "superadmin", salt, hash, consent: true, createdAt: new Date().toISOString() });
    const r = await sbFetch(`users`, { method: "POST", body: JSON.stringify(row), prefer: "return=minimal" });
    if (r.status === 409) return { created: false, email }; // carrera: otro proceso lo creó
    await sbOk(r, "ensureSuperadmin.insert");
    return { created: true, email };
  }
  const db = await fileRead();
  if (db.users.some((u) => u.role === "superadmin")) return { created: false, email };
  const { salt, hash } = makeCreds();
  db.users.push({
    id: randomUUID(),
    email,
    name: "Superadmin",
    role: "superadmin",
    salt,
    hash,
    consent: true,
    createdAt: new Date().toISOString(),
  });
  await fileWrite(db);
  return { created: true, email };
}
