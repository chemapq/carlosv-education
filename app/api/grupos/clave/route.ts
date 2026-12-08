import { NextResponse } from "next/server";
import { updateUser } from "@/lib/db";
import { currentUser, makeHash, verifyPassword } from "@/lib/auth";
import { CLAVE_MINIMA } from "@/lib/grupos/cuentas";
import { apagado } from "@/lib/grupos/acceso";

export const runtime = "nodejs";

// POST /api/grupos/clave {actual, nueva} — quien entra con cuenta cambia su contraseña (la provisional que le dio CVE).
export async function POST(req: Request) {
  const off = apagado();
  if (off) return off;
  const u = await currentUser(req);
  if (!u || u.role !== "grupo") return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const { actual, nueva } = await req.json().catch(() => ({}));
  if (!verifyPassword(String(actual ?? ""), u.salt, u.hash)) return NextResponse.json({ error: "clave_actual" }, { status: 400 });
  if (String(nueva ?? "").length < CLAVE_MINIMA) return NextResponse.json({ error: "clave_corta" }, { status: 400 });
  await updateUser(u.id, makeHash(String(nueva)));
  return NextResponse.json({ ok: true });
}
