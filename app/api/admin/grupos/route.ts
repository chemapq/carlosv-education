import { NextResponse } from "next/server";
import { apagado, esCVE, prohibido } from "@/lib/grupos/acceso";
import { crearPrograma, listarProgramas } from "@/lib/grupos/datos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/admin/grupos — programas (CVE).
export async function GET(req: Request) {
  const off = apagado();
  if (off) return off;
  if (!(await esCVE(req))) return prohibido();
  return NextResponse.json({ programas: await listarProgramas() });
}

// POST /api/admin/grupos — nuevo programa {nombre, colegio, destino?, fecha_inicio?, fecha_fin?, cierre_altas?, descripcion?}.
export async function POST(req: Request) {
  const off = apagado();
  if (off) return off;
  if (!(await esCVE(req))) return prohibido();
  const body = await req.json().catch(() => ({}));
  try {
    return NextResponse.json({ programa: await crearPrograma(body) });
  } catch (e) {
    return NextResponse.json({ error: String((e as Error).message) }, { status: 400 });
  }
}
