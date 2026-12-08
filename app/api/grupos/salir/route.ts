import { NextResponse } from "next/server";
import { quitarCookie } from "@/lib/grupos/acceso";
import { clearSessionCookie } from "@/lib/auth";

export const runtime = "nodejs";

// POST /api/grupos/salir — cierra en este navegador la sesión del enlace y la de la cuenta.
export async function POST() {
  const res = NextResponse.json({ ok: true });
  quitarCookie(res);
  clearSessionCookie(res);
  return res;
}
