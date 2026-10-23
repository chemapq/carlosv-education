// ============================================================
// Pre-corrección de la fase 2 (expresión escrita y oral) con las rúbricas de Carlos V (lib/bancoCV).
// La IA propone; la nota la valida siempre un profesor en /docente (normativa europea de IA, reunión 23/10).
// Bandas por criterio, relativas al nivel de la tarea: 0 no apto · 1 apto bajo · 2 apto · 3 excelente.
// Sin ANTHROPIC_API_KEY (o si falla): escrita → heurística aproximada; oral → sin nota, la pone el profesor.
// ============================================================

import { claudeAvailable, claudeStructured } from "./claude";
import { scoreWritten } from "./evaluate-open";
import { RUBRICA_ESCRITA, RUBRICA_ORAL, type TareaEscrita, type TareaOral } from "./bancoCV";
import { CRITERIOS, rubricaHeuristica, type Rubrica } from "./nivelFinal";
import type { Cefr } from "./questions";

const NIVELES: Cefr[] = ["A1", "A2", "B1", "B2", "C1", "C2"];
export const CRITERIOS_ORAL = ["fluidez", "alcance", "correccion", "interaccion"] as const;
export type RubricaOral = Record<(typeof CRITERIOS_ORAL)[number], { banda: number; evidencia: string }>;

export type Correccion<R> = { fuente: "claude" | "heuristica" | "pendiente"; rubrica: R | null; nivel: Cefr | null; feedback: string | null };

const criterio = { type: "object", additionalProperties: false, required: ["banda", "evidencia"], properties: { banda: { type: "integer", enum: [0, 1, 2, 3] }, evidencia: { type: "string" } } };
const esquema = (criterios: readonly string[]) => ({
  type: "object",
  additionalProperties: false,
  required: [...criterios, "nivel", "feedback"],
  properties: { ...Object.fromEntries(criterios.map((c) => [c, criterio])), nivel: { type: "string", enum: NIVELES }, feedback: { type: "string" } },
});

const REGLAS = (lang: string) => `Reglas: la longitud por sí sola no sube la nota; acepta cualquier variedad del español; en "evidencia" cita literalmente un fragmento breve que justifique la banda.
"nivel" es el nivel MCER que muestra la producción por sí misma. Escribe "feedback" (1 o 2 frases, alentadoras y concretas) en el idioma de código "${lang}".
Es una pre-corrección: la nota final la valida un profesor.`;

export async function corregirEscrita(tarea: TareaEscrita, texto: string, lang = "es"): Promise<Correccion<Rubrica>> {
  const heuristica = (): Correccion<Rubrica> => {
    const w = scoreWritten(texto);
    return { fuente: "heuristica", rubrica: rubricaHeuristica(w.band, tarea.level), nivel: w.band, feedback: null };
  };
  if (!claudeAvailable() || !texto.trim()) return heuristica();
  const r = RUBRICA_ESCRITA[tarea.level];
  const system = `Eres examinador de español como lengua extranjera de la escuela Carlos V y aplicas el MCER y el Plan Curricular del Instituto Cervantes.
Corrige la expresión escrita con la rúbrica de Carlos V para el nivel ${tarea.level}. Cada criterio tiene bandas 0–3 relativas a ${tarea.level}: 0 = no apto, 1 = apto con carencias, 2 = apto, 3 = excelente.
${CRITERIOS.map((c) => `- ${c}: 0 «${r[c][0]}» · 1-2 «${r[c][1]}» · 3 «${r[c][2]}»`).join("\n")}
Extensión pedida: ${tarea.palabras[0]}–${tarea.palabras[1]} palabras.
${REGLAS(lang)}`;
  const user = `TAREA (${tarea.level}): ${tarea.titulo}. ${tarea.consigna}\n\nTEXTO DEL CANDIDATO:\n${texto.slice(0, 6000)}`;
  try {
    const out = await claudeStructured<Rubrica & { nivel: Cefr; feedback: string }>({ system, user, schema: esquema(CRITERIOS) });
    return { fuente: "claude", rubrica: Object.fromEntries(CRITERIOS.map((c) => [c, out[c]])) as Rubrica, nivel: out.nivel, feedback: out.feedback };
  } catch (e) {
    console.error("[correccion] escrita sin IA", String(e));
    return heuristica();
  }
}

export async function corregirOral(tarea: TareaOral, transcripcion: string, lang = "es"): Promise<Correccion<RubricaOral>> {
  const pendiente: Correccion<RubricaOral> = { fuente: "pendiente", rubrica: null, nivel: null, feedback: null };
  if (!claudeAvailable() || transcripcion.trim().split(/\s+/).length < 5) return pendiente;
  const tramo = tarea.level.startsWith("A") ? "A" : tarea.level.startsWith("B") ? "B" : "C";
  const r = RUBRICA_ORAL[tramo];
  const system = `Eres examinador de español como lengua extranjera de la escuela Carlos V (modelo DELE de expresión e interacción oral).
Valoras la TRANSCRIPCIÓN automática de un monólogo grabado de 1 a 3 minutos para la tarea de nivel ${tarea.level}. La transcripción puede tener errores del reconocimiento de voz y no trae puntuación: no penalices eso; valora lo que se dice.
Descriptor del tramo ${tramo === "A" ? "A1-A2" : tramo === "B" ? "B1-B2" : "C1-C2"} para el nivel esperado:
${CRITERIOS_ORAL.map((c) => `- ${c}: ${r[c]}`).join("\n")}
Bandas 0–3 relativas a ${tarea.level}: 0 = no apto, 1 = apto con carencias, 2 = apto, 3 = excelente. "interaccion" valora la adecuación a la tarea y al interlocutor imaginado.
${REGLAS(lang)}`;
  const user = `TAREA (${tarea.level}): ${tarea.titulo}. ${tarea.consigna} ${(tarea.puntos ?? []).join(" ")}\n\nTRANSCRIPCIÓN:\n${transcripcion.slice(0, 6000)}`;
  try {
    const out = await claudeStructured<RubricaOral & { nivel: Cefr; feedback: string }>({ system, user, schema: esquema(CRITERIOS_ORAL) });
    return { fuente: "claude", rubrica: Object.fromEntries(CRITERIOS_ORAL.map((c) => [c, out[c]])) as RubricaOral, nivel: out.nivel, feedback: out.feedback };
  } catch (e) {
    console.error("[correccion] oral sin IA", String(e));
    return pendiente;
  }
}

/** Rúbrica oral en los criterios de la escrita, para combinarlas en el nivel final (lib/nivelFinal). */
export const oralComoEscrita = (o: RubricaOral): Rubrica => ({
  adecuacion: o.interaccion, coherencia: o.fluidez, correccion: o.correccion, alcance: o.alcance,
});

/** Media por criterio de varias rúbricas (relativas cada una a su tarea, que es del nivel medido o vecino). */
export function mediaRubricas(rs: Rubrica[]): Rubrica | null {
  if (!rs.length) return null;
  return Object.fromEntries(
    CRITERIOS.map((c) => [c, { banda: rs.reduce((a, r) => a + (Number(r[c]?.banda) || 0), 0) / rs.length, evidencia: "" }])
  ) as Rubrica;
}
