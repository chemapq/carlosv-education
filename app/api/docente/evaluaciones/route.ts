import { NextResponse } from "next/server";
import { query } from "@/lib/pg";
import { requireRole } from "@/lib/auth";

export const runtime = "nodejs";

// GET /api/docente/evaluaciones?estado=pendiente|validada — fase 2 para validar (las 100 más recientes).
export async function GET(req: Request) {
  if (!(await requireRole(req, ["docente", "admin", "superadmin"]))) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const estado = new URL(req.url).searchParams.get("estado") === "validada" ? "validada" : "pendiente";
  const rows = await query(
    `select id, email, id_zoho, nivel, detalle, created_at, updated_at from evaluaciones
     where detalle->>'fase' = 'produccion' and coalesce(detalle->'validacion'->>'estado', 'pendiente') = $1
     order by created_at desc limit 100`,
    [estado]
  );
  return NextResponse.json({ evaluaciones: rows });
}
