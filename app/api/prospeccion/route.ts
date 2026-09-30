import { NextResponse } from "next/server";
import { claudeAvailable, claudeJSONChat } from "@/lib/claude";
import type { Objective } from "@/lib/adaptive";

export const runtime = "nodejs";
export const maxDuration = 30;

const OBJ_KEYS: Objective[] = ["turista", "pce", "cert_prof", "vivir_trabajar", "negocios", "cultura"];

type Msg = { role: "user" | "assistant"; content: string };
type Body = { messages?: Msg[]; lang?: string };

// Palabras clave → objetivo (fallback sin Claude). El cliente, al ver
// source:"heuristic", cambia a los chips; este objetivo es solo una pista.
const KW: Record<Objective, string[]> = {
  turista: ["turista", "turismo", "viaj", "vacacion", "holiday", "travel", "tourist", "visit", "voyage", "tourisme", "viagem", "urlaub", "reise"],
  pce: ["universidad", "university", "selectividad", "pce", "grado", "carrera", "bachillerat", "acceso", "universit", "université", "universitä", "大学", "대학"],
  cert_prof: ["certificad", "profesionalidad", "formación profesional", "formacion profesional", "vocational", "oficio", "cualificad", "professional training", "berufs"],
  vivir_trabajar: ["vivir", "trabajar", "residencia", "visado", "empleo", "mudar", "emigrar", "live", "work", "residir", "nie", "permiso", "residence", "arbeiten", "wohnen"],
  nacionalidad: ["nacionalidad", "nacionalización", "ccse", "ciudadanía", "ciudadania", "citizenship", "nationality", "pasaporte español", "naturalización", "naturalizacion", "dele a2 nacionalidad"],
  negocios: ["negocio", "empresa", "business", "comercial", "cliente", "reunion", "reunión", "emprend", "negócio", "geschäft", "商务", "비즈니스"],
  cultura: ["cultura", "arte", "literatura", "pelicula", "película", "musica", "música", "hobby", "afici", "interés", "cultural", "culture", "kultur", "passion"],
};

function heuristicObjective(text: string): Objective | null {
  const t = text.toLowerCase();
  for (const key of OBJ_KEYS) {
    if (KW[key].some((k) => t.includes(k))) return key;
  }
  return null;
}

/**
 * Chat de prospección conversacional. Claude descubre el objetivo del futuro
 * estudiante en una conversación breve y lo clasifica en uno de los 6 objetivos.
 * Sin ANTHROPIC_API_KEY o ante cualquier fallo → source:"heuristic" y el cliente
 * cae a la selección por chips (experiencia garantizada).
 */
export async function POST(req: Request) {
  let body: Body = {};
  try {
    body = await req.json();
  } catch {
    /* cuerpo vacío */
  }
  const lang = body.lang ?? "es";
  const messages = (body.messages ?? [])
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .map((m) => ({ role: m.role, content: m.content.slice(0, 1000) }))
    .slice(-12);
  const userText = messages.filter((m) => m.role === "user").map((m) => m.content).join(" ");

  if (!claudeAvailable() || messages.length === 0 || messages[0].role !== "user") {
    return NextResponse.json({ source: "heuristic", reply: "", done: false, objective: heuristicObjective(userText) });
  }

  try {
    const turns = messages.filter((m) => m.role === "user").length;
    const sys =
      "Eres el asistente de bienvenida de Carlos V Education (turismo idiomático en España). " +
      "Ya saludaste al usuario y le preguntaste por qué quiere aprender o mejorar su español. " +
      "Tu misión: en una conversación breve y cálida, descubrir su motivación y clasificarla en UNO de estos objetivos: " +
      "turista (viaje corto, turismo, vacaciones); pce (acceso a la universidad española, selectividad/PCE, cursar un grado); " +
      "cert_prof (certificado de profesionalidad o formación profesional para un oficio cualificado); " +
      "vivir_trabajar (mudarse a España para vivir y/o trabajar, visado, residencia); " +
      "negocios (español para negocios, trabajo profesional, clientes); cultura (interés cultural, arte, literatura, afición personal). " +
      "Haz UNA sola pregunta por turno, corta y amable. Tras un máximo de 3 preguntas de seguimiento haz tu mejor clasificación. " +
      `Ya has hecho ${turns - 1} pregunta(s) de seguimiento; si ya son 3 o el objetivo está claro, marca done=true. ` +
      `Responde SIEMPRE en el idioma de código "${lang}". ` +
      'Devuelve SOLO un objeto JSON con esta forma exacta: ' +
      '{"reply": string, "done": boolean, "objective": "turista"|"pce"|"cert_prof"|"vivir_trabajar"|"negocios"|"cultura"|null}. ' +
      "reply = lo siguiente que dices (1-2 frases). Si done=true, reply es una transición breve y motivadora hacia el test de nivel. " +
      "Sin texto fuera del JSON.";

    const json = await claudeJSONChat<{ reply?: string; done?: boolean; objective?: string | null }>({
      system: sys,
      messages,
      maxTokens: 500,
    });

    const objective = OBJ_KEYS.includes(json.objective as Objective) ? (json.objective as Objective) : null;
    const done = !!json.done && !!objective;
    const reply = String(json.reply ?? "").slice(0, 600);
    if (!reply) throw new Error("reply vacío");
    return NextResponse.json({ source: "claude", reply, done, objective });
  } catch {
    return NextResponse.json({ source: "heuristic", reply: "", done: false, objective: heuristicObjective(userText) });
  }
}
