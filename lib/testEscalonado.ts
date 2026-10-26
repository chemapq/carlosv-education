// ============================================================
// Test de nivel por fases (correo de Carlos V, 26/10/2026). Sustituye al adaptativo en /test-adaptativo.
// 1. Gramática: niveles A1 → C2 en orden; POR_NIVEL preguntas al azar de cada uno (las de Carlos V más las
//    aprobadas en la bandeja de IA). Con APROBAR_NIVEL aciertos se sube al siguiente; si no, se para.
// 2. Comprensión lectora y 3. auditiva: bloques A1-A2, B1-B2, C1-C2 de 3 preguntas; con 2 de 3 se
//    desbloquea el siguiente bloque.
// Nivel de cada parte: gramática = el último nivel superado; lectura y audición = bloque superado con
// 3/3 → nivel alto del bloque (A2, B2, C2), con 2/3 → nivel bajo (A1, B1, C1). Sin superar nada: A1.
// Nivel provisional = la mediana de las tres partes; con él se elige la única tarea escrita y oral.
// ============================================================

import { BLOQUES, LECTURA_BLOQUES, AUDICION_BLOQUES, GRAMATICA_POR_NIVEL, acepta, type Bloque, type CVItem } from "./bancoCV";
import type { Cefr } from "./questions";

export const NIVELES: Cefr[] = ["A1", "A2", "B1", "B2", "C1", "C2"];
export const POR_NIVEL = 5; // preguntas de gramática por nivel
export const APROBAR_NIVEL = 3; // aciertos para subir de nivel en gramática
export const APROBAR_BLOQUE = 2; // de 3, para desbloquear el siguiente bloque

export type Parte = "gramatica" | "lectora" | "auditiva";
export const PARTES: Parte[] = ["gramatica", "lectora", "auditiva"];
const NIVEL_BLOQUE: Record<Bloque, [Cefr, Cefr]> = { A: ["A1", "A2"], B: ["B1", "B2"], C: ["C1", "C2"] };

export type Respuesta = { id: number; parte: Parte; tramo: string; pregunta: string; elegida: string; correcta: boolean };
export type Estado = {
  parte: Parte;
  paso: number; // índice del nivel (gramática) o del bloque (lectura, audición)
  cola: CVItem[]; // preguntas que faltan del paso actual
  aciertosPaso: number;
  respuestas: Respuesta[];
  niveles: Partial<Record<Parte, Cefr>>;
  extra: CVItem[]; // aprobadas en la bandeja (solo gramática)
  azar: () => number;
};

const barajar = <T,>(xs: T[], azar: () => number) => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
// Orden de opciones nuevo en cada aparición (la correcta no se aprende por la posición).
const barajarOpciones = (q: CVItem, azar: () => number): CVItem => {
  if (!q.options) return q;
  const orden = barajar(q.options.map((_, i) => i), azar);
  return { ...q, options: orden.map((i) => q.options![i]), answer: orden.indexOf(q.answer!) };
};

function colaDe(parte: Parte, paso: number, extra: CVItem[], azar: () => number): CVItem[] {
  if (parte === "gramatica") {
    const nivel = NIVELES[paso];
    const pool = [...GRAMATICA_POR_NIVEL(nivel), ...extra.filter((q) => q.skill === "gramatica" && q.level === nivel)];
    return barajar(pool, azar).slice(0, POR_NIVEL).map((q) => barajarOpciones(q, azar));
  }
  const textos = (parte === "lectora" ? LECTURA_BLOQUES : AUDICION_BLOQUES)[BLOQUES[paso]];
  return textos[Math.floor(azar() * textos.length)].map((q) => barajarOpciones(q, azar));
}

export function iniciar(extra: CVItem[] = [], azar: () => number = Math.random): Estado {
  return { parte: "gramatica", paso: 0, cola: colaDe("gramatica", 0, extra, azar), aciertosPaso: 0, respuestas: [], niveles: {}, extra, azar };
}

export const actual = (e: Estado): CVItem | null => e.cola[0] ?? null;
export const tramoDePaso = (parte: Parte, paso: number) => (parte === "gramatica" ? NIVELES[paso] : NIVEL_BLOQUE[BLOQUES[paso]].join("-"));
// Termina cuando la última parte no da más preguntas (cada parte tiene nivel desde su primer paso).
export const terminado = (e: Estado) => e.cola.length === 0;

/** Registra la respuesta y avanza: siguiente pregunta, siguiente nivel o bloque, o siguiente parte. */
export function responder(e: Estado, elegida: number | string): Estado {
  const q = actual(e);
  if (!q) return e;
  const correcta = q.accept ? acepta(q.accept, String(elegida)) : elegida === q.answer;
  const r: Respuesta = {
    id: q.id, parte: e.parte, tramo: tramoDePaso(e.parte, e.paso), correcta,
    pregunta: String(q.prompt).slice(0, 200),
    elegida: String(typeof elegida === "string" ? elegida : q.options?.[elegida] ?? "").slice(0, 120),
  };
  const s: Estado = { ...e, cola: e.cola.slice(1), aciertosPaso: e.aciertosPaso + (correcta ? 1 : 0), respuestas: [...e.respuestas, r] };
  if (s.cola.length) return s;

  // Fin del paso: ¿se supera?
  const gram = s.parte === "gramatica";
  const supera = s.aciertosPaso >= (gram ? APROBAR_NIVEL : APROBAR_BLOQUE);
  const ultimo = s.paso === (gram ? NIVELES.length : BLOQUES.length) - 1;
  if (supera) {
    s.niveles = { ...s.niveles, [s.parte]: gram ? NIVELES[s.paso] : NIVEL_BLOQUE[BLOQUES[s.paso]][s.aciertosPaso === 3 ? 1 : 0] };
  } else if (!s.niveles[s.parte]) {
    s.niveles = { ...s.niveles, [s.parte]: "A1" };
  }
  if (supera && !ultimo) return { ...s, paso: s.paso + 1, aciertosPaso: 0, cola: colaDe(s.parte, s.paso + 1, s.extra, s.azar) };
  const siguiente = PARTES[PARTES.indexOf(s.parte) + 1];
  if (!siguiente) return s;
  return { ...s, parte: siguiente, paso: 0, aciertosPaso: 0, cola: colaDe(siguiente, 0, s.extra, s.azar) };
}

/** Nivel provisional = mediana de las tres partes. */
export function nivelProvisional(e: Estado): Cefr {
  const idx = PARTES.map((p) => NIVELES.indexOf(e.niveles[p] ?? "A1")).sort((a, b) => a - b);
  return NIVELES[idx[1]];
}

/** Desglose por parte para Zoho (mismo formato que «habilidades» del adaptativo). */
export const resumen = (e: Estado) =>
  PARTES.map((p) => {
    const rs = e.respuestas.filter((r) => r.parte === p);
    return { destreza: p, nivel: e.niveles[p] ?? null, preguntas: rs.length, aciertos: rs.filter((r) => r.correcta).length };
  });
