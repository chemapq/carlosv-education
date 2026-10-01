// ============================================================
// Acceso a Postgres — Carlos V Education
//  · Producción: DATABASE_URL (Postgres de la red de Awakelab).
//  · Desarrollo, tests y QA: PGlite (Postgres embebido) en PGLITE_DIR o .data/pg, sin instalar nada.
// El esquema se aplica solo la primera vez que se usa la conexión (idempotente).
// ============================================================

import { SCHEMA } from "./schema";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Exec = { query: (text: string, params?: unknown[]) => Promise<{ rows: Row[] }>; exec: (sql: string) => Promise<unknown> };

let listo: Promise<Exec> | null = null;

async function conectar(): Promise<Exec> {
  let db: Exec;
  if (process.env.DATABASE_URL) {
    const { Pool } = await import("pg");
    const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
    db = { query: (t, p) => pool.query(t, p), exec: (s) => pool.query(s) };
  } else {
    // En producción solo con PGLITE_DIR explícito (QA del servidor hasta tener el Postgres de la red).
    if (process.env.NODE_ENV === "production" && !process.env.PGLITE_DIR) throw new Error("DATABASE_URL no configurado");
    const { PGlite } = await import("@electric-sql/pglite");
    const lite = new PGlite(process.env.PGLITE_DIR || ".data/pg");
    db = { query: (t, p) => lite.query<Row>(t, p), exec: (s) => lite.exec(s) };
  }
  await db.exec(SCHEMA);
  return db;
}

/** Ejecuta SQL parametrizado ($1, $2…). */
export async function query<T = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  if (!listo) listo = conectar().catch((e) => ((listo = null), Promise.reject(e)));
  const { rows } = await (await listo).query(text, params);
  return rows as T[];
}

/** Solo tests: usar una base en memoria nueva. */
export function usarBaseDePrueba(dir = "memory://") {
  process.env.PGLITE_DIR = dir;
  listo = null;
}
