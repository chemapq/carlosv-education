// MAP Habilidades contra un motor simulado (fetch falso) y Postgres en memoria. Ejecutar: npm test
import assert from "node:assert/strict";
import { usarBaseDePrueba, query } from "./pg";
import { mapActivo, extraerCV, estadoExtraccion, targetDe, brecha, borrarEnMap, resumenBrecha, MapError } from "./map";
import { verAlumno } from "./api-v1";
import { OCUPACIONES } from "./ocupaciones";
import { SECTORS } from "./routes";
import { et, PASOS, PERFILES, NECESIDADES, duracion, moverNivel } from "./entrevista";
import { recommendCourse } from "./courses";
import { LANGS } from "./i18n";

usarBaseDePrueba();
process.env.MAP_ACTIVO = "1";
process.env.MAP_API_KEY = "mhk_prueba";
process.env.MAP_EMPRESA_ID = "7";

type Llamada = { url: string; method: string; headers: Record<string, string>; body: unknown };
const llamadas: Llamada[] = [];
let fallos429 = 0;
globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
  const u = new URL(url);
  llamadas.push({ url: u.pathname + u.search, method: init.method ?? "GET", headers: init.headers as Record<string, string>, body: init.body });
  const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });
  if (u.pathname === "/api/v1/taxonomies/") return json([{ id: 3, name: "ESCO", language: "es", is_active: true }]);
  if (u.pathname === "/api/v1/extract/") {
    if (fallos429-- > 0) return json({ error: "rate_limited" }, 429);
    return json({ job_id: 41, status: "pending", reused: false }, 201);
  }
  if (u.pathname === "/api/v1/extract/41/")
    return json({ id: 41, status: "completed", skills: [{ skill_code: "s1", skill_name_es: "atender a clientes", status: "tiene", expertise_level: "alto", evidence_text: "5 años en sala", evidence_kind: "cited" }] });
  if (u.pathname === "/api/v1/occupations/")
    return json([{ code: "esco:pisos", name_es: "camarero de pisos/camarera de pisos" }, { code: "esco:camarero", name_es: "camarero/camarera" }]);
  if (u.pathname === "/api/v1/targets/draft/resolve/") return json({ items: [{ skill_code: "s1", level: "alto", top_provenance: "occupation_essential" }, { skill_code: "s2", level: "raro", top_provenance: "x" }] });
  if (u.pathname === "/api/v1/targets/") return json({ id: 99 }, 201);
  if (u.pathname === "/api/v1/gaps/")
    // Como el MAP real sin entrevista: casi todo sin_evidencia / por_confirmar.
    return json({ stats: { total: 4, coverage: { covered_pct_of_checked: null } }, items: [{ skill_code: "s1", skill_name_es: "atender a clientes", status: "sin_evidencia" }, { skill_code: "s2", skill_name_es: "servir vino", status: "sin_evidencia" }, { skill_code: "s3", skill_name_es: "cobrar", status: "cumple" }, { skill_code: "s4", skill_name_es: "inglés", status: "por_confirmar" }] });
  if (u.pathname === "/api/v1/individuals/41/delete/") return new Response(null, { status: 404 });
  return json({ error: "no" }, 500);
}) as typeof fetch;

(async () => {
  assert.ok(mapActivo());

  // Extracción: multipart con doc_kind y taxonomía; cabeceras del partner; reintento ante 429.
  fallos429 = 1;
  const job = await extraerCV(new Blob(["Camarero 5 años"], { type: "text/plain" }), "cv.txt");
  assert.equal(job, 41);
  const ex = llamadas.filter((l) => l.url === "/api/v1/extract/");
  assert.equal(ex.length, 2, "reintenta una vez tras el 429");
  const form = ex[1].body as FormData;
  assert.equal(form.get("doc_kind"), "cv");
  assert.equal(form.get("taxonomy_id"), "3");
  assert.equal(ex[1].headers.Authorization, "Bearer mhk_prueba");
  assert.equal(ex[1].headers["X-Empresa-Id"], "7");
  assert.equal(llamadas.find((l) => l.url === "/api/v1/taxonomies/")!.headers["X-Empresa-Id"], "7");

  const est = await estadoExtraccion(41);
  assert.equal(est.estado, "completed");
  assert.equal(est.habilidades[0].citada, true);

  // Perfil objetivo: se crea una vez y se reutiliza; niveles y orígenes desconocidos se normalizan.
  const t1 = await targetDe("camarero");
  const t2 = await targetDe("camarero");
  assert.equal(t1, 99);
  assert.equal(t2, 99);
  assert.equal(llamadas.filter((l) => l.url === "/api/v1/targets/").length, 1, "el target se crea una sola vez");
  const creado = JSON.parse(llamadas.find((l) => l.url === "/api/v1/targets/")!.body as string);
  assert.deepEqual(creado.items[1], { skill_code: "s2", required_level: "medio", origin: "occupation_essential" });
  await assert.rejects(targetDe("astronauta"), MapError);
  const resolve = JSON.parse(llamadas.find((l) => l.url === "/api/v1/targets/draft/resolve/")!.body as string);
  assert.equal(resolve.occupation_code, "esco:camarero", "elige la ocupación exacta, no «camarero de pisos»");

  // Brecha estimada: habilidades del puesto que están en el CV (tiene) o que MAP da por cumplidas.
  const b = await brecha(99, 41, new Set(est.habilidades.filter((h) => h.estado === "tiene").map((h) => h.codigo)));
  assert.equal(b.cobertura, 50);
  assert.deepEqual(b.tiene, ["atender a clientes", "cobrar"]);
  assert.deepEqual(b.faltan, ["servir vino", "inglés"]);
  assert.equal(resumenBrecha([], new Set()).cobertura, null);

  // Borrado: un 404 de MAP NO es borrado; queda anotado para pedir la purga a MindColab.
  assert.equal(await borrarEnMap(41), false);
  const [purga] = await query<{ motivo: string }>(`select motivo from map_purgas where job_id = 41`);
  assert.match(purga.motivo, /^404/);

  // Zoho ve el resumen en la ficha, nunca el CV.
  await query(`insert into leads (name, email, stage) values ('Eva', 'eva@x.com', 'start')`);
  await query(`insert into diagnosticos (email, ocupacion, job_id, estado, resumen) values ('eva@x.com', 'camarero', 41, 'completed', $1)`, [JSON.stringify({ ...b, habilidades: [] })]);
  const ficha = await verAlumno("eva@x.com");
  assert.equal(ficha?.diagnosticos_profesionales[0].cobertura, 50);
  assert.ok(ficha && "perfil" in ficha, "la ficha para Zoho incluye el perfil de la Orientación");
  assert.deepEqual(ficha?.diagnosticos_profesionales[0].faltan, ["servir vino", "inglés"]);

  // Ocupaciones: cada una con sector conocido y etiqueta en los 13 idiomas.
  for (const o of OCUPACIONES) {
    assert.ok(SECTORS.some((s) => s.key === o.sector), `sector de ${o.key}`);
    for (const l of LANGS) assert.ok(o.label[l.code], `etiqueta ${l.code} de ${o.key}`);
  }

  // Entrevista: guion completo en los 13 idiomas y lógica de pasos.
  // La orientación es para vender el curso: perfil y necesidad, sin preguntas de empleo.
  const claves = ["intro", "q_perfil", "q_goal", "q_when", "q_length", "q_level_known", "q_more", "ctl_done", "ctl_listening", "plan_book", "lbl_perfil", "dp_consent", "dp_cover"];
  for (const k of [...claves, ...PERFILES.map((p) => `p_${p}`), ...NECESIDADES.map((g) => `g_${g}`)])
    for (const l of LANGS) assert.notEqual(et(l.code, k), k, `${k} en ${l.code}`);
  assert.ok(et("en", "q_level_known", { level: "B1" }).includes("B1"));
  assert.deepEqual([...PASOS], ["perfil", "goal", "when", "length", "level", "place", "more"]);
  // Cada necesidad lleva a un curso de Carlos V.
  assert.equal(recommendCourse({ level: "B1", objective: "cert_prof", sub: "subir-nivel" }).courseId, "dele");
  assert.equal(recommendCourse({ level: "A2", objective: "nacionalidad", sub: "subir-nivel" }).courseId, "ccse");
  assert.equal(recommendCourse({ level: "A2", objective: "mejorar", sub: "unas-semanas", weeksIfShort: 2 }).courseId, "semi-intensivo");
  assert.equal(recommendCourse({ level: "B1", objective: "pce", sub: "subir-nivel" }).courseId, "intensivo");
  assert.deepEqual(duracion("2w"), { sub: "unas-semanas", weeks: 2 });
  assert.equal(duracion("6m").sub, "subir-nivel");
  assert.equal(moverNivel("C2", 1), "C2");
  assert.equal(moverNivel("A1", -1), "A1");
  assert.equal(moverNivel("B1", 1), "B2");

  console.log("map: diagnóstico y entrevista OK");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
