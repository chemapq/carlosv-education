import { NextResponse } from "next/server";
import { ponerCookie } from "@/lib/grupos/acceso";
import { grupoActivo, personaPorToken } from "@/lib/grupos/datos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /grupos/entrar/<token> — enlace personal: deja la cookie del gestor y lleva al panel.
export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const origin = process.env.URL_PUBLICA || new URL(req.url).origin;
  if (!grupoActivo()) return NextResponse.redirect(`${origin}/`, 303);
  const p = await personaPorToken((await params).token);
  if (!p) return NextResponse.redirect(`${origin}/grupos?enlace=no_valido`, 303);
  const res = NextResponse.redirect(`${origin}/grupos`, 303);
  ponerCookie(res, p);
  return res;
}
