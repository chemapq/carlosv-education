import { NextResponse, after } from "next/server";
import { query } from "@/lib/pg";
import { currentUser } from "@/lib/auth";
import { registrarEvaluacion, idZohoValido, MOTIVOS_GRUPO } from "@/lib/db";
import { esMenor } from "@/lib/edad";
import { SEXOS } from "@/lib/paises";
import { sincronizarConZohoSinFallar } from "@/lib/zohoCola";
import { grupoActivo, programaPorEnlace } from "@/lib/grupos/datos";
import { marcarCanal } from "@/lib/api-v1";
import { procesarTestsZoho } from "@/lib/zohoTest";

export const runtime = "nodejs";

type Lead = {
  name?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  country?: string;
  sex?: string; // mujer | hombre | no_indica (12/11, para no duplicar en el CRM)
  originCountry?: string; // nacionalidad (antes «país de origen», 11/11); country = país de residencia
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
  arrivalPlanned?: boolean; // «¿Tienes prevista tu llegada a España?» (informe 23/10)
  arrivalDate?: string; // fecha estimada, AAAA-MM-DD
  utm?: Record<string, string>; // origen (QR del aula, campaña)
  grupo?: string; // código del programa del enlace del grupo (/test-adaptativo?grupo=<codigo>)
};
const MAX_DETALLE = 16000;

const txt = (v: unknown, n = 200) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : null);
const num = (v: unknown) => (typeof v === "number" && isFinite(v) ? v : null);
const fecha = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
const utmDe = (v: unknown) => {
  if (!v || typeof v !== "object") return null;
  const o = Object.fromEntries(
    Object.entries(v as Record<string, unknown>)
      .filter(([k, x]) => /^utm_(source|medium|campaign|content)$/.test(k) && typeof x === "string")
      .map(([k, x]) => [k, (x as string).slice(0, 80)])
  );
  return Object.keys(o).length ? JSON.stringify(o) : null;
};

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
      after(() => procesarTestsZoho()); // a la ficha del enlace (lib/zohoTest.ts)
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
  // Enlace del grupo: el código se comprueba aquí (programa abierto o cerrado del gestor). Si vale, viene con ese grupo.
  const grupo = grupoActivo() && lead.grupo ? await programaPorEnlace(lead.grupo).catch(() => null) : null;
  if (grupo) lead.fromAgency = true;
  try {
    await query(
      `insert into leads (name, last_name, email, phone, country, birth_date, level, "grammarPercent", pronunciation, goals, lang, stage, from_agency, group_reason, arrival_planned, arrival_date, utm, origin_country, sexo, grupo)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11, $12, $13, $14, $15, $16, $17::jsonb, $18, $19, $20)`,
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
        typeof lead.arrivalPlanned === "boolean" ? lead.arrivalPlanned : null,
        lead.arrivalPlanned ? fecha(lead.arrivalDate) : null,
        utmDe(lead.utm),
        txt(lead.originCountry, 80),
        SEXOS.find((s) => s === lead.sex) ?? null,
        grupo?.codigo ?? null,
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
    // Enlace del grupo: en la web queda como B2B (sin cursos ni pago), con Zoho o sin él.
    if (grupo && email) await marcarCanal(email, "B2B", grupo.presupuesto);
    // Zoho: busca en Personas y Leads y crea o actualiza su ficha, sin retrasar la respuesta (lib/zoho.ts).
    if (email) {
      const utm = (lead.utm && typeof lead.utm === "object" ? lead.utm : {}) as Record<string, unknown>;
      after(async () => {
        await sincronizarConZohoSinFallar({
          email,
          nombre: txt(lead.name),
          apellidos: txt(lead.lastName),
          telefono: txt(lead.phone, 40),
          fecha_nacimiento: fecha(lead.birthDate),
          sexo: SEXOS.find((s) => s === lead.sex) ?? null,
          pais: txt(lead.country, 80),
          nacionalidad: txt(lead.originCountry, 80),
          campana: txt(utm.utm_campaign, 80),
          con_grupo: lead.fromAgency === true, // Carlos V, 14/12: el lead nuevo va como B2B
          // El test no deja seguir sin aceptar la privacidad y la evaluación con IA y voz.
          acepta_tc: stage === "result" && detalle?.consentimiento_voz === true,
          grupo: grupo ? { codigo: grupo.codigo, nombre: grupo.nombre, colegio: grupo.colegio, presupuesto: grupo.presupuesto } : null,
        });
        await procesarTestsZoho(); // el resultado, a la ficha que se acaba de crear o actualizar
      });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    // No se pierde: queda en el log para recuperarlo.
    console.error("[lead] no se pudo guardar", JSON.stringify({ lead, error: String(e) }));
    return NextResponse.json({ ok: false, error: "store" }, { status: 500 });
  }
}
