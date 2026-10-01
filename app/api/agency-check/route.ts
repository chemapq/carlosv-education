import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { esComercial } from "@/lib/db";

export const runtime = "nodejs";

// ============================================================
// Filtro de agencia / grupo (M08)
// Regla de negocio: solo se ofrecen cursos a quien NO viene con un grupo (B2B).
// El sistema PREGUNTA al usuario y además lo CONTRASTA con lo que Zoho nos ha
// marcado (PUT /api/v1/alumnos/{email}/canal, con ID_presupuesto_grupo).
// ============================================================

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const u = await currentUser(req);
  const email = (u?.email || b.email || "").trim().toLowerCase();
  const userSaysAgency = !!b.fromAgency; // respuesta a "¿vienes con un grupo/agencia?"

  const crm = email ? ((await esComercial(email)) ? "clear" : "agency") : "unknown";
  const allowCourses = !userSaysAgency && crm !== "agency";
  const mismatch = !userSaysAgency && crm === "agency"; // dice que no, pero Zoho lo marca como grupo

  console.log("[agency-check]", JSON.stringify({ email, userSaysAgency, crm, allowCourses, mismatch, ts: new Date().toISOString() }));

  return NextResponse.json({ allowCourses, userSaysAgency, crm, mismatch });
}
