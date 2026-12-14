import { NextResponse, after } from "next/server";
import { query } from "@/lib/pg";
import { requireRole } from "@/lib/auth";
import { nivelMcer } from "@/lib/db";
import { procesarTestsZoho } from "@/lib/zohoTest";

export const runtime = "nodejs";

// PATCH /api/docente/evaluaciones/{id} { nivel, comentario } — el profesor valida (o corrige) el nivel de la fase 2.
// El nivel validado pasa a ser el de la evaluación; el de la IA queda en detalle.nivel_ia. Zoho lo ve en ?desde=.
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const docente = await requireRole(req, ["docente", "admin", "superadmin"]);
  if (!docente) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const { id } = await params;
  const b = await req.json().catch(() => ({}));
  const nivel = nivelMcer(String(b.nivel ?? ""));
  if (!/^[0-9a-f-]{36}$/.test(id) || !nivel) return NextResponse.json({ error: "datos_invalidos" }, { status: 400 });
  const validacion = {
    estado: "validada",
    nivel,
    comentario: typeof b.comentario === "string" ? b.comentario.trim().slice(0, 2000) : "",
    docente: docente.email,
    fecha: new Date().toISOString(),
  };
  const [r] = await query(
    `update evaluaciones set nivel = $2, updated_at = now(), detalle = jsonb_set(coalesce(detalle, '{}'::jsonb), '{validacion}', $3::jsonb),
       zoho_pendiente = true, zoho_intentos = 0, zoho_proximo = now(), zoho_error = null
     where id = $1 and detalle->>'fase' = 'produccion' returning id`,
    [id, nivel, JSON.stringify(validacion)]
  );
  if (r) after(() => procesarTestsZoho()); // nivel definitivo en la fila del test en Zoho
  return r ? NextResponse.json({ ok: true, validacion }) : NextResponse.json({ error: "not_found" }, { status: 404 });
}
