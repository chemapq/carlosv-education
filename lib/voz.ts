// ============================================================
// Voces de ElevenLabs (cuenta de Awakelab): Cristina, la de OpositaFijo y hosts-jev, con el modelo y los ajustes de
// opositafijo/voz.mjs, y Fer como voz masculina. El alumno elige una de las dos.
// Cada frase se locuta una vez y se guarda en disco (VOZ_DIR, por defecto junto a la base de PGlite, o .data/voz): la siguiente
// vez sale de ahí y no se paga. Sin ELEVENLABS_API_KEY o si ElevenLabs falla, la página usa la voz del navegador.
// A ElevenLabs solo va texto fijo de la web (lib/vozPermitidos.ts), nunca datos del alumno.
// ============================================================

import { randomUUID } from "crypto";
import { mkdir, readFile, rename, writeFile } from "fs/promises";
import path from "path";

import type { Voz } from "./vozFrases";

// Ajustes de Cristina en OpositaFijo; Fer los toma iguales para que las dos voces suenen igual de tranquilas.
const AJUSTES = { modelo: "eleven_v4_turbo", stability: 0.6, similarity_boost: 0.8, style: 0 };
export const VOZ_CRISTINA = { id: "2VUqK4PEdMj16L6xTN4J", ...AJUSTES };
// Voz masculina (Santiago, 9/12: una femenina y una masculina en todos los idiomas, sin voces nativas de cada uno):
// Fer, chileno, el Tadeo de hosts-jev en producción. De las voces de hombre de la cuenta de Awakelab es la más
// tranquila y clara (las otras: Juan F, colombiano y muy expresivo; Martín, porteño; Atlas, grave y teatral).
export const VOZ_FER = { id: "Tm8bVnJtlhPQUOb8KzSd", ...AJUSTES };
export const VOCES_ELEVEN: Record<Voz, typeof VOZ_CRISTINA> = { f: VOZ_CRISTINA, m: VOZ_FER };

export const vozDir = () => process.env.VOZ_DIR || (process.env.PGLITE_DIR ? path.join(path.dirname(process.env.PGLITE_DIR), "voz") : ".data/voz");
const el = () => process.env.ELEVEN_URL || "https://api.elevenlabs.io";
const MAX_A_LA_VEZ = 4; // locuciones nuevas a la vez; las que salen de la caché no cuentan
const ESPERA_TRAS_FALLO = 60_000; // tras un fallo de ElevenLabs no se le vuelve a llamar en un minuto

/** Sin voz ahora: no hay clave, ElevenLabs acaba de fallar o hay demasiadas locuciones nuevas a la vez. */
export class SinVoz extends Error {}

async function locutar(texto: string, voz: Voz): Promise<Buffer> {
  const v = VOCES_ELEVEN[voz];
  const ruta = `/v1/text-to-speech/${v.id}`;
  const r = await fetch(`${el()}${ruta}?output_format=mp3_44100_64`, {
    method: "POST",
    signal: AbortSignal.timeout(60_000),
    headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY ?? "", "Content-Type": "application/json", Accept: "audio/mpeg" },
    body: JSON.stringify({
      text: texto,
      model_id: process.env.MODELO_VOZ || v.modelo,
      voice_settings: { stability: v.stability, similarity_boost: v.similarity_boost, style: v.style },
    }),
  });
  if (!r.ok) throw new Error(`${ruta} → ${r.status} ${(await r.text()).slice(0, 160)}`);
  const audio = Buffer.from(await r.arrayBuffer());
  if (!audio.length) throw new Error(`${ruta} → audio vacío`);
  return audio;
}

const enCurso = new Map<string, Promise<Buffer>>();
let falloHasta = 0;

/** El MP3 de la frase `texto` con la voz `voz` (huella `id`): de la caché en disco o, si no está, de ElevenLabs (y se guarda). */
export async function audioDe(id: string, texto: string, voz: Voz = "f"): Promise<Buffer> {
  const fichero = path.join(vozDir(), `${id}.mp3`);
  try {
    return await readFile(fichero);
  } catch {}
  const ya = enCurso.get(id);
  if (ya) return ya;
  if (!process.env.ELEVENLABS_API_KEY) throw new SinVoz("sin_clave");
  if (Date.now() < falloHasta) throw new SinVoz("fallo_reciente");
  if (enCurso.size >= MAX_A_LA_VEZ) throw new SinVoz("ocupada");
  const p = (async () => {
    let audio: Buffer;
    try {
      audio = await locutar(texto, voz);
    } catch (e) {
      falloHasta = Date.now() + ESPERA_TRAS_FALLO;
      throw e;
    }
    await mkdir(vozDir(), { recursive: true });
    const tmp = `${fichero}.${randomUUID()}.tmp`; // se escribe aparte y se renombra: nadie lee un MP3 a medias
    await writeFile(tmp, audio, { mode: 0o600 });
    await rename(tmp, fichero);
    return audio;
  })().finally(() => enCurso.delete(id));
  enCurso.set(id, p);
  return p;
}

/** Para las pruebas: olvida el fallo reciente. */
export const _reiniciarVoz = () => void (falloHasta = 0);
