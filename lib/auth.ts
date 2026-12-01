// ============================================================
// Autenticación — Carlos V Education
// scrypt para contraseñas · token de sesión firmado (HMAC) en cookie HttpOnly.
// ============================================================

import { scryptSync, randomBytes, createHmac, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { getUserById, ensureSuperadmin, type Role, type User } from "./db";

const PROD = process.env.NODE_ENV === "production";

// En producción el secreto es obligatorio: con el valor por defecto (público en
// el código) cualquiera podría firmar una sesión de superadmin. Se lee al usar,
// no al importar, para que `next build` no falle sin variables.
function secret(): string {
  const s = process.env.AUTH_SECRET;
  if (s) return s;
  if (PROD) throw new Error("AUTH_SECRET no configurado");
  return "cve-dev-secret-solo-local";
}
export const COOKIE = "cve_session";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 días

// ---------- Contraseñas ----------
export function makeHash(password: string, salt = randomBytes(16).toString("hex")) {
  const hash = scryptSync(password, salt, 64).toString("hex");
  return { salt, hash };
}

export function verifyPassword(password: string, salt: string, hash: string): boolean {
  try {
    const h = scryptSync(password, salt, 64).toString("hex");
    const a = Buffer.from(h, "hex");
    const b = Buffer.from(hash, "hex");
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

// ---------- Token de sesión ----------
const b64u = (s: string) => Buffer.from(s, "utf8").toString("base64url");
const unb64u = (s: string) => Buffer.from(s, "base64url").toString("utf8");
const sign = (data: string) => createHmac("sha256", secret()).update(data).digest("base64url");

export function signSession(uid: string, role: Role): string {
  const payload = b64u(JSON.stringify({ uid, role, exp: Date.now() + MAX_AGE * 1000 }));
  return `${payload}.${sign(payload)}`;
}

export function verifySession(token: string | null): { uid: string; role: Role } | null {
  if (!token || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  const expected = sign(payload);
  if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const data = JSON.parse(unb64u(payload));
    if (!data.exp || data.exp < Date.now()) return null;
    return { uid: data.uid, role: data.role };
  } catch {
    return null;
  }
}

/** Firma cualquier dato con el mismo secreto (la usa el acceso por enlace del gestor de grupos). */
export function firmarDatos(datos: object, segundos: number): string {
  const payload = b64u(JSON.stringify({ ...datos, exp: Date.now() + segundos * 1000 }));
  return `${payload}.${sign(payload)}`;
}

export function leerFirmado<T>(token: string | null): T | null {
  if (!token || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  const expected = sign(payload);
  if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const data = JSON.parse(unb64u(payload));
    return data.exp && data.exp > Date.now() ? (data as T) : null;
  } catch {
    return null;
  }
}

// ---------- Cookies ----------
export function readCookie(req: Request, name: string): string | null {
  const c = req.headers.get("cookie") || "";
  const m = c.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : null;
}

export function setSessionCookie(res: NextResponse, user: User): void {
  res.cookies.set(COOKIE, signSession(user.id, user.role), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
}

// ---------- Usuario actual / guardas ----------
export async function currentUser(req: Request): Promise<User | null> {
  const sess = verifySession(readCookie(req, COOKIE));
  if (!sess) return null;
  return getUserById(sess.uid);
}

export async function requireRole(req: Request, roles: Role[]): Promise<User | null> {
  const u = await currentUser(req);
  if (!u || !roles.includes(u.role)) return null;
  return u;
}

// Datos públicos del usuario (sin salt/hash)
export function publicUser(u: User) {
  const { salt, hash, ...rest } = u;
  void salt;
  void hash;
  return rest;
}

// Semilla del superadmin (idempotente)
// En producción sin SUPERADMIN_PASSWORD no se siembra: nunca una contraseña conocida.
export async function seedSuperadmin() {
  const pw = process.env.SUPERADMIN_PASSWORD || (PROD ? null : "CarlosV-2026-local");
  if (!pw) return { created: false, email: "" };
  return ensureSuperadmin(() => makeHash(pw));
}
