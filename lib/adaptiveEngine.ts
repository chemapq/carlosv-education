// ============================================================
// Motor adaptativo — Fase A (Rasch-lite por destreza)
// Implementa la propuesta del informe de investigación: perfila al usuario,
// mantiene una habilidad θ POR DESTREZA, y en cada paso elige el ítem más
// informativo (dificultad ≈ θ) de la destreza menos medida, ponderando por el
// objetivo declarado. Devuelve un PERFIL desigual (spiky), no una nota única.
//
// "Rasch-lite": sin banco pre-calibrado usamos dificultad estimada a priori
// (del nivel MCER del ítem) y una actualización online tipo Elo/Rasch de θ.
// Cuando haya datos de uso, se sustituye por IRT calibrado (Fase B).
// ============================================================

import {
  MC_QUESTIONS,
  IMG_QUESTIONS,
  LISTEN_QUESTIONS,
  VIDEO_QUESTIONS,
  type Cefr,
  type MCQuestion,
  type ImageQuestion,
  type ListenQuestion,
  type VideoQuestion,
} from "./questions";

export type Skill = "gramatica" | "vocabulario" | "auditiva" | "audiovisual";
export const SKILLS: Skill[] = ["gramatica", "vocabulario", "auditiva", "audiovisual"];

export const SKILL_LABEL: Record<Skill, string> = {
  gramatica: "Gramática y uso",
  vocabulario: "Vocabulario",
  auditiva: "Comprensión auditiva",
  audiovisual: "Comprensión audiovisual",
};
export const SKILL_ICON: Record<Skill, string> = { gramatica: "✍️", vocabulario: "🔤", auditiva: "🎧", audiovisual: "🎬" };

// Dificultad a priori (parámetro b) a partir del nivel MCER del ítem.
const B: Record<Cefr, number> = { A1: -2, A2: -1, B1: 0, B2: 1, C1: 2, C2: 2.6 };
const D = 1.7; // factor de escala logístico habitual en IRT

export type AdaptiveItem = {
  id: number;
  skill: Skill;
  b: number;
  kind: "mc" | "img" | "listen" | "video";
  q: MCQuestion | ImageQuestion | ListenQuestion | VideoQuestion;
  answer: number;
};

function buildPool(): AdaptiveItem[] {
  const out: AdaptiveItem[] = [];
  MC_QUESTIONS.forEach((q) => out.push({ id: q.id, skill: "gramatica", b: B[q.level], kind: "mc", q, answer: q.answer }));
  IMG_QUESTIONS.forEach((q) => out.push({ id: q.id, skill: "vocabulario", b: B[q.level], kind: "img", q, answer: q.answer }));
  LISTEN_QUESTIONS.forEach((q) => out.push({ id: q.id, skill: "auditiva", b: B[q.level], kind: "listen", q, answer: q.answer }));
  VIDEO_QUESTIONS.forEach((q) => out.push({ id: q.id, skill: "audiovisual", b: B[q.level], kind: "video", q, answer: q.answer }));
  return out;
}

export type SkillState = { theta: number; count: number; correct: number };
export type AdaptiveState = {
  items: AdaptiveItem[];
  asked: number[];
  skills: Record<Skill, SkillState>;
  objective: string;
};

// El objetivo declarado pondera qué destrezas priorizar (más ítems).
const PRIORITY: Record<string, Partial<Record<Skill, number>>> = {
  turista: { auditiva: 1.4, vocabulario: 1.2 },
  cultura: { audiovisual: 1.3, vocabulario: 1.2 },
  nacionalidad: { auditiva: 1.2, gramatica: 1.1 },
  pce: { gramatica: 1.3, audiovisual: 1.1 },
  vivir_trabajar: { gramatica: 1.2, auditiva: 1.2 },
  negocios: { gramatica: 1.2, auditiva: 1.1 },
  cert_prof: { gramatica: 1.2 },
};

export function initState(theta0: number, objective: string): AdaptiveState {
  const skills = {} as Record<Skill, SkillState>;
  for (const s of SKILLS) skills[s] = { theta: theta0, count: 0, correct: 0 };
  return { items: buildPool(), asked: [], skills, objective };
}

const prob = (theta: number, b: number) => 1 / (1 + Math.exp(-D * (theta - b)));

/** Siguiente ítem: destreza menos medida (ponderada por objetivo) + ítem con b≈θ. */
export function nextItem(st: AdaptiveState, maxItems = 18): AdaptiveItem | null {
  if (st.asked.length >= maxItems) return null;
  const w = PRIORITY[st.objective] || {};
  let bestSkill: Skill | null = null;
  let bestScore = Infinity;
  for (const s of SKILLS) {
    const hasItems = st.items.some((it) => it.skill === s && !st.asked.includes(it.id));
    if (!hasItems) continue;
    const score = st.skills[s].count / (w[s] ?? 1); // menor = menos medida / más prioritaria
    if (score < bestScore) {
      bestScore = score;
      bestSkill = s;
    }
  }
  if (!bestSkill) return null;
  const theta = st.skills[bestSkill].theta;
  const cand = st.items
    .filter((it) => it.skill === bestSkill && !st.asked.includes(it.id))
    .sort((a, b) => Math.abs(a.b - theta) - Math.abs(b.b - theta));
  return cand[0] ?? null;
}

/** Registra la respuesta y actualiza θ de la destreza (Elo/Rasch online). */
export function applyAnswer(st: AdaptiveState, item: AdaptiveItem, chosen: number): AdaptiveState {
  const correct = chosen === item.answer;
  const ss = st.skills[item.skill];
  const P = prob(ss.theta, item.b);
  const K = 0.8 / (1 + 0.08 * ss.count); // paso decreciente con el nº de respuestas
  const theta = Math.max(-3, Math.min(3, ss.theta + K * ((correct ? 1 : 0) - P)));
  return {
    ...st,
    asked: [...st.asked, item.id],
    skills: { ...st.skills, [item.skill]: { theta, count: ss.count + 1, correct: ss.correct + (correct ? 1 : 0) } },
  };
}

/** Parada: todas las destrezas con banco alcanzan un mínimo, o se llega al máximo. */
export function isDone(st: AdaptiveState, maxItems = 18, minPerSkill = 3): boolean {
  if (st.asked.length >= maxItems) return true;
  return SKILLS.every((s) => {
    const hasItems = st.items.some((it) => it.skill === s);
    return !hasItems || st.skills[s].count >= minPerSkill;
  });
}

export function levelFromTheta(t: number): Cefr {
  if (t < -1.5) return "A1";
  if (t < -0.5) return "A2";
  if (t < 0.5) return "B1";
  if (t < 1.5) return "B2";
  return "C1";
}

// θ (−3..3) → porcentaje 0–100 para barras del perfil.
export function thetaToPct(t: number): number {
  return Math.round(((t + 3) / 6) * 100);
}

export function buildProfile(st: AdaptiveState) {
  const perSkill = SKILLS.map((s) => ({
    skill: s,
    theta: st.skills[s].theta,
    level: levelFromTheta(st.skills[s].theta),
    pct: thetaToPct(st.skills[s].theta),
    count: st.skills[s].count,
    correct: st.skills[s].correct,
  }));
  const measured = perSkill.filter((x) => x.count > 0);
  const avg = measured.length ? measured.reduce((a, b) => a + b.theta, 0) / measured.length : 0;
  return { perSkill, global: levelFromTheta(avg), avgTheta: avg };
}
