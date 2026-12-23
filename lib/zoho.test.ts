// Escritura en Zoho CRM desde el evaluador, con un Zoho simulado. Ejecutar: npm test
import assert from "node:assert/strict";
import { telefonoInternacional } from "./telefono";
import { usarBaseDePrueba, query } from "./pg";
import { esComercial } from "./db";
import { sincronizarConZoho, usarFetchDePrueba, vieneConGrupo, camposZoho, nombreCoincide, normalizar } from "./zoho";

usarBaseDePrueba();

let llamadas: { method: string; url: string; body: unknown }[] = [];
let personas: Record<string, unknown>[] = [];
let leads: Record<string, unknown>[] = [];
let tokens = 0;
let conPresupuesto = false; // Leads con los campos de presupuesto
let rechazaPresupuesto = false;

// Desplegables como los del CRM de Carlos V (recortados).
const desplegables = (modulo: string) => ({
  fields: [
    { api_name: "Sexo", pick_list_values: ["-None-", "Masculino", "Femenino", "Otro", "Prefiero no decir"].map((v) => ({ actual_value: v })) },
    { api_name: "Pais_actual", pick_list_values: ["Italia", "Francia"].map((v) => ({ actual_value: v })) },
    { api_name: "Nacionalidad", pick_list_values: ["Italia", "Francia"].map((v) => ({ actual_value: v })) },
    { api_name: "Pais_de_origen", pick_list_values: ["Italia", "Francia"].map((v) => ({ actual_value: v })) },
    { api_name: "Canal", pick_list_values: ["-None-", "B2B", "B2C"].map((v) => ({ actual_value: v })) },
    { api_name: "Lead_Source", pick_list_values: (modulo === "Leads" ? ["Evaluador de Nivel"] : ["App Carlos V Education"]).map((v) => ({ actual_value: v })) },
    ...(modulo === "Leads" && conPresupuesto ? [{ api_name: "Presupuestos" }, { api_name: "ID_presupuesto_grupo" }] : []),
  ],
});

const zohoSimulado = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(String(input));
  const method = init?.method ?? "GET";
  const body = typeof init?.body === "string" ? JSON.parse(init.body) : null;
  llamadas.push({ method, url: String(input), body });
  if (url.pathname.endsWith("/oauth/v2/token")) {
    tokens++;
    return Response.json({ access_token: "tok", expires_in: 3600 });
  }
  if (url.pathname.endsWith("/settings/fields")) return Response.json(desplegables(url.searchParams.get("module")!));
  const [, , , modulo, accion] = url.pathname.split("/"); // /crm/v8/<Modulo>[/search]
  const tabla = modulo === "Contacts" ? personas : leads;
  if (method === "GET" && /^\d+$/.test(accion ?? "")) {
    const r = tabla.find((x) => x.id === accion);
    return r ? Response.json({ data: [r] }) : new Response(null, { status: 204 });
  }
  if (accion === "search") {
    const q = url.searchParams;
    const digitos = (v: unknown) => String(v ?? "").replace(/\D/g, "");
    const crit = /^\((\w+):equals:(.+)\)$/.exec(q.get("criteria") ?? "");
    const r = tabla.filter((x) => !x._sinIndexar).filter((x) =>
      q.has("email") ? [x.Email, x.Email_personal].includes(q.get("email")) : q.has("phone") ? digitos(x.Phone) === digitos(q.get("phone")) : crit ? x[crit[1]] === crit[2] : false
    );
    return r.length ? Response.json({ data: r, info: { more_records: false } }) : new Response(null, { status: 204 });
  }
  const reg = (body as { data: Record<string, unknown>[] }).data[0];
  if (rechazaPresupuesto && reg.Presupuestos) return Response.json({ data: [{ status: "error", code: "INVALID_DATA", details: { api_name: "Presupuestos" } }] }, { status: 400 });
  if (method === "POST") {
    const id = `L${1000 + leads.length}`;
    tabla.push({ ...reg, id });
    return Response.json({ data: [{ status: "success", code: "SUCCESS", details: { id } }] }, { status: 201 });
  }
  Object.assign(tabla.find((x) => x.id === reg.id)!, reg);
  return Response.json({ data: [{ status: "success", code: "SUCCESS", details: { id: reg.id } }] });
}) as typeof fetch;
usarFetchDePrueba(zohoSimulado);

const reset = () => {
  llamadas = [];
  personas = [];
  leads = [];
};
const escrituras = () => llamadas.filter((l) => l.method !== "GET" && !l.url.includes("/oauth/")).map((l) => (l.body as { data: Record<string, unknown>[] }).data[0]);

(async () => {
  // Sin credenciales no hace nada.
  delete process.env.ZOHO_CRM_CLIENT_ID;
  assert.deepEqual(await sincronizarConZoho({ email: "x@y.com" }), { accion: "desactivado" });
  assert.equal(llamadas.length, 0);
  Object.assign(process.env, { ZOHO_CRM_CLIENT_ID: "id", ZOHO_CRM_CLIENT_SECRET: "s", ZOHO_CRM_REFRESH_TOKEN: "r" });

  // ---- Reglas puras ----
  assert.equal(vieneConGrupo({ ID_presupuesto_grupo: 123, Canal: "B2B" }), true);
  assert.equal(vieneConGrupo({ ID_presupuesto_grupo: 123, Canal: null }), true, "canal vacío también es distinto de B2C");
  assert.equal(vieneConGrupo({ ID_presupuesto_grupo: 123, Canal: "B2C" }), false);
  assert.equal(vieneConGrupo({ ID_presupuesto_grupo: null, Canal: "B2B" }), false);
  assert.equal(normalizar("  María-José   PÉREZ "), "maria jose perez");
  assert.equal(nombreCoincide({ nombre: "maria jose", apellidos: "Pérez García" }, { First_Name: "María José", Last_Name: "PEREZ" }), true, "tildes, mayúsculas y segundo apellido");
  assert.equal(nombreCoincide({ nombre: "Lucía", apellidos: "Pérez" }, { First_Name: "Pablo", Last_Name: "Pérez" }), false, "hermanos");
  assert.equal(nombreCoincide({ nombre: "Lucía", apellidos: "Pérez" }, { First_Name: "Lucía", Last_Name: "Gómez" }), false);

  const d = { email: "a@b.com", nombre: "Ana", apellidos: "", fecha_nacimiento: "1999-04-02", sexo: "mujer", pais: "Italia", campana: "aula-3" };
  assert.deepEqual(camposZoho(d, "personas"), { Email: "a@b.com", First_Name: "Ana", Date_of_Birth: "1999-04-02", Sexo: "Femenino", Pais_actual: "Italia", Nombre_de_Campa_a: "aula-3" });
  assert.equal(camposZoho(d, "leads").Fecha_de_nacimiento, "1999-04-02");

  // ---- 1. Mismo email, nombre y fecha: Persona con grupo → se actualiza y queda B2B ----
  reset();
  personas.push({ id: "P1", Email: "grupo@test.com", First_Name: "Gema", Last_Name: "Ruiz", Date_of_Birth: "2005-01-01", ID_presupuesto_grupo: 9, Canal: "B2B" });
  let r = await sincronizarConZoho({ email: "Grupo@Test.com", nombre: "Gema", apellidos: "Ruiz", fecha_nacimiento: "2005-01-01", pais: "Italia", nacionalidad: "Chequia" });
  assert.deepEqual(r, { accion: "persona_grupo", id: "P1", id_presupuesto_grupo: "9" });
  assert.deepEqual(escrituras(), [{ id: "P1", Pais_actual: "Italia" }], "solo lo vacío; Chequia no está en el desplegable");
  assert.equal(await esComercial("grupo@test.com"), false);

  // Persona sin grupo, ficha antigua sin fecha: basta el nombre → se actualiza y queda B2C.
  reset();
  personas.push({ id: "P2", Email: "b2c@test.com", First_Name: "Bea", Last_Name: "Sanz", ID_presupuesto_grupo: 9, Canal: "B2C" });
  r = await sincronizarConZoho({ email: "b2c@test.com", nombre: "Bea", apellidos: "Sanz", fecha_nacimiento: "2001-02-03", telefono: "600" });
  assert.deepEqual(r, { accion: "persona_comercial", id: "P2" });
  assert.equal(await esComercial("b2c@test.com"), true);

  // Email en el campo secundario de la ficha (Email_personal).
  reset();
  leads.push({ id: "L1", Email: "trabajo@test.com", Email_personal: "casa@test.com", First_Name: "Leo", Last_Name: "Viejo" });
  r = await sincronizarConZoho({ email: "casa@test.com", nombre: "Leo", apellidos: "Viejo", fecha_nacimiento: "2000-01-01" });
  assert.deepEqual(r, { accion: "lead_actualizado", id: "L1" });
  assert.equal(leads[0].Fecha_de_nacimiento, "2000-01-01");
  assert.equal(leads[0].Email, "trabajo@test.com", "no se cambia su email principal");

  // Coincidencia segura: solo se rellenan los campos vacíos; lo que ya tiene la ficha no se cambia (petición de Santiago).
  reset();
  personas.push({ id: "P5", Email: "marco@test.com", First_Name: "Marco", Last_Name: "Rossi", Phone: "+39 111", Date_of_Birth: "2007-05-05", Pais_actual: "Italia", ID_presupuesto_grupo: 990001, Canal: "B2B" });
  r = await sincronizarConZoho({ email: "marco@test.com", nombre: "Marco", apellidos: "Rossi", telefono: "+39 999", fecha_nacimiento: "2007-05-05", pais: "Francia", sexo: "hombre", nacionalidad: "Italia" });
  assert.equal(r.accion, "persona_grupo");
  assert.deepEqual(escrituras(), [{ id: "P5", Sexo: "Masculino", Nacionalidad: "Italia", Pais_de_origen: "Italia" }], "ni el teléfono ni el país se cambian");
  assert.equal(personas[0].Phone, "+39 111");
  assert.equal(personas[0].Pais_actual, "Italia");
  // Sin nada vacío que rellenar, no se escribe nada.
  llamadas = [];
  await sincronizarConZoho({ email: "marco@test.com", nombre: "Marco", apellidos: "Rossi", telefono: "+39 999", pais: "Francia", sexo: "hombre" });
  assert.equal(escrituras().length, 0);
  // Ficha sin fecha: la fecha que da se apunta (luego ya no se puede cambiar desde la web).
  reset();
  leads.push({ id: "L10", Email: "sinfecha@test.com", First_Name: "Ada", Last_Name: "Ruiz", Phone: "600" });
  await sincronizarConZoho({ email: "sinfecha@test.com", nombre: "Ada", apellidos: "Ruiz", fecha_nacimiento: "2001-01-01", telefono: "700" });
  assert.deepEqual(escrituras(), [{ id: "L10", Fecha_de_nacimiento: "2001-01-01" }]);

  // ---- 2. Email de la familia: el padre usa el mismo correo para sus hijos ----
  reset();
  personas.push({ id: "P-PADRE", Email: "familia@test.com", First_Name: "Juan", Last_Name: "Pérez", Date_of_Birth: "1975-05-05" });
  leads.push({ id: "L-HIJA", Email: "familia@test.com", First_Name: "Lucía", Last_Name: "Pérez", Fecha_de_nacimiento: "2010-03-03" });
  r = await sincronizarConZoho({ email: "familia@test.com", nombre: "Pablo", apellidos: "Pérez", fecha_nacimiento: "2008-08-08" });
  assert.equal(r.accion, "lead_creado", "otro hijo: lead nuevo, sin tocar al padre ni a la hermana");
  assert.equal(escrituras().length, 1);
  assert.equal(escrituras()[0].Tag, undefined);
  // y la hermana, con su nombre y fecha, se reconoce y actualiza
  r = await sincronizarConZoho({ email: "familia@test.com", nombre: "lucia", apellidos: "perez", fecha_nacimiento: "2010-03-03", telefono: "611" });
  assert.deepEqual(r, { accion: "lead_actualizado", id: "L-HIJA" });

  // Mismo email y nombre pero otra fecha de nacimiento: no es ella.
  reset();
  leads.push({ id: "L2", Email: "x@test.com", First_Name: "Eva", Last_Name: "Mora", Fecha_de_nacimiento: "1990-01-01" });
  r = await sincronizarConZoho({ email: "x@test.com", nombre: "Eva", apellidos: "Mora", fecha_nacimiento: "1991-01-01" });
  assert.equal(r.accion, "lead_creado");

  // Dos fichas encajan con el mismo email → duda: lead nuevo con etiqueta, sin tocar ninguna.
  reset();
  leads.push({ id: "L3", Email: "dup@test.com", First_Name: "Ana", Last_Name: "Gil" }, { id: "L4", Email: "dup@test.com", First_Name: "Ana", Last_Name: "Gil" });
  r = await sincronizarConZoho({ email: "dup@test.com", nombre: "Ana", apellidos: "Gil", fecha_nacimiento: "1999-09-09" });
  assert.equal(r.accion, "lead_revision");
  assert.equal(escrituras().length, 1, "solo se crea el lead nuevo");
  assert.deepEqual(escrituras()[0].Tag, [{ name: "Posible Duplicado" }]);

  // ---- 3. Email nuevo: se encuentra por teléfono → lead nuevo marcado, ficha intacta, B2B por prudencia ----
  reset();
  personas.push({ id: "P3", Email: "viejo@test.com", First_Name: "Rosa", Last_Name: "Vidal", Phone: "+34 600 111 222", Date_of_Birth: "2004-04-04", ID_presupuesto_grupo: 77, Canal: "B2B" });
  r = await sincronizarConZoho({ email: "nuevo@test.com", nombre: "Rosa", apellidos: "Vidal", telefono: "34600111222", fecha_nacimiento: "2004-04-04" });
  assert.deepEqual(r, { accion: "lead_revision", id: "L1000", coincide: [{ modulo: "Personas", id: "P3", por: "telefono" }] });
  const marcado = leads[0];
  assert.deepEqual(marcado.Tag, [{ name: "Posible Duplicado" }]);
  assert.match(String(marcado.Description), /^Posible duplicado de la Persona P3 \(mismo teléfono\)$/m);
  assert.equal(marcado.Lead_Source, "Evaluador de Nivel");
  assert.equal(personas[0].Email, "viejo@test.com", "la ficha existente no se toca");
  assert.equal(escrituras().length, 1);
  assert.equal(await esComercial("nuevo@test.com"), false, "posible persona de grupo: no se le ofrecen cursos");

  // Email y teléfono nuevos: se encuentra por nombre + fecha de nacimiento.
  reset();
  leads.push({ id: "L5", Email: "otro@test.com", First_Name: "Íñigo", Last_Name: "Ortiz", Fecha_de_nacimiento: "1988-12-12" });
  r = await sincronizarConZoho({ email: "inigo@test.com", nombre: "Inigo", apellidos: "Ortiz Sáez", fecha_nacimiento: "1988-12-12" });
  assert.equal(r.accion, "lead_revision");
  assert.deepEqual((r as { coincide: unknown }).coincide, [{ modulo: "Leads", id: "L5", por: "nombre_y_fecha" }]);

  // Mismo cumpleaños, otra persona: no cuenta.
  reset();
  leads.push({ id: "L6", Email: "z@test.com", First_Name: "Marta", Last_Name: "León", Fecha_de_nacimiento: "1988-12-12" });
  r = await sincronizarConZoho({ email: "q@test.com", nombre: "Inigo", apellidos: "Ortiz", fecha_nacimiento: "1988-12-12" });
  assert.equal(r.accion, "lead_creado");

  // ---- 4. Nadie: lead nuevo con origen (Last_Name obligatorio en Zoho) ----
  reset();
  r = await sincronizarConZoho({ email: "solo@test.com", nombre: "Nora", sexo: "hombre" });
  assert.equal(r.accion, "lead_creado");
  assert.deepEqual(leads[0], { Email: "solo@test.com", First_Name: "Nora", Sexo: "Masculino", Lead_Source: "Evaluador de Nivel", Last_Name: "Nora", id: "L1000" });

  // ---- 5. Enlace del grupo (/test-adaptativo?grupo=<codigo>) ----
  const grupo = { codigo: "viaje-roma-ab12", nombre: "Viaje Roma 2027", colegio: "Liceo Galilei", presupuesto: "990001" };
  // Nadie: lead nuevo con Canal B2B y el grupo en la descripción; en la web, sin cursos ni pago.
  reset();
  r = await sincronizarConZoho({ email: "alumno.grupo@test.com", nombre: "Gio", apellidos: "Rossi", grupo });
  assert.equal(r.accion, "lead_creado");
  assert.equal(leads[0].Canal, "B2B");
  assert.match(String(leads[0].Description), /enlace del grupo «Viaje Roma 2027» \(Liceo Galilei; código viaje-roma-ab12; presupuesto nº 990001\)/);
  assert.equal(leads[0].Tag, undefined);
  assert.equal(await esComercial("alumno.grupo@test.com"), false);
  // Posible duplicado y grupo: las dos notas en la descripción.
  reset();
  leads.push({ id: "L7", Email: "otra@test.com", First_Name: "Gio", Last_Name: "Rossi", Phone: "333 1", Fecha_de_nacimiento: "2008-01-01" });
  r = await sincronizarConZoho({ email: "gio2@test.com", nombre: "Gio", apellidos: "Rossi", telefono: "3331", fecha_nacimiento: "2008-01-01", grupo });
  assert.equal(r.accion, "lead_revision");
  assert.match(String(leads[1].Description), /enlace del grupo[\s\S]*Posible duplicado del Lead/);
  // Lead que ya existe: Canal B2B solo si lo tenía vacío; nunca se pisa.
  reset();
  leads.push({ id: "L8", Email: "existe@test.com", First_Name: "Ana", Last_Name: "Bo", Canal: "B2C" }, { id: "L9", Email: "vacio@test.com", First_Name: "Eva", Last_Name: "Ca" });
  await sincronizarConZoho({ email: "existe@test.com", nombre: "Ana", apellidos: "Bo", grupo });
  await sincronizarConZoho({ email: "vacio@test.com", nombre: "Eva", apellidos: "Ca", grupo });
  assert.equal(leads[0].Canal, "B2C", "no se pisa el canal que ya tenía");
  assert.equal(leads[1].Canal, "B2B");
  assert.equal(leads[0].Description, undefined, "no se toca la descripción de un lead que ya existe");
  // Persona sin grupo en Zoho: su ficha no gana grupo ni canal, pero en la web queda B2B.
  reset();
  personas.push({ id: "P9", Email: "persona@test.com", First_Name: "Leo", Last_Name: "Ma", Canal: "B2C" });
  r = await sincronizarConZoho({ email: "persona@test.com", nombre: "Leo", apellidos: "Ma", grupo });
  assert.equal(r.accion, "persona_comercial");
  assert.equal(personas[0].Canal, "B2C");
  assert.equal(personas[0].ID_presupuesto_grupo, undefined);
  assert.equal(await esComercial("persona@test.com"), false);

  // Presupuesto en Leads: sin los campos en Zoho no se envía; con ellos, sí; y si Zoho lo rechaza, el lead no se pierde.
  const conId = { ...grupo, id_zoho: "1024966000053007002" };
  reset();
  await sincronizarConZoho({ email: "pre0@test.com", nombre: "Pia", apellidos: "Uno", grupo: conId });
  assert.equal(leads[0].Presupuestos, undefined, "los campos aún no existen");
  conPresupuesto = true;
  usarFetchDePrueba(zohoSimulado);
  reset();
  await sincronizarConZoho({ email: "pre1@test.com", nombre: "Pia", apellidos: "Dos", grupo: conId });
  assert.deepEqual(leads[0].Presupuestos, { id: "1024966000053007002" });
  assert.equal(leads[0].ID_presupuesto_grupo, 990001);
  reset();
  leads.push(
    { id: "30", Email: "pre2@test.com", First_Name: "Ana", Last_Name: "Bo", Canal: "B2B", Presupuestos: { id: "7" }, ID_presupuesto_grupo: 7 },
    { id: "31", Email: "pre3@test.com", First_Name: "Eva", Last_Name: "Ca" },
    { id: "32", Email: "pre4@test.com", First_Name: "Leo", Last_Name: "Di", Canal: "B2C" },
  );
  await sincronizarConZoho({ email: "pre2@test.com", nombre: "Ana", apellidos: "Bo", grupo: conId });
  await sincronizarConZoho({ email: "pre3@test.com", nombre: "Eva", apellidos: "Ca", grupo: conId });
  await sincronizarConZoho({ email: "pre4@test.com", nombre: "Leo", apellidos: "Di", grupo: conId });
  assert.equal(leads[0].ID_presupuesto_grupo, 7, "no se pisa el presupuesto que ya tenía");
  assert.equal(leads[1].ID_presupuesto_grupo, 990001);
  assert.equal(leads[2].ID_presupuesto_grupo, undefined, "un lead B2C no gana presupuesto");
  reset();
  rechazaPresupuesto = true;
  r = await sincronizarConZoho({ email: "pre5@test.com", nombre: "Pia", apellidos: "Tres", grupo: conId });
  assert.equal(r.accion, "lead_creado");
  assert.match(String(leads[0].Description), /presupuesto nº 990001/);
  assert.equal(leads[0].Presupuestos, undefined);
  rechazaPresupuesto = conPresupuesto = false;
  usarFetchDePrueba(zohoSimulado);
  tokens = 0; // al cambiar los campos se ha olvidado también el token

  // Teléfono en formato internacional.
  assert.equal(telefonoInternacional("600 11 12 22", "España"), "+34600111222");
  assert.equal(telefonoInternacional("0034 600-111-222"), "+34600111222");
  assert.equal(telefonoInternacional("+44 (0)20 7946 0958", "España"), "+442079460958");
  assert.equal(telefonoInternacional("333 123 4567", "Italia"), null, "el prefijo no se adivina");
  assert.equal(telefonoInternacional("+34 600 111", "España"), null, "incompleto");
  assert.equal(camposZoho({ email: "a@b.es", telefono: "600 111 222", pais: "España" }, "leads").Phone, "+34600111222");
  assert.equal(camposZoho({ email: "a@b.es", telefono: "333 123", pais: "Italia" }, "leads").Phone, "333 123", "no se pierde");

  // 6. «¿Vienes con un grupo o agencia?» = sí (Carlos V, 14/12): lead nuevo con Canal B2B; uno que existe, solo si no tenía.
  reset();
  r = await sincronizarConZoho({ email: "agencia@test.com", nombre: "Kenji", apellidos: "Tanaka", con_grupo: true, acepta_tc: true });
  assert.equal(r.accion, "lead_creado");
  assert.equal(leads[0].Canal, "B2B");
  assert.equal(leads[0].Aceptacion_T_C, true);
  assert.equal(leads[0].Description, undefined, "sin enlace del grupo no hay nada que contar");
  assert.equal(await esComercial("agencia@test.com"), true, "en la web no cambia: lo dice el alumno");
  reset();
  leads.push({ id: "L20", Email: "ya@test.com", First_Name: "Ana", Last_Name: "Bo", Canal: "B2C", Aceptacion_T_C: false });
  await sincronizarConZoho({ email: "ya@test.com", nombre: "Ana", apellidos: "Bo", con_grupo: true, acepta_tc: true });
  assert.equal(leads[0].Canal, "B2C", "no se pisa el canal que ya tenía");
  assert.equal(leads[0].Aceptacion_T_C, true, "la casilla sin marcar cuenta como vacía");
  reset();
  r = await sincronizarConZoho({ email: "b2c@test.com", nombre: "Ana", con_grupo: false });
  assert.equal(leads[0].Canal, undefined);

  // 7. Zoho tarda en indexar: el resultado del test llega antes de que la búsqueda encuentre el lead
  //    recién creado. Se usa la ficha recordada (zoho_fichas) y no se crea otro lead.
  reset();
  leads.push({ id: "7001", Email: "hiroshi@test.com", First_Name: "Hiroshi", Last_Name: "Sato", _sinIndexar: true });
  await query(`insert into zoho_fichas (email, modulo, id) values ('hiroshi@test.com', 'Leads', '7001')`);
  r = await sincronizarConZoho({ email: "hiroshi@test.com", nombre: "Hiroshi", apellidos: "Sato", telefono: "+81 90 1" });
  assert.deepEqual(r, { accion: "lead_actualizado", id: "7001" });
  assert.equal(leads.length, 1);
  assert.equal(leads[0].Phone, "+81 90 1");
  // Otro hijo con el mismo email: la ficha recordada no es la suya; se busca como siempre.
  r = await sincronizarConZoho({ email: "hiroshi@test.com", nombre: "Yuki", apellidos: "Sato" });
  assert.equal(r.accion, "lead_creado");

  // El token y los desplegables se piden una vez y se reutilizan.
  assert.equal(tokens, 1);
  assert.equal(llamadas.filter((l) => l.url.includes("settings/fields")).length, 0, "desplegables ya en caché");

  // Un error de Zoho se propaga con su código.
  usarFetchDePrueba((async (u: RequestInfo | URL) =>
    String(u).includes("token") ? Response.json({ access_token: "t", expires_in: 3600 }) : Response.json({ code: "INVALID_DATA" }, { status: 400 })) as typeof fetch);
  await assert.rejects(sincronizarConZoho({ email: "e@test.com" }), /HTTP 400.*INVALID_DATA/);

  console.log("zoho.test: OK");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
