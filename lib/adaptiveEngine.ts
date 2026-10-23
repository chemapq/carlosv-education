// ============================================================
// Motor adaptativo (CAT) — modelo de Rasch con estimación EAP
// · Escala logit: dificultad a priori b del nivel MCER del ítem (hasta tener
//   banco calibrado; scripts/calibrar-banco.ts la recalcula con respuestas reales).
// · Nivel GLOBAL: EAP con todas las respuestas (θ y su error estándar).
//   Perfil por destreza: EAP de cada destreza con previa centrada en el global
//   (con pocas respuestas por destreza no se dispara).
// · Selección: destreza menos medida (ponderada por objetivo) y, dentro de ella,
//   azar entre los 5 ítems más informativos (b ≈ θ) → control de exposición.
//   Los ítems vistos en intentos anteriores se excluyen (no se memorizan).
// · Parada (con mínimo de ítems y cobertura de destrezas): EE ≤ 0,35 como los tests
//   de referencia (Linguaskill, Oxford Placement), o antes si el intervalo del 90 %
//   de θ cae entero dentro de una banda MCER (clasificación ya segura); o máximo de ítems.
// Interfaz pública estable: initState, nextItem, applyAnswer, isDone, buildProfile.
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
import { BANCO_GRAMATICA, BANCO_VOCABULARIO, BANCO_LECTORA, type ReadingQuestion } from "./banco";
import { BANCO_CV, acepta, type CVItem } from "./bancoCV";
// Dificultades calibradas con respuestas reales (scripts/calibrar-banco.ts); vacío = a priori por nivel.
import CALIBRACION from "./calibracion.json";
const CAL = CALIBRACION as Record<string, number>;

export type Skill = "gramatica" | "vocabulario" | "lectora" | "auditiva" | "audiovisual";
export const SKILLS: Skill[] = ["gramatica", "vocabulario", "lectora", "auditiva", "audiovisual"];

export const SKILL_LABEL: Record<Skill, string> = {
  gramatica: "Gramática y uso",
  vocabulario: "Vocabulario",
  lectora: "Comprensión lectora",
  auditiva: "Comprensión auditiva",
  audiovisual: "Comprensión audiovisual",
};
export const SKILL_ICON: Record<Skill, string> = { gramatica: "✍️", vocabulario: "🔤", lectora: "📖", auditiva: "🎧", audiovisual: "🎬" };

// Dificultad a priori por nivel (centro de la banda). Bandas de 1 logit; cortes en los puntos medios.
export const B: Record<Cefr, number> = { A1: -2.5, A2: -1.5, B1: -0.5, B2: 0.5, C1: 1.5, C2: 2.5 };
const LEVELS: Cefr[] = ["A1", "A2", "B1", "B2", "C1", "C2"];

export type AdaptiveItem = {
  id: number;
  skill: Skill;
  b: number;
  kind: "mc" | "img" | "listen" | "video" | "read" | "cv";
  q: MCQuestion | ImageQuestion | ListenQuestion | VideoQuestion | ReadingQuestion | CVItem;
  answer: number; // índice de la opción correcta; -1 en las preguntas abiertas
  accept?: string[]; // pregunta abierta: respuestas válidas
};

/** Pregunta del banco de Carlos V (lib/bancoCV) o aprobada en la bandeja de revisión (/api/banco) como ítem del motor. */
export const itemDeCV = (q: CVItem): AdaptiveItem => ({
  id: q.id, skill: q.skill, b: CAL[q.id] ?? B[q.level], kind: "cv", q, answer: q.answer ?? -1, accept: q.accept,
});

export function buildPool(): AdaptiveItem[] {
  const out: AdaptiveItem[] = [];
  const add = (q: { id: number; level: Cefr; answer: number }, skill: Skill, kind: AdaptiveItem["kind"]) =>
    out.push({ id: q.id, skill, b: CAL[q.id] ?? B[q.level], kind, q: q as AdaptiveItem["q"], answer: q.answer });
  MC_QUESTIONS.forEach((q) => add(q, "gramatica", "mc"));
  BANCO_GRAMATICA.forEach((q) => add(q, "gramatica", "mc"));
  BANCO_VOCABULARIO.forEach((q) => add(q, "vocabulario", "mc"));
  IMG_QUESTIONS.forEach((q) => add(q, "vocabulario", "img"));
  BANCO_LECTORA.forEach((q) => add(q, "lectora", "read"));
  LISTEN_QUESTIONS.forEach((q) => add(q, "auditiva", "listen"));
  VIDEO_QUESTIONS.forEach((q) => add(q, "audiovisual", "video"));
  BANCO_CV.forEach((q) => out.push(itemDeCV(q)));
  return out;
}

export type Respuesta = { id: number; skill: Skill; b: number; correct: boolean };
export type SkillState = { theta: number; se: number; count: number; correct: number };
export type AdaptiveState = {
  items: AdaptiveItem[];
  asked: number[];
  respuestas: Respuesta[];
  theta0: number;
  global: { theta: number; se: number };
  skills: Record<Skill, SkillState>;
  objective: string;
};

// Parámetros de la prueba
export const MIN_ITEMS = 15;
export const MAX_ITEMS = 32;
export const SE_OBJETIVO = 0.35;
export const MIN_POR_DESTREZA = 2;
const SD_PREVIA = 1.2; // incertidumbre inicial sobre el nivel declarado
const SD_PREVIA_DESTREZA = 0.8; // las destrezas se parecen al global salvo evidencia en contra

// El objetivo declarado pondera qué destrezas priorizar (más ítems).
const PRIORITY: Record<string, Partial<Record<Skill, number>>> = {
  turista: { auditiva: 1.4, vocabulario: 1.2 },
  cultura: { audiovisual: 1.3, lectora: 1.2, vocabulario: 1.2 },
  nacionalidad: { auditiva: 1.2, lectora: 1.2, gramatica: 1.1 },
  pce: { gramatica: 1.3, lectora: 1.3, audiovisual: 1.1 },
  vivir_trabajar: { gramatica: 1.2, auditiva: 1.2, lectora: 1.1 },
  negocios: { gramatica: 1.2, lectora: 1.2, auditiva: 1.1 },
  cert_prof: { gramatica: 1.2, lectora: 1.2 },
};

const prob = (theta: number, b: number) => 1 / (1 + Math.exp(-(theta - b)));

// EAP sobre una rejilla: media y desviación de la posterior (previa normal × verosimilitud Rasch).
const GRID = Array.from({ length: 161 }, (_, i) => -4 + i * 0.05);
export function eap(resp: { b: number; correct: boolean }[], mu: number, sd: number): { theta: number; se: number } {
  let sw = 0, st = 0, st2 = 0;
  for (const t of GRID) {
    let logL = -((t - mu) ** 2) / (2 * sd * sd);
    for (const r of resp) {
      const p = prob(t, r.b);
      logL += Math.log(r.correct ? p : 1 - p);
    }
    const w = Math.exp(logL);
    sw += w; st += w * t; st2 += w * t * t;
  }
  const theta = st / sw;
  return { theta, se: Math.sqrt(Math.max(st2 / sw - theta * theta, 0)) };
}

/** `vistos`: ids respondidos en intentos anteriores; se excluyen mientras quede banco suficiente.
 *  `extra`: preguntas aprobadas en la bandeja de revisión (se suman al banco fijo). */
export function initState(theta0: number, objective: string, vistos: number[] = [], extra: CVItem[] = []): AdaptiveState {
  const todos = [...buildPool(), ...extra.map(itemDeCV)];
  const nuevos = todos.filter((it) => !vistos.includes(it.id));
  // Si un alumno repite muchas veces y el banco se agota, se reutilizan los más antiguos.
  const items = nuevos.length >= MAX_ITEMS * 2 ? nuevos : todos;
  const skills = {} as Record<Skill, SkillState>;
  for (const s of SKILLS) skills[s] = { theta: theta0, se: SD_PREVIA, count: 0, correct: 0 };
  return { items, asked: [], respuestas: [], theta0, global: { theta: theta0, se: SD_PREVIA }, skills, objective };
}

/** Siguiente ítem: destreza menos medida (ponderada por objetivo) + azar entre los 5 con b más cercano a θ. */
export function nextItem(st: AdaptiveState, maxItems = MAX_ITEMS, azar: () => number = Math.random): AdaptiveItem | null {
  if (st.asked.length >= maxItems) return null;
  const w = PRIORITY[st.objective] || {};
  let bestSkill: Skill | null = null;
  let bestScore = Infinity;
  for (const s of SKILLS) {
    if (!st.items.some((it) => it.skill === s && !st.asked.includes(it.id))) continue;
    const score = st.skills[s].count / (w[s] ?? 1); // menor = menos medida / más prioritaria
    if (score < bestScore) {
      bestScore = score;
      bestSkill = s;
    }
  }
  if (!bestSkill) return null;
  const theta = st.global.theta;
  const cand = st.items
    .filter((it) => it.skill === bestSkill && !st.asked.includes(it.id))
    .sort((a, b) => Math.abs(a.b - theta) - Math.abs(b.b - theta))
    .slice(0, 5);
  const it = cand[Math.floor(azar() * cand.length)];
  return it ? barajarOpciones(it, azar) : null;
}

/** Orden de opciones nuevo en cada aparición: la posición de la correcta no se puede aprender. */
function barajarOpciones(it: AdaptiveItem, azar: () => number): AdaptiveItem {
  const opts = (it.q as { options?: string[] }).options;
  if (!opts) return it; // pregunta abierta
  const idx = opts.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return { ...it, q: { ...it.q, options: idx.map((i) => opts[i]) } as AdaptiveItem["q"], answer: idx.indexOf(it.answer) };
}

/** Registra la respuesta y reestima global y destreza por EAP. */
export const esCorrecta = (item: AdaptiveItem, chosen: number | string) =>
  item.accept ? acepta(item.accept, String(chosen)) : chosen === item.answer;

export function applyAnswer(st: AdaptiveState, item: AdaptiveItem, chosen: number | string): AdaptiveState {
  const correct = esCorrecta(item, chosen);
  const respuestas = [...st.respuestas, { id: item.id, skill: item.skill, b: item.b, correct }];
  const global = eap(respuestas, st.theta0, SD_PREVIA);
  const skills = { ...st.skills };
  for (const s of SKILLS) {
    const rs = respuestas.filter((r) => r.skill === s);
    const e = rs.length ? eap(rs, global.theta, SD_PREVIA_DESTREZA) : { theta: global.theta, se: SD_PREVIA_DESTREZA };
    skills[s] = { theta: e.theta, se: e.se, count: rs.length, correct: rs.filter((r) => r.correct).length };
  }
  return { ...st, asked: [...st.asked, item.id], respuestas, global, skills };
}

/** Parada: máximo de ítems, o precisión suficiente con mínimo de ítems y cobertura de destrezas. */
export function isDone(st: AdaptiveState, maxItems = MAX_ITEMS, minPerSkill = MIN_POR_DESTREZA): boolean {
  if (st.asked.length >= maxItems) return true;
  if (!st.items.some((it) => !st.asked.includes(it.id))) return true;
  if (st.asked.length < MIN_ITEMS) return false;
  const { theta, se } = st.global;
  const clasificado = levelFromTheta(theta - 1.645 * se) === levelFromTheta(theta + 1.645 * se);
  if (se > SE_OBJETIVO && !clasificado) return false;
  return SKILLS.every((s) => !st.items.some((it) => it.skill === s) || st.skills[s].count >= minPerSkill);
}

export function levelFromTheta(t: number): Cefr {
  const i = Math.floor(t - B.A1 + 0.5); // bandas de 1 logit centradas en B
  return LEVELS[Math.max(0, Math.min(LEVELS.length - 1, i))];
}

/** Subnivel: mitad baja (.1) o alta (.2) de la banda, como A2.1/A2.2 del Instituto Cervantes. */
export function sublevelFromTheta(t: number): string {
  const lvl = levelFromTheta(t);
  return `${lvl}.${t < B[lvl] ? 1 : 2}`;
}

// θ (−3..3 logit) → porcentaje 0–100 para barras del perfil.
export function thetaToPct(t: number): number {
  return Math.round(Math.max(0, Math.min(1, (t + 3) / 6)) * 100);
}

export function buildProfile(st: AdaptiveState) {
  const perSkill = SKILLS.map((s) => ({
    skill: s,
    theta: st.skills[s].theta,
    se: st.skills[s].se,
    level: levelFromTheta(st.skills[s].theta),
    pct: thetaToPct(st.skills[s].theta),
    count: st.skills[s].count,
    correct: st.skills[s].correct,
  }));
  return {
    perSkill,
    global: levelFromTheta(st.global.theta),
    sublevel: sublevelFromTheta(st.global.theta),
    avgTheta: st.global.theta, // nombre histórico: es el θ global (EAP), no una media
    se: st.global.se,
    items: st.asked.length,
  };
}
