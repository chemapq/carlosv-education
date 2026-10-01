import { NextResponse } from "next/server";
import { scoreExpression, scoreWritten } from "@/lib/evaluate-open";
import { EXPRESSIONS, type Cefr } from "@/lib/questions";
import { claudeAvailable, claudeStructured } from "@/lib/claude";
import { CRITERIOS, rubricaHeuristica, type Rubrica } from "@/lib/nivelFinal";

export const runtime = "nodejs";
export const maxDuration = 30;

const NIVELES: Cefr[] = ["A1", "A2", "B1", "B2", "C1", "C2"];

type Body = {
  expressions?: { id: number; text: string }[];
  written?: { band: string; text: string };
  objetivo?: string; // nivel medido en comprensión (test adaptativo): referencia de la rúbrica
  lang?: string;
};

// Descriptores propios inspirados en las escalas analíticas del DELE (no copiados).
const SISTEMA = (objetivo: Cefr, lang: string) => `Eres examinador de español como lengua extranjera y aplicas el MCER y el Plan Curricular del Instituto Cervantes.
Evalúa la redacción del candidato con una rúbrica analítica de 4 criterios, cada uno en bandas 0–3 RELATIVAS AL NIVEL OBJETIVO ${objetivo}:
- adecuacion: responde a la tarea, al registro y a las convenciones del texto pedido.
- coherencia: organización de las ideas, conectores, referencias, puntuación.
- correccion: control gramatical y ortográfico esperable en ${objetivo}.
- alcance: variedad y precisión del léxico y de las estructuras para el tema.
Bandas: 3 = supera claramente ${objetivo}; 2 = alcanza ${objetivo}; 1 = no llega a ${objetivo}; 0 = fuera de tarea, texto en blanco o casi sin español.
Reglas: la longitud por sí sola no sube la nota; acepta cualquier variedad del español (vos, ustedes, léxico americano); en "evidencia" cita literalmente un fragmento breve del texto que justifique la banda.
"nivel_texto" es el nivel MCER que muestra el texto por sí mismo.
Para las expresiones idiomáticas, "ok" indica si la explicación del candidato capta el significado.
Escribe "feedback" (1 frase, alentadora y concreta) en el idioma de código "${lang}".`;

const criterio = { type: "object", additionalProperties: false, required: ["banda", "evidencia"], properties: { banda: { type: "integer", enum: [0, 1, 2, 3] }, evidencia: { type: "string" } } };
const esquema = (conTexto: boolean) => ({
  type: "object",
  additionalProperties: false,
  required: conTexto ? ["expressions", "written"] : ["expressions"],
  properties: {
    expressions: {
      type: "array",
      items: { type: "object", additionalProperties: false, required: ["id", "ok", "feedback"], properties: { id: { type: "integer" }, ok: { type: "boolean" }, feedback: { type: "string" } } },
    },
    ...(conTexto
      ? {
          written: {
            type: "object",
            additionalProperties: false,
            required: [...CRITERIOS, "nivel_texto", "feedback"],
            properties: { ...Object.fromEntries(CRITERIOS.map((c) => [c, criterio])), nivel_texto: { type: "string", enum: NIVELES }, feedback: { type: "string" } },
          },
        }
      : {}),
  },
});

type Corregido = {
  expressions: { id: number; ok: boolean; feedback: string }[];
  written?: Rubrica & { nivel_texto: Cefr; feedback: string };
};

/**
 * Corrige las respuestas abiertas (expresiones + redacción).
 * Sin clave → heurística determinista (lib/evaluate-open) y rúbrica aproximada.
 * Con ANTHROPIC_API_KEY → Claude con salida estructurada: rúbrica de 4 criterios con evidencias.
 */
export async function POST(req: Request) {
  let body: Body = {};
  try {
    body = await req.json();
  } catch {}
  const lang = body.lang ?? "es";
  const exprs = (body.expressions ?? []).filter((e) => e.text?.trim()).slice(0, 10);
  const written = body.written?.text?.trim() ? { ...body.written, text: body.written.text.slice(0, 6000) } : null;

  // ---- Heurística (siempre) ----
  const exprEval = exprs.map((e) => ({ ...scoreExpression(e.id, e.text), text: e.text }));
  const writtenEval = written ? scoreWritten(written.text) : null;
  const objetivo: Cefr = NIVELES.includes(body.objetivo as Cefr) ? (body.objetivo as Cefr) : (writtenEval?.band ?? "B1");
  const base = {
    source: "heuristic" as const,
    expressions: exprEval.map((e) => ({ id: e.id, ok: e.ok, feedback: null as string | null })),
    written: writtenEval ? { ...writtenEval, feedback: null as string | null, objetivo, rubrica: rubricaHeuristica(writtenEval.band, objetivo) } : null,
    openLevel: writtenEval?.band ?? null,
  };

  if (!claudeAvailable() || (exprs.length === 0 && !written)) {
    return NextResponse.json(base);
  }

  // ---- Claude (salida estructurada) ----
  try {
    const exprList = exprs
      .map((e) => {
        const meta = EXPRESSIONS.find((x) => x.id === e.id);
        return `#${e.id} "${meta?.phrase}" (significado: ${meta?.meaning}) → respuesta del candidato: "${e.text}"`;
      })
      .join("\n");
    const user = `EXPRESIONES:\n${exprList || "(ninguna)"}\n\nREDACCIÓN (tarea de banda ${written?.band ?? "?"}):\n${written?.text ?? "(ninguna)"}`;
    const r = await claudeStructured<Corregido>({ system: SISTEMA(objetivo, lang), user, schema: esquema(!!written) });

    const rubrica = r.written ? (Object.fromEntries(CRITERIOS.map((c) => [c, r.written![c]])) as Rubrica) : null;
    return NextResponse.json({
      source: "claude",
      expressions: r.expressions?.length ? r.expressions : base.expressions,
      written:
        writtenEval && r.written
          ? { ...writtenEval, band: r.written.nivel_texto, feedback: r.written.feedback, objetivo, rubrica }
          : base.written,
      openLevel: r.written?.nivel_texto ?? base.openLevel,
    });
  } catch (e) {
    console.error("[evaluar] Claude no disponible, se usa la heurística", String(e));
    return NextResponse.json(base);
  }
}
