import { NextResponse } from "next/server";
import { quitarCookie } from "@/lib/grupos/acceso";

export const runtime = "nodejs";

// POST /api/grupos/salir — cierra la sesión del enlace en este navegador.
export async function POST() {
  const res = NextResponse.json({ ok: true });
  quitarCookie(res);
  return res;
}
