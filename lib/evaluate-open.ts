// ============================================================
// Evaluación heurística de respuestas abiertas (Sección 2 y 3).
// Fallback determinista cuando no hay Claude. Detrás de /api/evaluar
// se enriquece con Claude (nivel MCER + feedback) si hay clave.
// ============================================================

import { Cefr } from "./questions";
import { normalize } from "./text";

// Palabras clave esperadas por expresión idiomática (Sección 2)
const EXPR_KEYS: Record<number, string[]> = {
  76: ["caro", "cara", "dinero", "mucho", "cuesta", "costoso", "precio", "carisimo"],
  77: ["comer", "comido", "comida", "beber", "mucho", "saciar", "hartar", "lleno", "atracon", "atiborrar"],
  78: ["dinero", "sin", "pobre", "arruinad", "blanca", "fondos", "euros", "pasta", "quebrad"],
  79: ["adicto", "aficion", "viciad", "engancha", "obsesion", "dependencia", "gusta", "vicio"],
  80: ["amigos", "amig", "inseparable", "unid", "cercan", "junt", "amistad", "compenetrad", "intim"],
};

export type ExprEval = { id: number; ok: boolean; matched: string[] };

export function scoreExpression(id: number, userText: string): ExprEval {
  const keys = EXPR_KEYS[id] ?? [];
  const t = normalize(userText);
  if (!t.trim()) return { id, ok: false, matched: [] };
  const matched = keys.filter((k) => t.includes(k));
  return { id, ok: matched.length > 0, matched };
}

// --- Texto escrito (Sección 3): señales lingüísticas → banda orientativa ---
const SUBJUNCTIVE = ["sea", "seas", "tenga", "haga", "hagas", "vaya", "pueda", "puedas", "fuera", "fueras", "hubiera", "hubieras", "tuviera", "estudie", "estudies", "salga", "venga", "diga", "quiera", "llegue", "ayude"];
const PAST_MARKERS = ["aba", "ía", "ió", "aron", "ieron", "amos", "iste", "imos"]; // sufijos imperf/pretérito
const PERFECT = ["he ", "ha ", "han ", "hemos ", "había ", "habían "];
const CONNECTORS = ["aunque", "sin embargo", "por lo tanto", "mientras", "cuando", "porque", "ya que", "además", "aun asi", "no obstante", "por eso", "es decir", "a pesar"];
const CONDITIONAL = ["ría", "rías", "ríamos", "rían", "habría"];

export type WrittenEval = {
  wordCount: number;
  band: Cefr;
  signals: { past: boolean; subjunctive: boolean; connectors: boolean; conditional: boolean; perfect: boolean; richness: number };
};

export function scoreWritten(text: string): WrittenEval {
  const norm = normalize(text);
  const words = norm.split(" ").filter(Boolean);
  const wc = words.length;
  const lower = " " + text.toLowerCase() + " ";

  const subjunctive = SUBJUNCTIVE.some((w) => words.includes(w));
  const past = PAST_MARKERS.some((suf) => words.some((w) => w.length > 4 && w.endsWith(normalize(suf))));
  const perfect = PERFECT.some((p) => lower.includes(p));
  const connectors = CONNECTORS.some((c) => lower.includes(c));
  const conditional = CONDITIONAL.some((suf) => words.some((w) => w.length > 5 && w.endsWith(normalize(suf))));
  const richness = wc ? new Set(words).size / wc : 0;

  let band: Cefr = "A1";
  const complexity = [past, perfect, connectors, subjunctive, conditional].filter(Boolean).length;
  if (wc >= 60 && (subjunctive || conditional) && connectors && complexity >= 3) band = "C1";
  else if (wc >= 45 && complexity >= 3) band = "B2";
  else if (wc >= 30 && (past || perfect) && complexity >= 2) band = "B1";
  else if (wc >= 18 && complexity >= 1) band = "A2";
  else band = "A1";

  return { wordCount: wc, band, signals: { past, subjunctive, connectors, conditional, perfect, richness: Math.round(richness * 100) / 100 } };
}
