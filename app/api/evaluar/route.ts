import { NextResponse } from "next/server";
import { scoreExpression, scoreWritten } from "@/lib/evaluate-open";
import { EXPRESSIONS, Cefr } from "@/lib/questions";
import { claudeAvailable, claudeJSON } from "@/lib/claude";

export const runtime = "nodejs";
export const maxDuration = 30;

type Body = {
  expressions?: { id: number; text: string }[];
  written?: { band: string; text: string };
  lang?: string;
};

/**
 * Corrige las respuestas abiertas (Sección 2 expresiones + Sección 3 texto).
 * Sin clave → heurística determinista (lib/evaluate-open).
 * Con ANTHROPIC_API_KEY → Claude añade veredicto + feedback por idioma.
 */
export async function POST(req: Request) {
  let body: Body = {};
  try {
    body = await req.json();
  } catch {}
  const lang = body.lang ?? "es";
  const exprs = (body.expressions ?? []).filter((e) => e.text?.trim());
  const written = body.written?.text?.trim() ? body.written : null;

  // ---- Heurística (siempre) ----
  const exprEval = exprs.map((e) => ({ ...scoreExpression(e.id, e.text), text: e.text }));
  const writtenEval = written ? scoreWritten(written.text) : null;
  const base = {
    source: "heuristic" as const,
    expressions: exprEval.map((e) => ({ id: e.id, ok: e.ok, feedback: null as string | null })),
    written: writtenEval ? { ...writtenEval, feedback: null as string | null } : null,
    openLevel: writtenEval?.band ?? null,
  };

  if (!claudeAvailable() || (exprs.length === 0 && !written)) {
    return NextResponse.json(base);
  }

  // ---- Claude (enriquecido) ----
  try {
    const exprList = exprs
      .map((e) => {
        const meta = EXPRESSIONS.find((x) => x.id === e.id);
        return `#${e.id} "${meta?.phrase}" (significado: ${meta?.meaning}) → respuesta del alumno: "${e.text}"`;
      })
      .join("\n");
    const sys =
      "Eres un examinador de español MCER. Corrige con rigor pero alentador. " +
      `Responde SOLO JSON: {"expressions":[{"id":number,"ok":boolean,"feedback":string}],"written":{"band":"A1|A2|B1|B2|C1|C2","feedback":string},"openLevel":"A1|A2|B1|B2|C1|C2"}. ` +
      `Feedback breve (1 frase) en el idioma de código "${lang}".`;
    const user = `EXPRESIONES:\n${exprList || "(ninguna)"}\n\nTEXTO ESCRITO (${body.written?.band ?? "?"}):\n${written?.text ?? "(ninguno)"}`;

    const json = await claudeJSON<{
      expressions?: { id: number; ok: boolean; feedback: string }[];
      written?: { band?: Cefr; feedback?: string };
      openLevel?: Cefr;
    }>({ system: sys, user, maxTokens: 900 });

    return NextResponse.json({
      source: "claude",
      expressions: json.expressions ?? base.expressions,
      written: writtenEval ? { ...writtenEval, feedback: json.written?.feedback ?? null, band: json.written?.band ?? writtenEval.band } : null,
      openLevel: json.openLevel ?? base.openLevel,
    });
  } catch {
    return NextResponse.json(base);
  }
}
