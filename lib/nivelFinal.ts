// ============================================================
// Nivel final = comprensión (test adaptativo) + expresión escrita (rúbrica DELE).
// · Rúbrica: 4 criterios (adecuación, coherencia, corrección, alcance), bandas 0–3
//   relativas al nivel objetivo, que es el medido en comprensión: 2 = alcanza el
//   nivel, 3 = lo supera con holgura, 1 = no lo alcanza, 0 = fuera de tarea.
// · La media P de las bandas se pasa a la escala logit del motor:
//   θ_expresión = b(nivel objetivo) + 0,75·(P − 2), acotado a [−1,5, +0,75]
//   (una tarea escrita sube como mucho ¾ de banda: con la media ponderada, solo
//   cruza al nivel siguiente quien ya estaba en la parte alta del suyo).
// · θ_final = (2·θ_comprensión + θ_expresión) / 3: la comprensión pesa el doble
//   porque se apoya en ~30 respuestas; la redacción es una sola tarea.
// · Revisión humana recomendada si comprensión y expresión difieren ≥ 1 nivel
//   o la redacción parece fuera de tarea (P < 1).
// La pronunciación y las expresiones idiomáticas son orientativas: no entran.
// ============================================================

import { B, levelFromTheta, sublevelFromTheta } from "./adaptiveEngine";
import type { Cefr } from "./questions";

export const CRITERIOS = ["adecuacion", "coherencia", "correccion", "alcance"] as const;
export type Criterio = (typeof CRITERIOS)[number];
export type Rubrica = Record<Criterio, { banda: number; evidencia: string }>;

const NIVELES: Cefr[] = ["A1", "A2", "B1", "B2", "C1", "C2"];

export type NivelFinal = {
  nivel: Cefr;
  subnivel: string;
  theta: number;
  comprension: Cefr;
  expresion: Cefr | null;
  mediaBandas: number | null;
  revisar: boolean;
};

export function nivelFinal(opts: { thetaComprension?: number | null; nivelComprension: Cefr; rubrica?: Rubrica | null }): NivelFinal {
  const tc = typeof opts.thetaComprension === "number" ? opts.thetaComprension : B[opts.nivelComprension];
  const comprension = levelFromTheta(tc);
  const bandas = opts.rubrica ? CRITERIOS.map((c) => Math.max(0, Math.min(3, Number(opts.rubrica![c]?.banda) || 0))) : null;
  if (!bandas) {
    return { nivel: comprension, subnivel: sublevelFromTheta(tc), theta: tc, comprension, expresion: null, mediaBandas: null, revisar: false };
  }
  const P = bandas.reduce((a, b) => a + b, 0) / bandas.length;
  const te = B[opts.nivelComprension] + Math.max(-1.5, Math.min(0.75, 0.75 * (P - 2)));
  const theta = (2 * tc + te) / 3;
  const expresion = levelFromTheta(te);
  const revisar = Math.abs(NIVELES.indexOf(expresion) - NIVELES.indexOf(comprension)) >= 1 || P < 1;
  return { nivel: levelFromTheta(theta), subnivel: sublevelFromTheta(theta), theta, comprension, expresion, mediaBandas: Math.round(P * 100) / 100, revisar };
}

/** Sin IA: bandas aproximadas a partir del nivel heurístico del texto frente al objetivo. */
export function rubricaHeuristica(nivelTexto: Cefr, objetivo: Cefr): Rubrica {
  const banda = Math.max(0, Math.min(3, 2 + NIVELES.indexOf(nivelTexto) - NIVELES.indexOf(objetivo)));
  const r = {} as Rubrica;
  for (const c of CRITERIOS) r[c] = { banda, evidencia: "Estimación automática sin IA (señales de tiempos verbales, conectores y longitud)." };
  return r;
}
