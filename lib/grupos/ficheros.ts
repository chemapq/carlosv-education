// ============================================================
// Gestor de grupos — ficheros de los participantes (pasaporte, autorizaciones…).
// Se guardan en GRUPOS_DIR (por defecto, junto a la base: <carpeta de datos>/grupos en el servidor), con permisos 600,
// fuera del directorio público. Solo los sirve /api/grupos/documento/<id> tras comprobar el acceso.
// ============================================================

import { mkdir, readFile, rm, writeFile } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";

export const MAX_BYTES = 10 * 1024 * 1024;
export const TIPOS: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" };

export const dirGrupos = () =>
  process.env.GRUPOS_DIR || (process.env.PGLITE_DIR && !process.env.PGLITE_DIR.startsWith("memory") ? path.join(path.dirname(process.env.PGLITE_DIR), "grupos") : ".data/grupos");

/** Comprueba el tipo real por los primeros bytes, no por lo que dice el navegador. */
export function tipoReal(b: Buffer): string | null {
  if (b.subarray(0, 4).toString("latin1") === "%PDF") return "application/pdf";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  return null;
}

export async function guardarFichero(programaId: string, datos: Buffer, mime: string): Promise<string> {
  const rel = path.join(programaId, `${randomUUID()}.${TIPOS[mime]}`);
  const abs = path.join(dirGrupos(), rel);
  await mkdir(path.dirname(abs), { recursive: true, mode: 0o700 });
  await writeFile(abs, datos, { mode: 0o600 });
  return rel;
}

export async function leerFichero(rel: string): Promise<Buffer> {
  // rel viene de la base, pero se comprueba igualmente que no salga del directorio.
  const abs = path.resolve(dirGrupos(), rel);
  if (!abs.startsWith(path.resolve(dirGrupos()) + path.sep)) throw new Error("ruta");
  return readFile(abs);
}

/** Decisión 10: al purgar un programa archivado se borran sus ficheros. */
export async function borrarFicherosDe(programaId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(programaId)) return;
  await rm(path.join(dirGrupos(), programaId), { recursive: true, force: true });
}
