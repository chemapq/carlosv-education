import { Cefr, MC_QUESTIONS } from "./questions";

export const CEFR_ORDER: Cefr[] = ["A1", "A2", "B1", "B2", "C1", "C2"];

export type BandStat = { level: Cefr; correct: number; total: number; acc: number };
export type MCResult = {
  byLevel: BandStat[];
  correct: number;
  total: number;
  percent: number;
  estimated: Cefr;
};

const PASS = 0.65; // umbral de dominio por banda

/**
 * Estima el nivel MCER a partir de las respuestas de opción múltiple.
 * El nivel estimado es la banda más alta superada de forma contigua (≥65%).
 */
type ScorableQ = { id: number; answer: number; level: Cefr };
export function scoreMC(answers: Record<number, number>, questions: ScorableQ[] = MC_QUESTIONS): MCResult {
  const bands = ["A1", "A2", "B1", "B2", "C1"] as Cefr[];
  const byLevel: BandStat[] = bands
    .map((level) => {
      const qs = questions.filter((q) => q.level === level);
      const correct = qs.filter((q) => answers[q.id] === q.answer).length;
      const total = qs.length;
      return { level, correct, total, acc: total ? correct / total : 0 };
    })
    .filter((b) => b.total > 0);

  const correct = byLevel.reduce((s, b) => s + b.correct, 0);
  const total = questions.length;
  const percent = total ? Math.round((correct / total) * 100) : 0;

  // Progresión contigua: subimos mientras se supere el umbral.
  let estimated: Cefr = "A1";
  let promoted = false;
  for (const b of byLevel) {
    if (b.acc >= PASS) {
      estimated = b.level;
      promoted = true;
    } else {
      // Banda parcial (≥40%) mantiene el nivel anterior como "frontera"; si no, paramos.
      break;
    }
  }
  // Si ni siquiera supera A1, queda en A1 (en progreso).
  if (!promoted && byLevel[0] && byLevel[0].acc < 0.4) estimated = "A1";

  return { byLevel, correct, total, percent, estimated };
}

type Info = { es: string; en: string };

const DESCRIPTIONS: Record<Cefr, Info> = {
  A1: {
    es: "Acceso. Comprendes y usas expresiones cotidianas y frases básicas para satisfacer necesidades concretas.",
    en: "Breakthrough. You understand and use everyday expressions and basic phrases for concrete needs.",
  },
  A2: {
    es: "Plataforma. Te comunicas en tareas sencillas y habituales sobre temas conocidos.",
    en: "Waystage. You communicate in simple, routine tasks on familiar topics.",
  },
  B1: {
    es: "Umbral. Te desenvuelves en la mayoría de situaciones de viaje y describes experiencias y planes.",
    en: "Threshold. You handle most travel situations and describe experiences and plans.",
  },
  B2: {
    es: "Avanzado. Interactúas con fluidez y naturalidad; entiendes textos complejos sobre temas concretos y abstractos.",
    en: "Vantage. You interact fluently and naturally; you understand complex texts on concrete and abstract topics.",
  },
  C1: {
    es: "Dominio operativo. Te expresas con fluidez y flexibilidad para fines sociales, académicos y profesionales.",
    en: "Effective proficiency. You express yourself fluently for social, academic and professional purposes.",
  },
  C2: {
    es: "Maestría. Comprendes con facilidad prácticamente todo y te expresas espontáneamente con gran precisión.",
    en: "Mastery. You understand virtually everything and express yourself spontaneously with precision.",
  },
};

export function levelDescription(level: Cefr, lang: string): string {
  const d = DESCRIPTIONS[level];
  return lang === "es" ? d.es : d.en;
}

/** Recomendación corta de siguiente paso según nivel (para resultados). */
export function nextStepKey(level: Cefr): "beginner" | "intermediate" | "advanced" {
  if (level === "A1" || level === "A2") return "beginner";
  if (level === "B1" || level === "B2") return "intermediate";
  return "advanced";
}
