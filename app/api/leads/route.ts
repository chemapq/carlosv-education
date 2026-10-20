import { NextResponse } from "next/server";
import { query } from "@/lib/pg";
import { currentUser } from "@/lib/auth";
import { registrarEvaluacion, idZohoValido, MOTIVOS_GRUPO } from "@/lib/db";
import { esMenor } from "@/lib/edad";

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
  detalle?: Record<string, unknown>; // desglose (final: comprensión / expresión; adaptativo: destrezas y respuestas)
  fromAgency?: boolean; // «¿Vienes con un grupo o agencia?»
  groupReason?: string; // summer | school | uni | erasmus | other
  idZoho?: string; // entrada A: viene del enlace de Zoho, sin datos personales
};
const MAX_DETALLE = 16000;

const txt = (v: unknown, n = 200) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : null);
const num = (v: unknown) => (typeof v === "number" && isFinite(v) ? v : null);

/** Captura de leads del test sin cuenta (inicio y resultado). Zoho los lee por /api/v1. */
export async function POST(req: Request) {
  let lead: Lead = {};
  try {
    lead = await req.json();
  } catch {}

  const detalle = lead.detalle && JSON.stringify(lead.detalle).length < MAX_DETALLE ? lead.detalle : null;

  // Entrada A (acta 20/10): solo identificador + resultado. No se guarda ningún dato personal.
  if (idZohoValido(lead.idZoho)) {
    if (lead.stage === "result" && lead.level && !(await currentUser(req))) {
      await registrarEvaluacion({
        idZoho: lead.idZoho,
        nivel: lead.level,
        tipo: lead.tipo === "final" ? "final" : "adaptativo",
        verificado: false,
        detalle: detalle ?? undefined,
      });
    }
    return NextResponse.json({ ok: true });
  }

  if (!lead.email && !lead.phone && !lead.name) {
    return NextResponse.json({ ok: false, error: "empty" }, { status: 400 });
  }
  // Menores de 14: no se recogen sus datos por la web (entran con el enlace de su colegio o agencia).
  if (esMenor(lead.birthDate)) return NextResponse.json({ ok: false, error: "menor" }, { status: 400 });

  const email = txt(lead.email)?.toLowerCase() ?? null;
  const stage = lead.stage === "result" ? "result" : "start";
  try {
    await query(
      `insert into leads (name, last_name, email, phone, country, birth_date, level, "grammarPercent", pronunciation, goals, lang, stage, from_agency, group_reason)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11, $12, $13, $14)`,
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
        typeof lead.fromAgency === "boolean" ? lead.fromAgency : null,
        lead.fromAgency && MOTIVOS_GRUPO.includes(lead.groupReason as (typeof MOTIVOS_GRUPO)[number]) ? lead.groupReason : null,
      ]
    );
    // Con sesión el resultado lo registra /api/profile (verificado); aquí solo el test anónimo.
    if (stage === "result" && email && lead.level && !(await currentUser(req))) {
      await registrarEvaluacion({
        email,
        nivel: lead.level,
        tipo: lead.tipo === "adaptativo" || lead.tipo === "final" ? lead.tipo : "clasico",
        verificado: false,
        detalle: (lead.tipo === "final" || lead.tipo === "adaptativo") && detalle ? detalle : { gramatica: num(lead.grammarPercent), pronunciacion: num(lead.pronunciation) },
      });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    // No se pierde: queda en el log para recuperarlo.
    console.error("[lead] no se pudo guardar", JSON.stringify({ lead, error: String(e) }));
    return NextResponse.json({ ok: false, error: "store" }, { status: 500 });
  }
}
