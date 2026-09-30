import { NextResponse } from "next/server";
import { buildRoute, GoalTag, Route } from "@/lib/routes";
import { Cefr } from "@/lib/questions";
import { claudeAvailable, claudeJSON } from "@/lib/claude";

export const runtime = "nodejs";
export const maxDuration = 30;

type Body = { goals?: GoalTag[]; text?: string; level?: Cefr; lang?: string };

/**
 * Orientación formativa.
 * - Sin ANTHROPIC_API_KEY → ruta heurística (lib/routes) determinista.
 * - Con clave → Claude personaliza la narrativa y vuelve al fallback ante cualquier error.
 *   El esquema de salida es idéntico (Route), así que el cliente no nota la diferencia.
 */
export async function POST(req: Request) {
  let body: Body = {};
  try {
    body = await req.json();
  } catch {
    /* cuerpo vacío */
  }
  const goals = body.goals ?? [];
  const text = (body.text ?? "").slice(0, 1200);
  const lang = body.lang ?? "es";
  const level = body.level;

  const heuristic = buildRoute({ goals, text, level, lang });
  if (!claudeAvailable()) {
    return NextResponse.json({ source: "heuristic", route: heuristic });
  }

  try {
    const sys =
      "Eres un orientador de Carlos V Education (turismo idiomático, España). " +
      "Diseña una ruta formativa realista priorizando: 1) el español por niveles MCER, 2) acreditación oficial (DELE/SIELE/CCSE), " +
      "3) formación sectorial o académica, 4) trámites (homologación/visado), 5) empleo. " +
      "Devuelve SOLO un objeto JSON con esta forma exacta: " +
      '{"headline": string, "sectorLabel": string, "note": string, "steps": [{"icon": string(emoji), "title": string, "desc": string, "tag": string}]}. ' +
      `Responde en el idioma de código "${lang}". 3 a 5 pasos. Sin texto fuera del JSON.`;
    const user = `Objetivos: ${goals.join(", ") || "(sin especificar)"}. Nivel actual: ${level ?? "desconocido"}. Mensaje del usuario: ${text || "(vacío)"}`;

    const json = await claudeJSON<Partial<Route>>({ system: sys, user, maxTokens: 1100 });
    if (!json?.steps?.length) throw new Error("no steps");
    return NextResponse.json({ source: "claude", route: { ...heuristic, ...json } });
  } catch {
    return NextResponse.json({ source: "heuristic", route: heuristic });
  }
}
