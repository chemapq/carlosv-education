// Voz de Cristina: solo frases fijas, caché en disco y vuelta a la voz del navegador, contra un ElevenLabs simulado
// (fetch falso) y Postgres en memoria. Ejecutar: npm test
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { usarBaseDePrueba, query } from "./pg";
import { frasesPermitidas } from "./vozPermitidos";
import { fraseInstrucciones, fraseMC, idVoz, INSTRUCCIONES_TEST } from "./vozFrases";
import { _reiniciarVoz, VOZ_CRISTINA, VOZ_FER } from "./voz";
import { et } from "./entrevista";
import { tDe } from "./i18nTextos";
import { LISTEN_QUESTIONS, MC_QUESTIONS, PRON_SENTENCES } from "./questions";
import { GET } from "../app/api/voz/[id]/route";

usarBaseDePrueba();
process.env.VOZ_DIR = mkdtempSync(path.join(tmpdir(), "voz-"));
delete process.env.ELEVENLABS_API_KEY;

// ElevenLabs simulado: apunta lo que le llega y devuelve un "MP3".
const pedidas: { url: string; cuerpo: { text: string; model_id: string; voice_settings: Record<string, number> } }[] = [];
let fallar = false;
globalThis.fetch = (async (url: string, init?: RequestInit) => {
  assert.ok(String(url).startsWith("https://api.elevenlabs.io/v1/text-to-speech/"), `fetch inesperado ${url}`);
  pedidas.push({ url: String(url), cuerpo: JSON.parse(String(init?.body)) });
  await new Promise((r) => setTimeout(r, 20));
  if (fallar) return new Response("caído", { status: 500 });
  return new Response(new Uint8Array([0xff, 0xf3, 1, 2, 3]), { status: 200, headers: { "Content-Type": "audio/mpeg" } });
}) as typeof fetch;

const pedir = async (texto: string) => GET(new Request("http://x"), { params: Promise.resolve({ id: await idVoz(texto) }) });

(async () => {
  // Una pregunta auditiva aprobada en la bandeja de /docente también se puede locutar.
  const guionIA = "Buenos días. Soy Marta y trabajo en una panadería del barrio desde hace tres años.";
  await query(`insert into banco_propuestas (nivel, destreza, item, estado) values ('A2', 'auditiva', $1, 'aprobada')`, [
    JSON.stringify({ instr: "Escucha", prompt: "¿Dónde trabaja Marta?", guion: guionIA, ok: "En una panadería", mal: ["En un banco", "En casa"], pcic: "x" }),
  ]);

  // ---- Qué frases se pueden decir ----
  const frases = new Set(frasesPermitidas());
  assert.ok(frases.has(LISTEN_QUESTIONS[0].audio), "audio de /evaluacion");
  assert.ok(frases.has(fraseMC(MC_QUESTIONS[0])), "pregunta de opción múltiple de /evaluacion");
  assert.ok(frases.has(PRON_SENTENCES[2]), "frase de pronunciación");
  assert.ok(frases.has(fraseInstrucciones(INSTRUCCIONES_TEST.map((k) => tDe("zh", k)))), "instrucciones en chino");
  assert.ok(frases.has(et("ar", "intro")), "presentación de la Orientación en árabe");
  assert.ok(frases.has(et("ja", "q_level_known", { level: "B1" })), "pregunta del nivel con el nivel del test, en japonés");
  assert.ok(frases.has(et("es", "q_goal")), "pregunta de la entrevista en español");
  assert.ok(![...frases].some((f) => f.includes("{level}")), "el nivel siempre va puesto");
  assert.ok(!frases.has(et("es", "progress")), "lo que la Orientación no lee en voz alta no se locuta");
  const caracteres = [...frases].reduce((n, f) => n + f.length, 0);
  console.log(`voz: ${frases.size} frases fijas, ${caracteres} caracteres por voz; ${2 * caracteres} con las dos voces (lo más que se puede locutar, una vez)`);

  // ---- Huella no válida o frase que no es de la web: no llega a ElevenLabs ----
  process.env.ELEVENLABS_API_KEY = "clave-de-prueba";
  assert.equal((await GET(new Request("http://x"), { params: Promise.resolve({ id: "../../etc/passwd" }) })).status, 400);
  assert.equal((await pedir("Me llamo Ana García y mi correo es ana@ejemplo.com")).status, 404, "texto libre: 404");
  assert.equal(pedidas.length, 0, "nada fue a ElevenLabs");

  // ---- Sin clave: 503 (la página usa la voz del navegador) ----
  delete process.env.ELEVENLABS_API_KEY;
  assert.equal((await pedir(PRON_SENTENCES[0])).status, 503);
  assert.equal(pedidas.length, 0);
  process.env.ELEVENLABS_API_KEY = "clave-de-prueba";

  // ---- Con clave: la voz y los ajustes de Cristina, una sola vez por frase ----
  const [a, b] = await Promise.all([pedir(PRON_SENTENCES[0]), pedir(PRON_SENTENCES[0])]);
  assert.equal(a.status, 200);
  assert.equal(b.status, 200);
  assert.equal(a.headers.get("content-type"), "audio/mpeg");
  assert.match(a.headers.get("cache-control") ?? "", /immutable/);
  assert.deepEqual([...new Uint8Array(await a.arrayBuffer())], [0xff, 0xf3, 1, 2, 3]);
  assert.equal(pedidas.length, 1, "dos peticiones a la vez de la misma frase: una sola locución");
  assert.ok(pedidas[0].url.includes(`/v1/text-to-speech/${VOZ_CRISTINA.id}?`), "voz de Cristina");
  assert.equal(pedidas[0].cuerpo.text, PRON_SENTENCES[0], "a ElevenLabs va la frase fija y nada más");
  assert.equal(pedidas[0].cuerpo.model_id, "eleven_v4_turbo");
  assert.deepEqual(pedidas[0].cuerpo.voice_settings, { stability: 0.6, similarity_boost: 0.8, style: 0 });
  assert.ok(existsSync(path.join(process.env.VOZ_DIR!, `${await idVoz(PRON_SENTENCES[0])}.mp3`)), "queda en la caché en disco");

  // De la caché: no se vuelve a pagar, ni siquiera sin clave.
  delete process.env.ELEVENLABS_API_KEY;
  assert.equal((await pedir(PRON_SENTENCES[0])).status, 200);
  assert.equal(pedidas.length, 1);
  process.env.ELEVENLABS_API_KEY = "clave-de-prueba";

  // La misma frase con la voz de hombre: otra huella, la voz de Fer con los mismos ajustes, y su propio MP3.
  assert.notEqual(await idVoz(PRON_SENTENCES[0], "m"), await idVoz(PRON_SENTENCES[0], "f"));
  const hombre = await GET(new Request("http://x"), { params: Promise.resolve({ id: await idVoz(PRON_SENTENCES[0], "m") }) });
  assert.equal(hombre.status, 200);
  assert.ok(pedidas.at(-1)!.url.includes(`/v1/text-to-speech/${VOZ_FER.id}?`), "voz de Fer");
  assert.equal(pedidas.at(-1)!.cuerpo.text, PRON_SENTENCES[0]);
  assert.deepEqual(pedidas.at(-1)!.cuerpo.voice_settings, { stability: 0.6, similarity_boost: 0.8, style: 0 });
  assert.equal(pedidas.length, 2);

  // La pregunta aprobada en /docente.
  assert.equal((await pedir(guionIA)).status, 200);
  assert.equal(pedidas.at(-1)!.cuerpo.text, guionIA);

  // ---- ElevenLabs falla: 502 y un minuto sin llamarle (503) ----
  fallar = true;
  const n = pedidas.length;
  assert.equal((await pedir(PRON_SENTENCES[1])).status, 502);
  assert.equal((await pedir(PRON_SENTENCES[2])).status, 503, "tras un fallo no se insiste");
  assert.equal(pedidas.length, n + 1);
  fallar = false;
  _reiniciarVoz();
  assert.equal((await pedir(PRON_SENTENCES[1])).status, 200, "pasado el minuto vuelve a locutar");
  assert.ok(!readdirSync(process.env.VOZ_DIR!).some((f) => f.endsWith(".tmp")), "no quedan ficheros a medias");

  console.log("voz.test: ok");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
