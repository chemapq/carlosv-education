import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { consultar } from "@/lib/zoho";

export const runtime = "nodejs";

// ============================================================
// Filtro de agencia / grupo (M08)
// Regla de negocio: solo se ofrecen cursos a quien NO viene con un grupo (B2B).
// El sistema PREGUNTA al usuario y además lo CONTRASTA con Zoho CRM: una Persona
// con `ID_presupuesto_grupo` relleno es B2B (ver lib/zoho.ts).
// ============================================================

type CrmResult = "agency" | "clear" | "unknown";

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const u = await currentUser(req);
  const email = (u?.email || b.email || "").trim().toLowerCase();
  const userSaysAgency = !!b.fromAgency; // respuesta a "¿vienes con un grupo/agencia?"

  let crm: CrmResult = "unknown";
  if (email) {
    try {
      const ref = await consultar(email);
      crm = ref && !ref.comercial ? "agency" : "clear";
    } catch (e) {
      console.error("[agency-check] zoho", JSON.stringify({ email, error: String(e) }));
    }
  }

  // Si Zoho no responde se deja pasar (no se pierde una venta B2C por una caída);
  // /api/checkout-curso vuelve a comprobarlo antes de cobrar.
  const allowCourses = !userSaysAgency && crm !== "agency";
  const mismatch = !userSaysAgency && crm === "agency"; // dice que no, pero el CRM lo marca como grupo

  console.log("[agency-check]", JSON.stringify({ email, userSaysAgency, crm, allowCourses, mismatch, ts: new Date().toISOString() }));

  return NextResponse.json({ allowCourses, userSaysAgency, crm, mismatch });
}
