// ============================================================
// Gestor de grupos — acceso.
//  · CVE: su cuenta de la app con rol admin o superadmin.
//  · Profesor, directivo, participante y familia: enlace personal /grupos/entrar/<token> que deja
//    una cookie firmada (cve_grupo) con su id. Sin contraseña ni correo (decisiones 3 y 8).
// ============================================================

import { NextResponse } from "next/server";
import { firmarDatos, leerFirmado, readCookie, requireRole } from "../auth";
import { grupoActivo, personaPorId, type Persona } from "./datos";

export const COOKIE_GRUPO = "cve_grupo";
const DURACION = 60 * 60 * 24 * 60; // 60 días

// La cookie lleva el id y un trozo del hash del enlace vigente: si CVE genera un enlace nuevo
// (porque el anterior se filtró) o da de baja a la persona, las sesiones ya abiertas dejan de valer.
const huella = (p: Persona) => (p.token_hash ?? "").slice(0, 16);

export function ponerCookie(res: NextResponse, p: Persona) {
  res.cookies.set(COOKIE_GRUPO, firmarDatos({ pid: p.id, v: huella(p) }, DURACION), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DURACION,
  });
}

export function quitarCookie(res: NextResponse) {
  res.cookies.set(COOKIE_GRUPO, "", { httpOnly: true, path: "/", maxAge: 0 });
}

/** La persona del enlace, si sigue activa y su programa no está archivado. */
export async function personaActual(req: Request): Promise<Persona | null> {
  const d = leerFirmado<{ pid: string; v?: string }>(readCookie(req, COOKIE_GRUPO));
  if (!d?.pid || !d.v) return null;
  const p = await personaPorId(d.pid);
  return p && huella(p) === d.v ? p : null;
}

/** CVE = cuenta admin o superadmin de la app. */
export async function esCVE(req: Request) {
  return requireRole(req, ["admin", "superadmin"]);
}

/** Respuesta común cuando el gestor está apagado (producción hasta que Carlos V lo apruebe). */
export function apagado() {
  return grupoActivo() ? null : NextResponse.json({ error: "no_disponible" }, { status: 404 });
}

export const prohibido = () => NextResponse.json({ error: "forbidden" }, { status: 403 });

/** El participante cuyos datos ve o toca esta persona: el propio, o el suyo si es familia. */
export function participanteDe(p: Persona): string | null {
  if (p.rol === "participante") return p.id;
  if (p.rol === "familia") return p.participante_id;
  return null;
}
