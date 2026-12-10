// Cola de reintentos de Zoho, con un Zoho simulado que se puede «caer». Ejecutar: npm test
import assert from "node:assert/strict";
import { usarBaseDePrueba, query } from "./pg";
import { usarFetchDePrueba } from "./zoho";
import { sincronizarConZohoSinFallar, procesarPendientes, MAX_INTENTOS, datosDeUsuario, cambioDeContacto } from "./zohoCola";
import { purgarDatosPersonales } from "./retencion";

usarBaseDePrueba();
Object.assign(process.env, { ZOHO_CRM_CLIENT_ID: "id", ZOHO_CRM_CLIENT_SECRET: "s", ZOHO_CRM_REFRESH_TOKEN: "r" });

let modo: "ok" | "caido" | "rechaza" | "red" = "ok";
const creados: Record<string, unknown>[] = [];
usarFetchDePrueba((async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(String(input));
  if (url.pathname.endsWith("/oauth/v2/token")) return Response.json({ access_token: "t", expires_in: 3600 });
  if (modo === "red") throw new TypeError("fetch failed");
  if (modo === "caido") return Response.json({ code: "INTERNAL_ERROR" }, { status: 503 });
  if (url.pathname.endsWith("/settings/fields")) return Response.json({ fields: [] });
  if (url.pathname.endsWith("/search")) return new Response(null, { status: 204 });
  if (modo === "rechaza") return Response.json({ code: "INVALID_DATA" }, { status: 400 });
  const reg = JSON.parse(String(init?.body)).data[0];
  creados.push(reg);
  return Response.json({ data: [{ status: "success", details: { id: `L${creados.length}` } }] }, { status: 201 });
}) as typeof fetch);

const filas = () => query<{ email: string; estado: string; intentos: number; datos: Record<string, unknown> }>(`select email, estado, intentos, datos from zoho_pendientes order by id`);
const yaToca = () => query(`update zoho_pendientes set proximo = now() - interval '1 second'`);

(async () => {
  // Zoho funciona: se envía directo, nada en la cola.
  await sincronizarConZohoSinFallar({ email: "ok@test.com", nombre: "Ok" });
  assert.equal(creados.length, 1);
  assert.equal((await filas()).length, 0);

  // Zoho caído (503): queda pendiente con su primer intento.
  modo = "caido";
  await sincronizarConZohoSinFallar({ email: "Ana@Test.com", nombre: "Ana", telefono: "600" });
  let f = await filas();
  assert.deepEqual(f.map((x) => [x.email, x.estado, x.intentos]), [["ana@test.com", "pendiente", 1]]);

  // Llegan datos nuevos de la misma persona mientras sigue pendiente: se suman (los nuevos mandan), sin enviar directo.
  modo = "ok";
  await sincronizarConZohoSinFallar({ email: "ana@test.com", nombre: "Ana", telefono: "611", fecha_nacimiento: "2000-01-01" });
  f = await filas();
  assert.equal(f.length, 1);
  assert.deepEqual(f[0].datos, { email: "ana@test.com", nombre: "Ana", telefono: "611", fecha_nacimiento: "2000-01-01" });
  assert.equal(creados.length, 1, "no se adelantó a lo pendiente");

  // Aún no toca: no se reintenta.
  assert.deepEqual(await procesarPendientes(), { enviados: 0, pendientes: 0, fallidos: 0 });
  // Toca y Zoho sigue caído (o sin red): sube el contador.
  await yaToca();
  modo = "red";
  assert.deepEqual(await procesarPendientes(), { enviados: 0, pendientes: 1, fallidos: 0 });
  assert.equal((await filas())[0].intentos, 2);
  // Zoho vuelve: se envía con los datos más recientes y se borra de la cola.
  await yaToca();
  modo = "ok";
  assert.deepEqual(await procesarPendientes(), { enviados: 1, pendientes: 0, fallidos: 0 });
  assert.equal(creados.at(-1)!.Phone, "611");
  assert.equal((await filas()).length, 0, "enviado: no se guardan datos personales");

  // Zoho rechaza el dato (400): no se reintenta, queda «fallido».
  modo = "rechaza";
  await sincronizarConZohoSinFallar({ email: "malo@test.com", nombre: "Malo" });
  assert.deepEqual((await filas()).map((x) => [x.email, x.estado]), [["malo@test.com", "fallido"]]);
  await yaToca();
  assert.deepEqual(await procesarPendientes(), { enviados: 0, pendientes: 0, fallidos: 0 }, "los fallidos no se reintentan");

  // Tras el máximo de intentos, se abandona.
  modo = "caido";
  await sincronizarConZohoSinFallar({ email: "eterno@test.com", nombre: "Eterno" });
  await query(`update zoho_pendientes set intentos = $1 where email = 'eterno@test.com'`, [MAX_INTENTOS - 1]);
  await yaToca();
  assert.deepEqual(await procesarPendientes(), { enviados: 0, pendientes: 0, fallidos: 1 });
  assert.equal((await filas()).find((x) => x.email === "eterno@test.com")!.estado, "fallido");

  // La purga de datos personales también vacía la cola pasado el plazo.
  await query(`update zoho_pendientes set created_at = now() - interval '40 days'`);
  const purga = await purgarDatosPersonales(30);
  assert.equal(purga.zoho, 2);
  assert.equal((await filas()).length, 0);

  // Perfil: solo cuentan los cambios en datos que van a Zoho.
  const usuario = { email: "u@test.com", name: "Ana", phone: "600", profile: { lastName: "Gil", country: "Italia", birthDate: "1999-01-01", sexo: "mujer", objective: "B2" } };
  assert.deepEqual(datosDeUsuario(usuario), {
    email: "u@test.com", nombre: "Ana", apellidos: "Gil", telefono: "600", fecha_nacimiento: "1999-01-01", sexo: "mujer", pais: "Italia", nacionalidad: null,
  });
  assert.equal(cambioDeContacto(usuario, { ...usuario, profile: { ...usuario.profile, objective: "C1", orientacion: {} } }), false, "orientación u objetivo: no");
  assert.equal(cambioDeContacto(usuario, { ...usuario, phone: "611" }), true, "teléfono: sí");
  assert.equal(cambioDeContacto(usuario, { ...usuario, profile: { ...usuario.profile, country: "Francia" } }), true, "país: sí");

  console.log("zohoCola: reintentos OK");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
