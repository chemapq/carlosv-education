import { NextResponse } from "next/server";
import { query } from "@/lib/pg";
import { idZohoValido } from "@/lib/db";

export const runtime = "nodejs";

// POST /api/soporte — incidencia técnica desde el botón de soporte (components/Soporte.tsx).
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const mensaje = typeof b.mensaje === "string" ? b.mensaje.trim().slice(0, 2000) : "";
  if (!mensaje) return NextResponse.json({ error: "vacio" }, { status: 400 });
  const email = typeof b.email === "string" && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(b.email.trim()) ? b.email.trim().toLowerCase().slice(0, 200) : null;
  const pagina = typeof b.pagina === "string" ? b.pagina.slice(0, 200) : null;
  const navegador = (req.headers.get("user-agent") || "").slice(0, 300);
  await query(`insert into soporte (email, id_zoho, mensaje, pagina, navegador) values ($1, $2, $3, $4, $5)`, [
    email, idZohoValido(b.idZoho) ? b.idZoho : null, mensaje, pagina, navegador,
  ]);
  return NextResponse.json({ ok: true });
}
