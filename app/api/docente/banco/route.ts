import { NextResponse } from "next/server";
import { query } from "@/lib/pg";
import { requireRole } from "@/lib/auth";
import { generar, type Destreza, type Formato } from "@/lib/bancoIA";
import type { Cefr } from "@/lib/questions";

export const runtime = "nodejs";
export const maxDuration = 120;

const ROLES = ["docente", "admin", "superadmin"] as const;

// GET /api/docente/banco?estado=pendiente|aprobada|descartada — propuestas de la bandeja.
export async function GET(req: Request) {
  if (!(await requireRole(req, [...ROLES]))) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const e = new URL(req.url).searchParams.get("estado");
  const estado = e === "aprobada" || e === "descartada" ? e : "pendiente";
  const rows = await query(`select * from banco_propuestas where estado = $1 order by id desc limit 200`, [estado]);
  return NextResponse.json({ propuestas: rows });
}

// POST /api/docente/banco { nivel, destreza, formato, cantidad, tema } — Claude redacta y quedan pendientes.
export async function POST(req: Request) {
  const u = await requireRole(req, [...ROLES]);
  if (!u) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const b = await req.json().catch(() => ({}));
  const destreza: Destreza = ["gramatica", "lectora", "auditiva"].includes(b.destreza) ? b.destreza : "gramatica";
  const formato: Formato = b.formato === "abierta" ? "abierta" : "cerrada";
  try {
    const n = await generar(String(b.nivel) as Cefr, destreza, formato, Number(b.cantidad), String(b.tema ?? ""), u.email);
    return NextResponse.json({ generadas: n });
  } catch (e) {
    const sinIa = String(e).includes("sin_ia");
    console.error("[banco] generación", String(e));
    return NextResponse.json({ error: sinIa ? "sin_ia" : "generacion" }, { status: sinIa ? 503 : 502 });
  }
}
