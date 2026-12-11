import { NextResponse } from "next/server";
import { apagado } from "@/lib/grupos/acceso";
import { programaPorEnlace } from "@/lib/grupos/datos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/grupos/enlace/<codigo> — el test de nivel comprueba el grupo de su enlace (?grupo=<codigo>).
// Solo nombre y colegio, para decirle al alumno con qué grupo viene. El presupuesto no sale de aquí.
export async function GET(_req: Request, { params }: { params: Promise<{ codigo: string }> }) {
  const off = apagado();
  if (off) return off;
  const g = await programaPorEnlace((await params).codigo);
  return g ? NextResponse.json({ grupo: { codigo: g.codigo, nombre: g.nombre, colegio: g.colegio } }) : NextResponse.json({ error: "no_existe" }, { status: 404 });
}
