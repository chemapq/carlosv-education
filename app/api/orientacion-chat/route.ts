import { NextResponse } from "next/server";
import { claudeAvailable, claudeJSONChat } from "@/lib/claude";
import { buildRoute, GoalTag, Route } from "@/lib/routes";
import { Cefr } from "@/lib/questions";

export const runtime = "nodejs";
export const maxDuration = 30;

type Msg = { role: "user" | "assistant"; content: string };
type Body = { messages?: Msg[]; lang?: string; level?: Cefr };

// Palabras clave → objetivo laboral/formativo (para la ruta heurística sin Claude)
const GOAL_KW: Record<GoalTag, string[]> = {
  work: ["trabaj", "empleo", "work", "job", "laboral", "oficio", "cociner", "enfermer", "camarero"],
  study: ["estudi", "universidad", "study", "grado", "carrera", "académ", "academ", "máster", "master"],
  visa: ["visa", "visado", "residencia", "permiso", "nie", "homologa", "inmigra", "migra", "residir"],
  tourism: ["turismo", "turista", "viaj", "vacacion", "travel", "tourist"],
  business: ["negocio", "empresa", "business", "comercial", "emprend", "cliente"],
};
function goalsFromText(text: string): GoalTag[] {
  const t = text.toLowerCase();
  return (Object.keys(GOAL_KW) as GoalTag[]).filter((g) => GOAL_KW[g].some((k) => t.includes(k)));
}

type ClaudeRoute = {
  headline?: string;
  sectorLabel?: string;
  note?: string;
  steps?: Array<{ icon?: string; title?: string; desc?: string; tag?: string }>;
};

function sanitizeRoute(r: ClaudeRoute | null | undefined): Route | null {
  if (!r || !Array.isArray(r.steps) || r.steps.length === 0) return null;
  return {
    headline: String(r.headline ?? ""),
    sectorLabel: String(r.sectorLabel ?? ""),
    note: String(r.note ?? ""),
    steps: r.steps.slice(0, 6).map((s) => ({
      icon: String(s.icon ?? "•"),
      title: String(s.title ?? ""),
      desc: String(s.desc ?? ""),
      tag: String(s.tag ?? ""),
    })),
  };
}

/**
 * Orientación formativa CONVERSACIONAL. Claude conversa para entender la
 * situación (profesión, país, objetivo, nivel, plazo) y construye una ruta
 * (idioma→acreditación→sector→trámites→empleo). Sin ANTHROPIC_API_KEY o ante
 * cualquier fallo → ruta heurística (lib/routes) tras el primer mensaje.
 */
export async function POST(req: Request) {
  let body: Body = {};
  try {
    body = await req.json();
  } catch {
    /* cuerpo vacío */
  }
  const lang = body.lang ?? "es";
  const level = body.level;
  const messages = (body.messages ?? [])
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .map((m) => ({ role: m.role, content: m.content.slice(0, 1200) }))
    .slice(-14);
  const userText = messages.filter((m) => m.role === "user").map((m) => m.content).join(" ");

  const heuristicRoute = () =>
    userText.trim().length >= 3 ? buildRoute({ goals: goalsFromText(userText), text: userText, level, lang }) : null;

  if (!claudeAvailable() || messages.length === 0 || messages[0].role !== "user") {
    const route = heuristicRoute();
    return NextResponse.json({ source: "heuristic", reply: "", route, done: !!route });
  }

  try {
    const turns = messages.filter((m) => m.role === "user").length;
    const sys =
      "Eres el orientador formativo de Carlos V Education (turismo idiomático en España). " +
      "Conversa de forma cálida y profesional para entender la situación de la persona: a qué se dedica, país de origen, qué quiere lograr en España (trabajar, estudiar, homologar, vivir, negocios, turismo), su nivel de español y su plazo. " +
      "Haz UNA pregunta por turno, breve y concreta. Tras 2-4 preguntas (o antes si ya tienes lo esencial) construye la RUTA formativa priorizando: 1) español por niveles MCER, 2) acreditación oficial (DELE/SIELE/CCSE), 3) formación sectorial o académica, 4) trámites (homologación/visado). NO incluyas pasos de búsqueda de empleo ni conexión laboral: el foco es el idioma, la certificación y la formación. " +
      (level ? `El usuario tiene un nivel de español estimado ${level}. ` : "") +
      `Responde SIEMPRE en el idioma de código "${lang}". Ya has hecho ${turns - 1} pregunta(s) de seguimiento. ` +
      'Devuelve SOLO un objeto JSON con esta forma exacta: {"reply": string, "done": boolean, "route": null | {"headline": string, "sectorLabel": string, "note": string, "steps": [{"icon": string(emoji), "title": string, "desc": string, "tag": string}]}}. ' +
      "Mientras recabas información: route=null, done=false y reply es tu siguiente pregunta. " +
      "Cuando tengas suficiente: done=true, route con 3 a 6 pasos, y reply una frase breve de cierre motivadora. Sin texto fuera del JSON.";

    const json = await claudeJSONChat<{ reply?: string; done?: boolean; route?: ClaudeRoute | null }>({
      system: sys,
      messages,
      maxTokens: 1200,
    });
    const reply = String(json.reply ?? "").slice(0, 800);
    const route = sanitizeRoute(json.route);
    if (!reply && !route) throw new Error("respuesta vacía");
    return NextResponse.json({ source: "claude", reply, route, done: !!json.done && !!route });
  } catch {
    const route = heuristicRoute();
    return NextResponse.json({ source: "heuristic", reply: "", route, done: !!route });
  }
}
