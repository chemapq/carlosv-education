// ============================================================
// Grabaciones de la expresión oral (fase 2). Acordado con Carlos V el 23/10:
// · Se guardan aquí (AUDIO_DIR, por defecto junto a la base de PGlite, o .data/audios) solo hasta que Zoho se las lleva.
// · Zoho las lista y descarga por la API v1 y confirma con DELETE: entonces se borran.
// · Como mucho AUDIO_RETENCION_DIAS (7) aunque nadie las haya descargado.
// El nombre de descarga identifica al alumno y la evaluación: <ID de Zoho o email>_<evaluación>_<fecha>.<ext>.
// ============================================================

import { randomUUID } from "crypto";
import { mkdir, readFile, rm, writeFile } from "fs/promises";
import path from "path";
import { query } from "./pg";

export const MAX_BYTES = 12 * 1024 * 1024; // 3 min de opus son ~1,5 MB; margen para otros formatos
export const audioDir = () => process.env.AUDIO_DIR || (process.env.PGLITE_DIR ? path.join(path.dirname(process.env.PGLITE_DIR), "audios") : ".data/audios");
export const retencionAudios = () => Math.max(1, Number(process.env.AUDIO_RETENCION_DIAS) || 7);

const EXT: Record<string, string> = { "audio/webm": "webm", "audio/ogg": "ogg", "audio/mp4": "m4a", "audio/mpeg": "mp3", "audio/wav": "wav" };
export const mimeValido = (m: string) => m.split(";")[0].trim() in EXT;
const fichero = (id: string, mime: string) => path.join(audioDir(), `${id}.${EXT[mime.split(";")[0].trim()] ?? "bin"}`);

export async function guardarAudio(datos: Buffer, mime: string, meta: { tarea: string; idZoho?: string | null; email?: string | null; duracion?: number | null }) {
  const id = randomUUID();
  await mkdir(audioDir(), { recursive: true });
  await writeFile(fichero(id, mime), datos, { mode: 0o600 });
  await query(`insert into audios (id, tarea, id_zoho, email, mime, bytes, duracion) values ($1, $2, $3, $4, $5, $6, $7)`, [
    id, meta.tarea, meta.idZoho || null, meta.email?.toLowerCase() || null, mime.split(";")[0].trim(), datos.length, meta.duracion ?? null,
  ]);
  return id;
}

/** Une los audios subidos a la evaluación que los corrigió (y les da la identidad del alumno). */
export async function vincularAudios(ids: string[], evaluacionId: string, idZoho: string | null, email: string | null) {
  if (!ids.length) return;
  await query(`update audios set evaluacion_id = $2, id_zoho = coalesce(id_zoho, $3), email = coalesce(email, $4) where id = any($1::text[]) and evaluacion_id is null`, [
    ids, evaluacionId, idZoho, email,
  ]);
}

const nombre = (r: Record<string, any>) => { // eslint-disable-line @typescript-eslint/no-explicit-any
  const quien = String(r.id_zoho || r.email || "anonimo").replace(/[^A-Za-z0-9@._-]/g, "_");
  const ev = r.evaluacion_id ? String(r.evaluacion_id).slice(0, 8) : "sin-evaluacion";
  return `${quien}_${ev}_${new Date(r.created_at).toISOString().slice(0, 10)}.${EXT[r.mime] ?? "bin"}`;
};
export const audioPublico = (r: Record<string, any>) => ({ // eslint-disable-line @typescript-eslint/no-explicit-any
  id: r.id, evaluacion_id: r.evaluacion_id, id_zoho: r.id_zoho, email: r.email, tarea: r.tarea, mime: r.mime, bytes: r.bytes,
  duracion_segundos: r.duracion, nombre: nombre(r), creado: new Date(r.created_at).toISOString(), url: `/api/v1/audios/${r.id}`,
});

export async function listarAudios(desde: Date | null, ref: string | null, limite: number, offset: number) {
  const rows = await query(
    `select * from audios where ($1::timestamptz is null or created_at >= $1) and ($2::text is null or id_zoho = $2 or email = lower($2))
     order by created_at, id limit $3 offset $4`,
    [desde, ref, limite, offset]
  );
  return rows.map(audioPublico);
}

export async function leerAudio(id: string) {
  const [r] = await query(`select * from audios where id = $1`, [id]);
  if (!r) return null;
  const datos = await readFile(fichero(r.id, r.mime)).catch(() => null);
  return datos ? { datos, mime: r.mime as string, nombre: nombre(r) } : null;
}

export async function borrarAudio(id: string): Promise<boolean> {
  const [r] = await query(`delete from audios where id = $1 returning id, mime`, [id]);
  if (!r) return false;
  await rm(fichero(r.id, r.mime), { force: true });
  return true;
}

/** Purga diaria (lib/retencion): audios con más de AUDIO_RETENCION_DIAS. */
export async function purgarAudios(dias = retencionAudios()) {
  const rows = await query(`delete from audios where created_at < now() - $1::interval returning id, mime`, [`${dias} days`]);
  for (const r of rows) await rm(fichero(r.id, r.mime), { force: true });
  return rows.length;
}
