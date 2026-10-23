import { NextResponse } from "next/server";
import { query } from "@/lib/pg";
import { requireRole } from "@/lib/auth";

export const runtime = "nodejs";

// PATCH /api/docente/banco/{id} { estado: aprobada|descartada|pendiente, item? } — validar con un clic (o editar antes).
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await requireRole(req, ["docente", "admin", "superadmin"]);
  if (!u) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const id = Number((await params).id);
  const b = await req.json().catch(() => ({}));
  if (!Number.isInteger(id) || !["aprobada", "descartada", "pendiente"].includes(b.estado)) return NextResponse.json({ error: "datos_invalidos" }, { status: 400 });
  const item = b.item && typeof b.item === "object" && JSON.stringify(b.item).length < 8000 ? JSON.stringify(b.item) : null;
  const [r] = await query(
    `update banco_propuestas set estado = $2, item = coalesce($3::jsonb, item), revisado_por = $4, revisado_at = now() where id = $1 returning id`,
    [id, b.estado, item, u.email]
  );
  return r ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "not_found" }, { status: 404 });
}
