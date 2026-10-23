import { NextResponse } from "next/server";
import { query } from "@/lib/pg";
import { requireRole } from "@/lib/auth";

export const runtime = "nodejs";

// GET /api/admin/soporte — últimas 200 incidencias del botón de soporte.
export async function GET(req: Request) {
  if (!(await requireRole(req, ["admin", "superadmin"]))) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const rows = await query(`select id, email, id_zoho, mensaje, pagina, navegador, created_at from soporte order by created_at desc limit 200`);
  return NextResponse.json({ incidencias: rows });
}
