// Capa de datos y API v1 contra un Postgres real en memoria (PGlite). Ejecutar: npm test
import assert from "node:assert/strict";
import { usarBaseDePrueba, query } from "./pg";
import { createUser, getUserByEmail, updateUser, registrarEvaluacion, esComercial, nivelMcer } from "./db";
import { autorizado, listarAlumnos, verAlumno, listarEvaluaciones, marcarCanal } from "./api-v1";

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

  console.log("api-v1: datos y API OK");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
