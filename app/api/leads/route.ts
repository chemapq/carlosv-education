import { NextResponse } from "next/server";
import { query } from "@/lib/pg";
import { currentUser } from "@/lib/auth";
import { registrarEvaluacion } from "@/lib/db";

export const runtime = "nodejs";

type Lead = {
  name?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  country?: string;
  birthDate?: string;
  level?: string;
  grammarPercent?: number;
  pronunciation?: number | null;
  goals?: string[];
  lang?: string;
  stage?: "start" | "result";
  tipo?: "clasico" | "adaptativo" | "final";
  detalle?: Record<string, unknown>; // solo tipo final: desglose comprensión / expresión
};

const txt = (v: unknown, n = 200) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : null);
const num = (v: unknown) => (typeof v === "number" && isFinite(v) ? v : null);

/** Captura de leads del test sin cuenta (inicio y resultado). Zoho los lee por /api/v1. */
export async function POST(req: Request) {
  let lead: Lead = {};
  try {
    lead = await req.json();
  } catch {}

  if (!lead.email && !lead.phone && !lead.name) {
    return NextResponse.json({ ok: false, error: "empty" }, { status: 400 });
  }

  const email = txt(lead.email)?.toLowerCase() ?? null;
  const stage = lead.stage === "result" ? "result" : "start";
  try {
    await query(
      `insert into leads (name, last_name, email, phone, country, birth_date, level, "grammarPercent", pronunciation, goals, lang, stage)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11, $12)`,
      [
        txt(lead.name),
        txt(lead.lastName),
        email,
        txt(lead.phone, 40),
        txt(lead.country, 80),
        txt(lead.birthDate, 10),
        txt(lead.level, 4),
        num(lead.grammarPercent),
        num(lead.pronunciation),
        Array.isArray(lead.goals) ? JSON.stringify(lead.goals.slice(0, 20)) : null,
        txt(lead.lang, 8),
        stage,
      ]
    );
    // Con sesión el resultado lo registra /api/profile (verificado); aquí solo el test anónimo.
    if (stage === "result" && email && lead.level && !(await currentUser(req))) {
      await registrarEvaluacion({
        email,
        nivel: lead.level,
        tipo: lead.tipo === "adaptativo" || lead.tipo === "final" ? lead.tipo : "clasico",
        verificado: false,
        detalle:
          lead.tipo === "final" && lead.detalle && JSON.stringify(lead.detalle).length < 4000
            ? lead.detalle
            : { gramatica: num(lead.grammarPercent), pronunciacion: num(lead.pronunciation) },
      });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    // No se pierde: queda en el log para recuperarlo.
    console.error("[lead] no se pudo guardar", JSON.stringify({ lead, error: String(e) }));
    return NextResponse.json({ ok: false, error: "store" }, { status: 500 });
  }
}
