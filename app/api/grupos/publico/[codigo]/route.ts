import { NextResponse } from "next/server";
import { apagado } from "@/lib/grupos/acceso";
import { programaPublico } from "@/lib/grupos/datos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/grupos/publico/<codigo> — información general del programa para su landing pública.
export async function GET(_req: Request, { params }: { params: Promise<{ codigo: string }> }) {
  const off = apagado();
  if (off) return off;
  const p = await programaPublico((await params).codigo);
  return p ? NextResponse.json({ programa: p }) : NextResponse.json({ error: "no_existe" }, { status: 404 });
}
