// ============================================================
// Frases que la voz de Cristina puede decir: solo texto fijo de la web, nunca lo que escribe o dice el alumno.
// El navegador pide el audio por huella (lib/vozFrases.ts); aquí se calcula la huella de cada frase permitida y una
// huella que no está en la lista no llega a ElevenLabs. La lista es finita: lo más que se puede gastar es locutar
// cada frase una vez (después sale de la caché en disco).
// ============================================================

import { BANCO_CV, type CVItem } from "./bancoCV";
import { aprobadas } from "./bancoIA";
import { CLAVES_ENTREVISTA, et } from "./entrevista";
import { IDIOMAS, tDe } from "./i18nTextos";
import { LISTEN_QUESTIONS, MC_QUESTIONS, PRON_SENTENCES, WRITTEN_PROMPTS } from "./questions";
import { fraseInstrucciones, fraseMC, idVoz, INSTRUCCIONES_FASE2, INSTRUCCIONES_TEST, VOCES, type Voz } from "./vozFrases";

const NIVELES = ["A1", "A2", "B1", "B2", "C1", "C2"];

/** Todas las frases fijas que la web lee en voz alta. `extra`: preguntas aprobadas en la bandeja de /docente. */
export function frasesPermitidas(extra: CVItem[] = []): string[] {
  const f: string[] = [];
  // Test de nivel (/test-adaptativo): el guion de la comprensión auditiva que no trae grabación de Carlos V.
  for (const q of [...BANCO_CV, ...extra]) if (q.audio?.guion) f.push(q.audio.guion);
  // /evaluacion: audios, preguntas de opción múltiple, tareas escritas, pronunciación e instrucciones en cada idioma.
  for (const q of LISTEN_QUESTIONS) f.push(q.audio);
  for (const q of MC_QUESTIONS) f.push(fraseMC(q));
  for (const w of WRITTEN_PROMPTS) f.push(w.prompt);
  f.push(...PRON_SENTENCES);
  for (const lang of IDIOMAS)
    for (const claves of [INSTRUCCIONES_TEST, INSTRUCCIONES_FASE2]) f.push(fraseInstrucciones(claves.map((k) => tDe(lang, k))));
  // Orientación: la presentación y las preguntas de la entrevista en los 13 idiomas (con el nivel del test, si lo hay).
  for (const lang of IDIOMAS)
    for (const k of CLAVES_ENTREVISTA) {
      if (k === "q_level_known") for (const level of NIVELES) f.push(et(lang, k, { level }));
      else if (k === "intro" || k.startsWith("q_")) f.push(et(lang, k));
    }
  return [...new Set(f.filter((t) => /[\p{L}\p{N}]/u.test(t)))];
}

export type FraseVoz = { texto: string; voz: Voz };

/** Mapa huella → frase y voz, con cada frase en las dos voces. */
export async function mapaDeFrases(frases: string[]): Promise<Map<string, FraseVoz>> {
  const pares = frases.flatMap((texto) => VOCES.map((voz) => ({ texto, voz })));
  return new Map(await Promise.all(pares.map(async (p) => [await idVoz(p.texto, p.voz), p] as [string, FraseVoz])));
}

// La lista se rehace cada 10 minutos o, si piden una huella que no está, como mucho una vez por minuto: así entra
// una pregunta recién aprobada en /docente sin que una huella inventada obligue a leer la base en cada petición.
let mapa: { frases: Map<string, FraseVoz>; hecho: number } | null = null;
let rehaciendo: Promise<void> | null = null;
function rehacer() {
  rehaciendo ??= (async () => {
    const extra = await aprobadas().catch(() => []);
    mapa = { frases: await mapaDeFrases(frasesPermitidas(extra)), hecho: Date.now() };
  })().finally(() => (rehaciendo = null));
  return rehaciendo;
}

/** La frase y la voz de una huella, o null si no es una frase fija de la web. */
export async function fraseDe(id: string): Promise<FraseVoz | null> {
  if (!mapa || Date.now() - mapa.hecho > 10 * 60_000) await rehacer();
  let t = mapa!.frases.get(id);
  if (!t && Date.now() - mapa!.hecho > 60_000) {
    await rehacer();
    t = mapa!.frases.get(id);
  }
  return t ?? null;
}
