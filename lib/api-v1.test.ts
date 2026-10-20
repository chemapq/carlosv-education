// Capa de datos y API v1 contra un Postgres real en memoria (PGlite). Ejecutar: npm test
import assert from "node:assert/strict";
import { usarBaseDePrueba, query } from "./pg";
import { createUser, getUserByEmail, updateUser, registrarEvaluacion, esComercial, nivelMcer, idZohoValido } from "./db";
import { autorizado, listarAlumnos, verAlumno, listarEvaluaciones, marcarCanal, resultadosPorIdZoho } from "./api-v1";
import { edad, esMenor } from "./edad";
import { purgarDatosPersonales } from "./retencion";

usarBaseDePrueba();

(async () => {

  // Usuarios: alta, duplicado, jsonb y actualización.
  const u = await createUser({ email: "Ana@Test.com", name: "Ana", phone: "1", lang: "es", role: "student", salt: "s", hash: "h", consent: true, profile: { lastName: "Pérez", country: "Italia", birthDate: "1999-04-02", fromAgency: true, groupReason: "summer" } });
  assert.equal(u.email, "ana@test.com");
  assert.equal(typeof u.createdAt, "string");
  await assert.rejects(createUser({ email: "ana@test.com", role: "student", salt: "s", hash: "h", consent: true }), /email_exists/);
  const up = await updateUser(u.id, { results: [{ level: "B1" }], email: "otro@x.com" } as never);
  assert.equal(up?.email, "ana@test.com", "el email no se cambia");
  assert.deepEqual((await getUserByEmail("ANA@test.com"))?.results, [{ level: "B1" }]);

  // Lead anónimo (sin cuenta) y evaluaciones.
  await query(`insert into leads (name, last_name, email, country, stage, ts) values ('Luis', 'Gómez', 'luis@test.com', 'Francia', 'start', '2026-10-01T10:00:00Z')`);
  // El lead del resultado llega sin apellidos ni país: no debe taparlos.
  await query(`insert into leads (name, email, level, stage, ts) values ('Luis', 'LUIS@test.com', 'A2', 'result', '2026-10-01T10:20:00Z')`);
  await registrarEvaluacion({ email: "Ana@test.com", nivel: "b1+", tipo: "clasico", verificado: true });
  await registrarEvaluacion({ email: "luis@test.com", nivel: "A2", tipo: "clasico", verificado: false, detalle: { gramatica: 40 } });
  await registrarEvaluacion({ email: "luis@test.com", nivel: "??", tipo: "clasico", verificado: false }); // se ignora
  assert.equal(nivelMcer("c2"), "C2");

  const alumnos = await listarAlumnos(null, 100, 0);
  assert.deepEqual(alumnos.map((a) => a.email).sort(), ["ana@test.com", "luis@test.com"]);
  const ana = alumnos.find((a) => a.email === "ana@test.com")!;
  assert.equal(ana.apellidos, "Pérez");
  assert.equal(ana.registrado, true);
  assert.equal(ana.ultimo_nivel, "B1");
  assert.equal(ana.viene_con_grupo, true);
  assert.equal(ana.motivo_grupo, "summer");
  const luis = await verAlumno("LUIS@test.com");
  assert.equal(luis?.apellidos, "Gómez");
  assert.equal(luis?.registrado, false);
  assert.equal(luis?.evaluaciones.length, 1, "el nivel no válido no se guarda");
  assert.equal(luis?.evaluaciones[0].verificado, false);
  assert.equal(await verAlumno("nadie@test.com"), null);

  // Importación incremental: ?desde= solo devuelve lo posterior.
  const futuro = new Date(Date.now() + 60_000);
  assert.equal((await listarEvaluaciones(futuro, 100, 0)).length, 0);
  assert.equal((await listarEvaluaciones(null, 1, 0)).length, 1, "paginación");
  assert.equal((await listarAlumnos(new Date("2026-10-01T11:00:00Z"), 100, 0)).length, 2, "un test nuevo cuenta como cambio");

  // Canal: Zoho marca B2B y la web deja de vender; B2C lo deshace.
  assert.equal(await esComercial("grupo@test.com"), true);
  await marcarCanal("Grupo@Test.com", "B2B", "PG-77");
  assert.equal(await esComercial("grupo@test.com"), false);
  await marcarCanal("grupo@test.com", "B2C", null);
  assert.equal(await esComercial("grupo@test.com"), true);

  // Clave de la API.
  const req = (h?: string) => new Request("http://x/api/v1/alumnos", { headers: h ? { authorization: h } : {} });
  delete process.env.ZOHO_API_KEY;
  assert.equal(autorizado(req("Bearer x")), false, "sin clave configurada, cerrada");
  process.env.ZOHO_API_KEY = "clave-larga-de-prueba";
  assert.equal(autorizado(req("Bearer clave-larga-de-prueba")), true);
  assert.equal(autorizado(req("Bearer otra")), false);
  assert.equal(autorizado(req()), false);

  // Acta 20/10 · Entrada A: enlace desde Zoho con ?id=, sin datos personales.
  assert.equal(idZohoValido("3612345000001"), true);
  assert.equal(idZohoValido("ana@x.com"), false, "un email no es un ID de ficha");
  assert.equal(idZohoValido("a b"), false);
  await registrarEvaluacion({ idZoho: "3612345000001", nivel: "B1", tipo: "adaptativo", verificado: false, detalle: { respuestas: [{ id: 1001, correcta: true }] } });
  await registrarEvaluacion({ idZoho: "no valido!", nivel: "B1", tipo: "adaptativo", verificado: false });
  const ra = await resultadosPorIdZoho("3612345000001");
  assert.equal(ra.length, 1);
  assert.equal(ra[0].email, null, "la entrada A no guarda email");
  assert.equal(ra[0].nivel, "B1");
  assert.deepEqual((ra[0].detalle as { respuestas: unknown[] }).respuestas.length, 1);
  assert.equal((await resultadosPorIdZoho("otro")).length, 0);
  assert.ok((await listarEvaluaciones(null, 500, 0)).some((e) => e.id_zoho === "3612345000001"), "también sale en /evaluaciones");

  // Entrada B: la respuesta de grupo/agencia del formulario llega a Zoho.
  await query(`insert into leads (name, email, stage, from_agency, group_reason) values ('Ana', 'ana-grupo@x.com', 'start', true, 'erasmus')`);
  const ag = (await listarAlumnos(null, 500, 0)).find((a) => a.email === "ana-grupo@x.com");
  assert.equal(ag?.viene_con_grupo, true);
  assert.equal(ag?.motivo_grupo, "erasmus");

  // Menores de 14 (LOPDGDD): no se registran por la web.
  const hoy = new Date(Date.UTC(2026, 9, 20));
  assert.equal(edad("2012-10-20", hoy), 14, "cumple 14 hoy");
  assert.equal(edad("2012-10-21", hoy), 13, "le falta un día");
  assert.equal(edad("2026-12-01", hoy), null, "fecha futura");
  assert.equal(edad("2010-02-30", hoy), null, "fecha imposible");
  assert.equal(esMenor(""), false, "sin fecha no bloquea (el formulario ya la exige)");
  assert.equal(esMenor("2020-01-01"), true);

  // Conservación: pasado el plazo se borra el lead y el resultado se queda sin email; las cuentas no se tocan.
  await query(`insert into leads (name, email, stage, ts) values ('Vieja', 'vieja@x.com', 'start', now() - interval '40 days')`);
  await query(`insert into evaluaciones (email, nivel, tipo, created_at) values ('vieja@x.com', 'A2', 'adaptativo', now() - interval '40 days')`);
  await query(`insert into evaluaciones (email, nivel, tipo, created_at) values ('ana@test.com', 'B2', 'final', now() - interval '40 days')`);
  const purga = await purgarDatosPersonales(30);
  assert.ok(purga.leads >= 1 && purga.evaluaciones >= 1);
  assert.equal((await query(`select 1 from leads where email = 'vieja@x.com'`)).length, 0, "lead borrado");
  assert.equal((await query(`select 1 from evaluaciones where email = 'vieja@x.com'`)).length, 0, "resultado sin email");
  assert.equal((await query(`select 1 from evaluaciones where nivel = 'A2' and email is null`)).length, 1, "el resultado se conserva");
  assert.equal((await query(`select 1 from evaluaciones where email = 'ana@test.com' and nivel = 'B2'`)).length, 1, "la cuenta conserva su histórico");
  assert.ok((await query(`select 1 from leads where email = 'ana-grupo@x.com'`)).length === 1, "lo reciente no se toca");

  console.log("api-v1: datos y API OK");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
