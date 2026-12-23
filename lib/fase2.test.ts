// Fase 2 (expresión), audios y banco aprobado, contra Postgres en memoria. Ejecutar: npm test
import assert from "node:assert/strict";
import { mkdtempSync, existsSync, readdirSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import { usarBaseDePrueba, query } from "./pg";
import { guardarAudio, vincularAudios, listarAudios, leerAudio, borrarAudio, purgarAudios, mimeValido } from "./audios";
import { aprobadas } from "./bancoIA";
import { mediaRubricas, oralComoEscrita } from "./correccion";
import { nivelFinal } from "./nivelFinal";
import { initState } from "./adaptiveEngine";

usarBaseDePrueba();
process.env.AUDIO_DIR = mkdtempSync(path.join(tmpdir(), "cve-audios-"));

(async () => {
  // Audios: se guardan, se listan con un nombre que identifica alumno y evaluación, Zoho confirma y se borran.
  assert.ok(mimeValido("audio/webm;codecs=opus") && !mimeValido("text/html"));
  const id = await guardarAudio(Buffer.from("audio"), "audio/webm;codecs=opus", { tarea: "O-B2-1", idZoho: "ZOHO-9" });
  await vincularAudios([id], "11111111-2222-3333-4444-555555555555", "ZOHO-9", null);
  const [a] = await listarAudios(null, "ZOHO-9", 100, 0);
  assert.equal(a.evaluacion_id, "11111111-2222-3333-4444-555555555555");
  assert.match(a.nombre, /^ZOHO-9_11111111_\d{4}-\d{2}-\d{2}\.webm$/);
  assert.equal((await leerAudio(id))?.datos.toString(), "audio");
  assert.equal(await borrarAudio(id), true);
  assert.equal(await leerAudio(id), null);
  assert.equal(readdirSync(process.env.AUDIO_DIR!).length, 0, "el fichero también se borra");
  // Sin confirmar: se guardan un curso (365 días) y luego, fuera.
  const viejo = await guardarAudio(Buffer.from("x"), "audio/webm", { tarea: "O-A-1", email: "Ana@x.com" });
  await query(`update audios set created_at = now() - interval '366 days' where id = $1`, [viejo]);
  const deEsteCurso = await guardarAudio(Buffer.from("y"), "audio/webm", { tarea: "O-A-1" });
  await query(`update audios set created_at = now() - interval '300 days' where id = $1`, [deEsteCurso]);
  assert.equal(await purgarAudios(), 1);
  assert.equal((await listarAudios(null, null, 100, 0)).length, 1);
  assert.ok(!existsSync(path.join(process.env.AUDIO_DIR!, `${viejo}.webm`)));

  // Banco asistido: solo lo aprobado llega al test, con id 100000+ y la correcta en su sitio tras mezclar.
  await query(`insert into banco_propuestas (nivel, destreza, item, estado) values
    ('B1', 'gramatica', '{"instr":"Elige","prompt":"Ojalá ____.","ok":"llueva","mal":["llueve","lloverá","llover"],"pcic":"subj"}', 'aprobada'),
    ('B1', 'gramatica', '{"instr":"Completa","prompt":"Yo ____ (ser) alto.","accept":["soy"],"pcic":"ser"}', 'aprobada'),
    ('B1', 'gramatica', '{"instr":"Elige","prompt":"x","ok":"a","mal":["b","c","d"],"pcic":"-"}', 'pendiente')`);
  const items = await aprobadas();
  assert.equal(items.length, 2, "las pendientes no entran");
  assert.ok(items.every((i) => i.id > 100000));
  const mc = items.find((i) => i.options)!;
  assert.equal(mc.options![mc.answer!], "llueva");
  assert.ok(initState(0, "turista", [], items).items.some((i) => i.id === mc.id), "el motor las suma al banco");

  // Rúbricas: oral en los criterios de la escrita y media de varias tareas para el nivel final.
  const r = (b: number) => ({ banda: b, evidencia: "" });
  const media = mediaRubricas([
    { adecuacion: r(3), coherencia: r(3), correccion: r(3), alcance: r(3) },
    oralComoEscrita({ fluidez: r(1), alcance: r(1), correccion: r(1), interaccion: r(1) }),
  ])!;
  assert.equal(media.adecuacion.banda, 2);
  assert.equal(nivelFinal({ nivelComprension: "B1", rubrica: media }).nivel, "B1", "media 2 = alcanza el nivel medido");
  assert.equal(mediaRubricas([]), null);

  console.log("fase2: audios, banco y rúbricas OK");
})().catch((e) => { console.error(e); process.exit(1); });
