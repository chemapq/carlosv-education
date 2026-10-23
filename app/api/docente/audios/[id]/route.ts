import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { leerAudio } from "@/lib/audios";

export const runtime = "nodejs";

// GET /api/docente/audios/{id} — el profesor escucha la grabación (si Zoho aún no se la ha llevado).
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireRole(req, ["docente", "admin", "superadmin"]))) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const { id } = await params;
  const a = /^[0-9a-f-]{36}$/.test(id) ? await leerAudio(id) : null;
  if (!a) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return new Response(new Uint8Array(a.datos), { headers: { "Content-Type": a.mime, "Cache-Control": "no-store" } });
}
