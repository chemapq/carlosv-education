import { NextResponse } from "next/server";
import { apagado, participanteDe, personaActual, prohibido } from "@/lib/grupos/acceso";
import { guardarSalud, personaPorId } from "@/lib/grupos/datos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/grupos/salud {alergias, medicacion, dieta, observaciones, consentimiento: true}
// Datos de salud = categoría especial: solo con consentimiento expreso; los de un menor, solo su familia.
export async function POST(req: Request) {
  const off = apagado();
  if (off) return off;
  const p = await personaActual(req);
  const part = p ? participanteDe(p) : null;
  if (!p || !part) return prohibido();
  const alumno = await personaPorId(part);
  if (!alumno || (alumno.menor && p.rol !== "familia")) return prohibido();
  try {
    await guardarSalud(part, await req.json().catch(() => ({})), p.id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: String((e as Error).message) }, { status: 400 });
  }
}
