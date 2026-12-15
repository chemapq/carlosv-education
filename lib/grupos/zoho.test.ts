// Gestor de grupos → Zoho, con un Zoho simulado en memoria y Postgres en memoria (PGlite). Ejecutar: npm test
import assert from "node:assert/strict";
import { usarBaseDePrueba, query } from "../pg";
import { reiniciarEsquema } from "./esquema";
import { actualizarPrograma, anadirPersona, programaPorEnlace, regenerarEnlace, anadirRequisito, bajaPersona, crearPrograma, pagoManual, registrarDocumento, revisarDocumento, vincular, anadirPlazo } from "./datos";
import { mismoNombre, partirNombre, procesarAlEncolar, procesarColaGrupos, ETIQUETA_BAJA } from "./zoho";
import { usarFetchDePrueba, ETIQUETA_REVISION } from "../zoho";
import { createUser } from "../db";

usarBaseDePrueba();
reiniciarEsquema();
Object.assign(process.env, { ZOHO_CRM_CLIENT_ID: "id", ZOHO_CRM_CLIENT_SECRET: "s", ZOHO_CRM_REFRESH_TOKEN: "r" });
procesarAlEncolar(false);

// ---------------- Zoho simulado ----------------
type Reg = Record<string, unknown> & { id: string };
const zoho: Record<string, Reg[]> = {
  Quotes: [
    { id: "900000000000000501", ID_presupuesto: 501, Subject: "Lincoln 2027", Fecha_de_llegada: "2027-03-10", Fecha_de_finalizacion: "2027-03-20" },
    { id: "900000000000000602", ID_presupuesto: 602, Subject: "Roma 2027", Account_Name: { id: "7", name: "Liceo Galilei" }, Fecha_de_llegada: "2027-04-01" },
  ],
  // El comercial ya cargó a Lucía en el presupuesto.
  Contacts: [
    { id: "1001", First_Name: "Lucía", Last_Name: "Pérez", ID_presupuesto_grupo: 501, Email: null },
    { id: "1009", First_Name: "Otra", Last_Name: "Persona", Email: "familia@x.com" },
  ],
  Leads: [{ id: "2001", First_Name: "Ana", Last_Name: "Ruiz", Email: "ana@x.com" }],
  Cobros: [],
};
const log: { method: string; ruta: string; body?: Record<string, unknown> }[] = [];
let caido = false;
let tutorConFiltro = false; // el lookup Tutor del CRM real tiene un filtro que la familia puede no cumplir
let n = 0;
const ok = (id: string) => Response.json({ data: [{ status: "success", details: { id } }] });

usarFetchDePrueba((async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(String(input));
  if (url.pathname.endsWith("/oauth/v2/token")) return Response.json({ access_token: "t", expires_in: 3600 });
  if (caido) return Response.json({ code: "INTERNAL_ERROR" }, { status: 503 });
  const method = init?.method ?? "GET";
  const partes = url.pathname.split("/crm/v8/")[1].split("/").map(decodeURIComponent);
  const body = init?.body ? JSON.parse(String(init.body)) : undefined;
  log.push({ method, ruta: partes.join("/"), body: body?.data?.[0] ?? body });
  const [mod, id, accion] = partes;
  if (mod === "settings") return Response.json({ fields: [{ api_name: "Lead_Source", pick_list_values: [{ actual_value: "App Carlos V Education" }] }] });
  const tabla = zoho[mod];
  if (id === "search") {
    const email = url.searchParams.get("email");
    const crit = url.searchParams.get("criteria")?.match(/^\((\w+):equals:(.+)\)$/);
    const r = tabla.filter((x) => (email ? x.Email === email : crit ? String(x[crit[1]]) === crit[2] : false));
    return r.length ? Response.json({ data: r, info: { more_records: false } }) : new Response(null, { status: 204 });
  }
  if (accion === "Notes" || accion === "actions") return Response.json({ data: [{ status: "success", details: { id: "N" } }] });
  if (method === "GET" && !id) return Response.json({ data: tabla, info: { more_records: false } }); // lista
  if (method === "GET") {
    const r = tabla.find((x) => x.id === id);
    return r ? Response.json({ data: [r] }) : new Response(null, { status: 204 });
  }
  const d = body.data[0];
  if (method === "PUT" && tutorConFiltro && "Tutor" in body.data[0])
    return Response.json({ data: [{ code: "FILTER_CRITERIA_NOT_SATISFIED", status: "error", message: "lookup filter" }] }, { status: 400 });
  if (method === "PUT") {
    Object.assign(tabla.find((x) => x.id === d.id)!, d);
    return ok(d.id);
  }
  const nuevo = { ...d, id: String(3000 + ++n) };
  tabla.push(nuevo);
  return ok(nuevo.id);
}) as typeof fetch);

const escrituras = (mod: string) => log.filter((l) => l.method !== "GET" && l.ruta.startsWith(mod) && !l.ruta.includes("/"));
const de = (mod: string, id: string) => zoho[mod].find((x) => x.id === id)!;
const cola = () => query<{ tipo: string; estado: string; intentos: number }>(`select tipo, estado, intentos from g_zoho_cola order by id`);
const idZoho = async (id: string) => (await query(`select id_zoho from g_personas where id = $1`, [id]))[0].id_zoho as string | null;

(async () => {
  // Nombres: el gestor tiene un solo campo.
  assert.deepEqual(partirNombre("Ana María García López"), { First_Name: "Ana María", Last_Name: "García López" });
  assert.deepEqual(partirNombre("Marco Rossi"), { First_Name: "Marco", Last_Name: "Rossi" });
  assert.ok(mismoNombre("Lucía Pérez Gómez", { First_Name: "Lucia", Last_Name: "PEREZ" }));
  assert.ok(!mismoNombre("Lucía Pérez Gómez", { First_Name: "Lucía", Last_Name: "García" }));

  // Sin presupuesto vinculado no se envía nada (y la cola no se queda con ello).
  const p = await crearPrograma({ nombre: "Madrid 2027", colegio: "Lincoln High School" });
  const lucia = await anadirPersona(p.id, { rol: "participante", nombre: "Lucía Pérez Gómez", menor: true });
  const marco = await anadirPersona(p.id, { rol: "participante", nombre: "Marco Rossi", email: "marco@x.com" });
  const ana = await anadirPersona(p.id, { rol: "participante", nombre: "Ana Ruiz", email: "ana@x.com" });
  await procesarColaGrupos();
  assert.equal(escrituras("Contacts").length, 0);
  assert.equal((await cola()).length, 0);

  // Presupuesto inexistente: fallido al momento (un dato mal puesto no se arregla reintentando).
  await actualizarPrograma(p.id, { id_zoho: "777" });
  await procesarColaGrupos();
  assert.deepEqual((await cola()).map((x) => [x.tipo, x.estado]), [["programa", "fallido"]]);
  await query(`delete from g_zoho_cola`);

  // CVE pone el «ID presupuesto»: se guarda el registro, se completan las fechas y se envía a todos.
  await actualizarPrograma(p.id, { id_zoho: "501" });
  await procesarColaGrupos();
  const [prog] = await query(`select id_zoho, zoho_presupuesto, fecha_inicio from g_programas where id = $1`, [p.id]);
  assert.equal(prog.id_zoho, "900000000000000501");
  assert.equal(Number(prog.zoho_presupuesto), 501);
  assert.ok(prog.fecha_inicio, "fecha de llegada del presupuesto");
  assert.equal((await cola()).length, 0);
  // Volver a guardar lo mismo no vuelve a enviar.
  const antes = log.length;
  await actualizarPrograma(p.id, { id_zoho: "900000000000000501", nombre: "Madrid 2027" });
  assert.equal((await cola()).length, 0);
  assert.equal(log.length, antes);

  // Lucía ya estaba en el presupuesto: se actualiza su Persona, no se crea otra.
  assert.equal(await idZoho(lucia.persona.id), "1001");
  assert.equal(de("Contacts", "1001").Canal, "B2B");
  assert.deepEqual(de("Contacts", "1001").Presupuestos, { id: "900000000000000501" });
  // Marco es nuevo: Persona creada con el origen de la app.
  const cm = de("Contacts", (await idZoho(marco.persona.id))!);
  assert.equal(cm.First_Name, "Marco");
  assert.equal(cm.Email, "marco@x.com");
  assert.equal(cm.ID_presupuesto_grupo, 501);
  assert.equal(cm.Lead_Source, "App Carlos V Education");
  assert.equal(cm.Tag, undefined);
  // Ana tiene un lead sin convertir con su email y nombre: Persona nueva para revisar.
  const ca = de("Contacts", (await idZoho(ana.persona.id))!);
  assert.deepEqual(ca.Tag, [{ name: ETIQUETA_REVISION }]);
  assert.match(String(ca.Description), /Leads 2001/);
  // La B2B queda reflejada en la web para quien tiene email propio.
  assert.equal((await query(`select canal from crm_canal where email = 'marco@x.com'`))[0]?.canal, "B2B");
  // Notas: una por alta.
  assert.equal(log.filter((l) => l.ruta.endsWith("/Notes")).length, 3);

  // La familia de Lucía se registra: Persona con su nombre y email (no se confunde con C9) y nota en Lucía.
  const u = await createUser({ email: "familia@x.com", name: "Carmen Gómez", role: "grupo", salt: "s", hash: "h", consent: true });
  await vincular(lucia.familia!.persona.id, u.id);
  await procesarColaGrupos();
  const fam = await idZoho(lucia.familia!.persona.id);
  assert.ok(fam && fam !== "1009");
  assert.equal(de("Contacts", fam).Last_Name, "Gómez");
  assert.equal(de("Contacts", "1001").Tutor, undefined);
  assert.ok(log.some((l) => l.ruta === "Contacts/1001/Notes" && JSON.stringify(l.body).includes(fam)));

  // Pasaporte validado → casilla en su Persona.
  const req = await anadirRequisito(p.id, { nombre: "Pasaporte" });
  const doc = await registrarDocumento({ participante_id: lucia.persona.id, requisito_id: req.id, fichero: "f", nombre: "p.pdf", mime: "application/pdf", bytes: 1, subido_por: lucia.familia!.persona.id });
  await revisarDocumento(p.id, doc.id, "validado", null, "CVE");
  await procesarColaGrupos();
  assert.equal(de("Contacts", "1001").Escaneado_de_pasaporte, true);

  // Cobro manual → Cobros, una sola vez.
  const pl = await anadirPlazo(p.id, { concepto: "Reserva", importe: 300 });
  const pago = await pagoManual(p.id, marco.persona.id, pl.id, 300, "transferencia", "CVE");
  await procesarColaGrupos();
  assert.equal(zoho.Cobros.length, 1);
  const cobro = zoho.Cobros[0];
  assert.deepEqual(cobro.Presupuesto, { id: "900000000000000501" });
  assert.deepEqual(cobro.Nombre_de_Participante, { id: cm.id });
  assert.equal(cobro.Importe_de_Cobro, 300);
  assert.equal(cobro.Forma_de_pago_Cobros, "Manual");
  assert.match(String(cobro.Obs), new RegExp(`Reserva[\\s\\S]*${pago}`));
  await query(`insert into g_zoho_cola (tipo, ref) values ('pago', $1)`, [pago]);
  await procesarColaGrupos();
  assert.equal(zoho.Cobros.length, 1, "no se duplica");

  // El servidor cayó tras crear el cobro en Zoho y antes de apuntar su ID: se recupera, no se crea otro.
  const pago2 = await pagoManual(p.id, marco.persona.id, pl.id, 50, null, "CVE");
  const cobrosAntes = zoho.Cobros.length;
  zoho.Cobros.push({ id: "5555", Obs: `Madrid 2027 · Reserva\nRef. ${pago2}` }); // lo que llegó a Zoho
  await query(`insert into g_zoho_cobros (pago_id) values ($1)`, [pago2]); // «enviando», sin ID
  await procesarColaGrupos();
  assert.equal(zoho.Cobros.length, cobrosAntes + 1, "no se crea un segundo cobro");
  assert.equal((await query(`select id_zoho from g_zoho_cobros where pago_id = $1`, [pago2]))[0].id_zoho, "5555");
  // Se cortó antes de llegar a Zoho: se crea normalmente.
  const pago3 = await pagoManual(p.id, marco.persona.id, pl.id, 20, null, "CVE");
  await query(`delete from g_zoho_cola where ref = $1`, [pago3]);
  await query(`insert into g_zoho_cobros (pago_id) values ($1)`, [pago3]);
  await query(`insert into g_zoho_cola (tipo, ref) values ('pago', $1)`, [pago3]);
  await procesarColaGrupos();
  assert.equal(zoho.Cobros.length, cobrosAntes + 2);
  assert.ok((await query(`select id_zoho from g_zoho_cobros where pago_id = $1`, [pago3]))[0].id_zoho);

  // Zoho caído: queda pendiente y se reintenta.
  caido = true;
  await bajaPersona(p.id, marco.persona.id);
  await procesarColaGrupos();
  assert.deepEqual((await cola()).map((x) => [x.tipo, x.estado, x.intentos]), [["persona", "pendiente", 1]]);
  caido = false;
  await query(`update g_zoho_cola set proximo = now() - interval '1 second'`);
  await procesarColaGrupos();
  assert.equal((await cola()).length, 0);
  // Baja: se quita el presupuesto de su Persona y se etiqueta.
  assert.equal(de("Contacts", cm.id).Presupuestos, null);
  assert.equal(de("Contacts", cm.id).ID_presupuesto_grupo, null);
  assert.ok(log.some((l) => l.ruta === `Contacts/${cm.id}/actions/add_tags` && JSON.stringify(l.body).includes(ETIQUETA_BAJA)));
  // Vuelve (CVE le renueva el enlace): recupera el presupuesto y se le quita la etiqueta de baja.
  await regenerarEnlace(p.id, marco.persona.id);
  await procesarColaGrupos();
  assert.equal(de("Contacts", cm.id).ID_presupuesto_grupo, 501);
  assert.ok(log.some((l) => l.ruta === `Contacts/${cm.id}/actions/remove_tags` && JSON.stringify(l.body).includes(ETIQUETA_BAJA)));
  assert.ok(log.some((l) => l.ruta === `Contacts/${cm.id}/Notes` && JSON.stringify(l.body).includes("Vuelve al viaje")));

  // Las casillas solo se marcan: un documento rechazado no desmarca lo que hay en Zoho.
  const otro = await registrarDocumento({ participante_id: lucia.persona.id, requisito_id: req.id, fichero: "f2", nombre: "p2.pdf", mime: "application/pdf", bytes: 1, subido_por: lucia.familia!.persona.id });
  await revisarDocumento(p.id, otro.id, "rechazado", "borroso", "CVE");
  await procesarColaGrupos();
  assert.equal(de("Contacts", "1001").Escaneado_de_pasaporte, true);

  // Aunque Zoho tenga el filtro en Tutor, no se intenta: la familia va en una nota.
  tutorConFiltro = true;
  const pablo = await anadirPersona(p.id, { rol: "participante", nombre: "Pablo Sanz Gil", menor: true });
  const u2 = await createUser({ email: "sanz@x.com", name: "Elena Gil", role: "grupo", salt: "s", hash: "h", consent: true });
  await vincular(pablo.familia!.persona.id, u2.id);
  await procesarColaGrupos();
  assert.equal((await cola()).length, 0, "no queda nada fallido");
  const cp = de("Contacts", (await idZoho(pablo.persona.id))!);
  assert.equal(cp.ID_presupuesto_grupo, 501);
  assert.equal(cp.Tutor, undefined);
  assert.ok(log.some((l) => l.ruta === `Contacts/${cp.id}/Notes` && JSON.stringify(l.body).includes("Elena Gil")));

  // Enlace del evaluador con el ID del presupuesto (campo «Enlace de evaluador» de Zoho).
  await actualizarPrograma(p.id, { estado: "abierto" });
  assert.equal((await programaPorEnlace("900000000000000501"))?.codigo, p.codigo, "presupuesto ya vinculado → su programa");
  const roma = await programaPorEnlace("900000000000000602");
  assert.deepEqual([roma?.nombre, roma?.colegio, roma?.presupuesto], ["Roma 2027", "Liceo Galilei", "602"], "presupuesto sin programa → se crea");
  const [pr] = await query(`select estado, id_zoho, fecha_inicio from g_programas where codigo = $1`, [roma!.codigo]);
  assert.deepEqual([pr.estado, pr.id_zoho, !!pr.fecha_inicio], ["abierto", "900000000000000602", true]);
  assert.equal((await programaPorEnlace("900000000000000602"))?.codigo, roma!.codigo, "no se duplica");
  assert.equal((await programaPorEnlace(roma!.codigo))?.codigo, roma!.codigo, "el código de la app sigue valiendo");
  const lecturas = log.length;
  assert.equal(await programaPorEnlace("900000000000000999"), null, "presupuesto que no existe");
  assert.equal(await programaPorEnlace("900000000000000999"), null);
  assert.equal(log.filter((l, i) => i >= lecturas && l.ruta.startsWith("Quotes/")).length, 1, "no se vuelve a preguntar a Zoho");
  await query(`update g_programas set estado = 'archivado' where codigo = $1`, [roma!.codigo]);
  assert.equal(await programaPorEnlace("900000000000000602"), null, "archivado: no vale ni se recrea");

  // Nunca salen datos de salud ni ficheros.
  assert.ok(!JSON.stringify(log).match(/alergia|medicacion|fichero|token/i));

  console.log("grupos/zoho.test: ok");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
