// ============================================================
// Banco asistido por IA (informe del 23/10, 2.1.B): Claude redacta preguntas por nivel y destreza,
// quedan «pendiente» en la bandeja (/docente → Banco) y solo las que aprueba Desarrollo Académico
// entran en el test (/api/banco → motor). Ids de las aprobadas: 100000 + id de la propuesta.
// ============================================================

import { claudeAvailable, claudeStructured } from "./claude";
import { mezclar } from "./banco";
import { query } from "./pg";
import type { CVItem } from "./bancoCV";
import type { Cefr } from "./questions";

export type Destreza = "gramatica" | "lectora" | "auditiva";
export type Formato = "cerrada" | "abierta";
// Lo que guarda la propuesta: la correcta va aparte para poder editarla antes de aprobar.
export type Propuesta = {
  instr: string;
  prompt: string;
  context?: string;
  text?: string; // lectora
  guion?: string; // auditiva: se lee con la voz del navegador
  ok?: string;
  mal?: string[];
  accept?: string[];
  pcic: string;
};

const OFFSET = 100000;
const NIVELES: Cefr[] = ["A1", "A2", "B1", "B2", "C1", "C2"];

const esquema = (formato: Formato, destreza: Destreza) => ({
  type: "object",
  additionalProperties: false,
  required: ["preguntas"],
  properties: {
    preguntas: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["instr", "prompt", "pcic", ...(formato === "cerrada" ? ["ok", "mal"] : ["accept"]), ...(destreza === "lectora" ? ["text"] : destreza === "auditiva" ? ["guion"] : [])],
        properties: {
          instr: { type: "string" },
          prompt: { type: "string" },
          context: { type: "string" },
          pcic: { type: "string" },
          ...(destreza === "lectora" ? { text: { type: "string" } } : {}),
          ...(destreza === "auditiva" ? { guion: { type: "string" } } : {}),
          ...(formato === "cerrada" ? { ok: { type: "string" }, mal: { type: "array", items: { type: "string" } } } : { accept: { type: "array", items: { type: "string" } } }),
        },
      },
    },
  },
});

export async function generar(nivel: Cefr, destreza: Destreza, formato: Formato, cantidad: number, tema: string, autor: string) {
  if (!claudeAvailable()) throw new Error("sin_ia");
  if (!NIVELES.includes(nivel)) throw new Error("nivel");
  const n = Math.max(1, Math.min(10, Math.round(cantidad) || 5));
  const tipo =
    destreza === "gramatica" ? "gramática y uso de la lengua"
      : destreza === "lectora" ? "comprensión lectora (cada pregunta con su propio texto breve en «text», 60–180 palabras según el nivel)"
        : "comprensión auditiva (cada pregunta con su «guion»: un monólogo o diálogo breve que se leerá en voz alta, 60–160 palabras)";
  const formatoTxt =
    formato === "cerrada"
      ? "opción múltiple: «ok» es la única respuesta correcta y «mal» trae exactamente 3 distractores verosímiles pero inequívocamente incorrectos en cualquier variedad del español. Los distractores son errores típicos del MISMO contenido (si se mide imperfecto frente a indefinido, otros tiempos del pasado o la forma equivocada de ese contraste), nunca formas que un alumno del nivel descarta sin pensar"
      : "respuesta abierta breve (hueco de una o pocas palabras, o una frase corregida): «accept» lista TODAS las respuestas válidas, sin puntuación final";
  const system = `Eres autor de ítems del test de nivel de español de la escuela Carlos V. Sigues el MCER y el Plan Curricular del Instituto Cervantes (PCIC).
Redacta ${n} preguntas originales de ${tipo}, nivel ${nivel}, en formato ${formatoTxt}.
Reglas: no copies ítems de exámenes oficiales (DELE, SIELE); usa «____» para el hueco; «instr» es la instrucción breve en español («Elige la opción correcta», «Completa el hueco»…); «pcic» nombra el contenido del PCIC que mide; varía temas y estructuras; el contenido debe corresponder a ${nivel} y no a un nivel superior.${tema ? `\nTema o contenido pedido: ${tema.slice(0, 200)}` : ""}`;
  const out = await claudeStructured<{ preguntas: Propuesta[] }>({ system, user: `Genera las ${n} preguntas.`, schema: esquema(formato, destreza), maxTokens: 8000 });
  const validas = out.preguntas.filter((p) => p.prompt && (formato === "cerrada" ? p.ok && p.mal?.length === 3 : p.accept?.length)).slice(0, n);
  for (const p of validas) {
    await query(`insert into banco_propuestas (nivel, destreza, item, creado_por) values ($1, $2, $3::jsonb, $4)`, [nivel, destreza, JSON.stringify(p), autor]);
  }
  return validas.length;
}

/** Propuesta aprobada → pregunta del motor (CVItem). */
export function aItem(r: { id: number; nivel: Cefr; destreza: Destreza; item: Propuesta }): CVItem {
  const p = r.item;
  const id = OFFSET + r.id;
  const base: CVItem = {
    id, level: r.nivel, skill: r.destreza, instr: p.instr, prompt: p.prompt, context: p.context || undefined,
    text: r.destreza === "lectora" ? p.text : undefined,
    audio: r.destreza === "auditiva" && p.guion ? { src: null, guion: p.guion, rate: 1 } : undefined,
  };
  return p.accept?.length ? { ...base, accept: p.accept } : { ...base, ...mezclar(id, p.ok ?? "", p.mal ?? []) };
}

export async function aprobadas(): Promise<CVItem[]> {
  const rows = await query(`select id, nivel, destreza, item from banco_propuestas where estado = 'aprobada' order by id`);
  return rows.map((r) => aItem(r as never));
}
