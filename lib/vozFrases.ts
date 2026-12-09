// ============================================================
// Frases que dice la web con voz de ElevenLabs y su huella. Lo comparten el navegador, que pide el audio por la
// huella (/api/voz/<id>) sin mandar nunca el texto, y el servidor, que solo locuta frases fijas de la web
// (lib/vozPermitidos.ts). Una frase que se compone en la página se compone aquí, para que las dos partes coincidan.
// ============================================================

// Cambia si cambian las voces o sus ajustes (lib/voz.ts): las huellas nuevas no reutilizan audios viejos de la caché.
export const VERSION_VOZ = "cristina-1";

// Dos voces para todos los idiomas, a elegir por el alumno (Santiago, 9/12): f = Cristina, m = Fer (lib/voz.ts).
export type Voz = "f" | "m";
export const VOCES: Voz[] = ["f", "m"];
export const vozValida = (v: unknown): v is Voz => v === "f" || v === "m";

const HUELLA = /^[0-9a-f]{32}$/;
export const huellaValida = (id: string) => HUELLA.test(id);

/** Huella de una frase dicha con una voz: SHA-256 de versión, voz y texto, 32 hexadecimales. Igual en navegador y servidor. */
export async function idVoz(texto: string, voz: Voz = "f"): Promise<string> {
  const datos = new TextEncoder().encode(`${VERSION_VOZ}\n${voz}\n${texto}`);
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", datos));
  return Array.from(h.slice(0, 16), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Lo que se lee de una pregunta de opción múltiple de /evaluacion: el contexto y la frase, con el hueco como pausa. */
export const fraseMC = (q: { context?: string; prompt: string }) =>
  `${q.context && q.prompt ? q.context + ". " : ""}${(q.prompt || q.context || "").replace(/_+/g, " ... ")}`;

/** Las instrucciones de /evaluacion, leídas de corrido. */
export const fraseInstrucciones = (partes: string[]) => partes.join(". ");

// Claves de las instrucciones de /evaluacion (test completo y fase 2 con nivel fijo).
export const INSTRUCCIONES_TEST = ["test.instr.s1", "test.instr.s2", "test.instr.s3"];
export const INSTRUCCIONES_FASE2 = ["fase2.s1", "fase2.s2", "fase2.s3"];
