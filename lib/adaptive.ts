// ============================================================
// Test adaptativo — Carlos V Education
// El chat de prospección define un OBJETIVO → PROFUNDIDAD del test.
// Objetivos serios (PCE, universidad) → test profundo; búsquedas
// superficiales (turista) → test soft.
// ============================================================

import { MC_QUESTIONS, MCQuestion, Cefr, IMG_QUESTIONS, LISTEN_QUESTIONS, VIDEO_QUESTIONS, ImageQuestion, ListenQuestion, VideoQuestion } from "./questions";

export type Objective = "turista" | "pce" | "cert_prof" | "vivir_trabajar" | "negocios" | "cultura" | "nacionalidad";
// "cert" = examen completo de certificación (no adaptativo por objetivo).
export type Depth = "soft" | "standard" | "deep" | "cert";

export const OBJECTIVES: { key: Objective; icon: string; i18n: string }[] = [
  { key: "turista", icon: "🎒", i18n: "obj.turista" },
  { key: "pce", icon: "🎓", i18n: "obj.pce" },
  { key: "cert_prof", icon: "🧰", i18n: "obj.cert_prof" },
  { key: "vivir_trabajar", icon: "🛂", i18n: "obj.vivir_trabajar" },
  { key: "nacionalidad", icon: "🇪🇸", i18n: "obj.nacionalidad" },
  { key: "negocios", icon: "📈", i18n: "obj.negocios" },
  { key: "cultura", icon: "🎭", i18n: "obj.cultura" },
];

export const OBJECTIVE_DEPTH: Record<Objective, Depth> = {
  turista: "soft",
  cultura: "soft",
  nacionalidad: "soft", // CCSE / DELE A2: basta con acreditar un nivel elemental
  negocios: "standard",
  vivir_trabajar: "standard",
  cert_prof: "standard",
  pce: "deep",
};

// Nº de preguntas por banda, frases de pronunciación y si incluye expresiones/escrito.
// soft (viaje corto / turista): elementos simples, solo A1 + algo de A2, sin gramática avanzada.
export const DEPTH_PLAN: Record<Depth, { expressions: boolean; written: boolean; pron: number; img: number; listen: number; video: number; counts: Partial<Record<Cefr, number>> }> = {
  soft: { expressions: false, written: false, pron: 1, img: 4, listen: 2, video: 0, counts: { A1: 10, A2: 5 } },
  standard: { expressions: true, written: true, pron: 2, img: 5, listen: 4, video: 0, counts: { A1: 10, A2: 12, B1: 13, B2: 8, C1: 2 } },
  deep: { expressions: true, written: true, pron: 3, img: 8, listen: 6, video: 0, counts: { A1: 99, A2: 99, B1: 99, B2: 99, C1: 99 } },
  // Certificación: examen exigente y muy audiovisual. Reponderado hacia niveles
  // altos (menos A1/A2, todo B2/C1) + banco completo de imagen/audio/vídeo (incluye
  // los ítems B1–C1 más difíciles, ordenados fácil→difícil).
  cert: { expressions: true, written: true, pron: 3, img: 12, listen: 12, video: 4, counts: { A1: 4, A2: 6, B1: 14, B2: 12, C1: 3 } },
};

/** Preguntas de imagen, audio y vídeo según profundidad (las más simples primero). */
export function adaptiveImages(count: number): ImageQuestion[] {
  return IMG_QUESTIONS.slice(0, Math.max(0, count));
}
export function adaptiveListen(count: number): ListenQuestion[] {
  return LISTEN_QUESTIONS.slice(0, Math.max(0, count));
}
export function adaptiveVideo(count: number): VideoQuestion[] {
  return VIDEO_QUESTIONS.slice(0, Math.max(0, count));
}

const LEVELS: Cefr[] = ["A1", "A2", "B1", "B2", "C1"];

/** Selecciona el subconjunto de preguntas MC según la profundidad. */
export function adaptiveQuestions(depth: Depth): MCQuestion[] {
  const counts = DEPTH_PLAN[depth].counts;
  const out: MCQuestion[] = [];
  for (const level of LEVELS) {
    const qs = MC_QUESTIONS.filter((q) => q.level === level);
    out.push(...qs.slice(0, counts[level] ?? 0));
  }
  return out.sort((a, b) => a.id - b.id);
}

export function depthFor(objective?: string): Depth {
  return OBJECTIVE_DEPTH[(objective as Objective)] ?? "standard";
}

// Objetivo → servicios recomendados (ids del catálogo/config) para la cotización
export const OBJECTIVE_SERVICES: Record<Objective, string[]> = {
  turista: ["cert", "curso-online"],
  cultura: ["cert", "curso-online"],
  nacionalidad: ["cert", "curso-online", "plan-llegada"],
  negocios: ["cert", "curso-online", "plan-llegada"],
  vivir_trabajar: ["cert", "curso-online", "plan-llegada", "homologacion"],
  cert_prof: ["cert", "curso-online", "cert-prof", "plan-llegada"],
  pce: ["cert", "curso-online", "pce", "plan-llegada"],
};

export function recommendedServiceIds(objective?: string): string[] {
  return OBJECTIVE_SERVICES[(objective as Objective)] ?? ["cert", "curso-online"];
}
