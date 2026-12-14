// Resultado del test en el subformulario de Zoho (lib/zohoTest.ts), con un Zoho simulado. Ejecutar: npm test
import assert from "node:assert/strict";
import { usarBaseDePrueba, query } from "./pg";
import { registrarEvaluacion } from "./db";
import { usarFetchDePrueba } from "./zoho";
import { filaDelTest, filaDeLaFase2, procesarTestsZoho, testBase, SUBFORM } from "./zohoTest";

usarBaseDePrueba();

type Fila = Record<string, unknown> & { id: string };
const fichas: Record<string, Record<string, unknown>> = {}; // "<Modulo>/<id>" → registro
const convertidos: Record<string, string> = {}; // lead convertido → Persona ($converted_detail)
let siguiente = 1;
const NIV = ["-None-", "A1", "A2", "B1", "B2", "C1", "C2"];
const desplegables = {
  fields: [
    { api_name: "Idioma", pick_list_values: ["Español", "Inglés"] },
    { api_name: "Tipo_de_entrada", pick_list_values: ["Test de Nivel", "Certificación oficial"] },
    { api_name: "Estado_Correccion", pick_list_values: ["En curso", "Pendiente revisión humana", "En revisión docente", "Completado y validado"] },
    ...["Nivel_idioma_global", "Nivel_Intermedio_Adjudicado", "Nivel_Gramatica", "Nivel_Lectora", "Nivel_Auditiva", "Nivel_Expresion_Escrita", "Nivel_Expresion_Oral"].map((api_name) => ({ api_name, pick_list_values: NIV })),
  ].map((f) => ({ ...f, pick_list_values: f.pick_list_values.map((v) => ({ actual_value: v })) })),
};

// Como el sandbox (14/12/2026): una fila con id se actualiza, una sin id se añade, las que no se mandan se quedan.
usarFetchDePrueba((async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(String(input));
  if (url.pathname.endsWith("/oauth/v2/token")) return Response.json({ access_token: "tok", expires_in: 3600 });
  if (url.pathname.endsWith("/settings/fields")) return Response.json(desplegables);
  const [, , , modulo, id] = url.pathname.split("/");
  if ((init?.method ?? "GET") === "GET") {
    if (url.searchParams.get("converted") === "true")
      return convertidos[id] ? Response.json({ data: [{ id, $converted_detail: { contact: convertidos[id] } }] }) : new Response(null, { status: 204 });
    const r = fichas[`${modulo}/${id}`];
    return r ? Response.json({ data: [structuredClone(r)] }) : new Response(null, { status: 204 });
  }
  const cambios = JSON.parse(String(init!.body)).data[0] as Record<string, unknown>;
  const reg = fichas[`${modulo}/${cambios.id}`];
  for (const [k, v] of Object.entries(cambios)) {
    if (k !== SUBFORM[modulo]) { reg[k] = v; continue; }
    const filas = ((reg[k] as Fila[] | undefined) ??= []);
    for (const f of v as Record<string, unknown>[]) {
      const hay = filas.find((x) => x.id === f.id);
      if (hay) Object.assign(hay, f);
      else filas.push({ ...f, id: `F${siguiente++}` });
    }
  }
  return Response.json({ data: [{ status: "success", details: { id: cambios.id } }] });
}) as typeof fetch);

const filas = (clave: string) => (fichas[clave][SUBFORM[clave.split("/")[0]]] as Fila[] | undefined) ?? [];
const habilidades = [
  { destreza: "gramatica", nivel: "B1", preguntas: 15, aciertos: 11 },
  { destreza: "lectora", nivel: "B2", preguntas: 6, aciertos: 5 },
  { destreza: "auditiva", nivel: "A2", preguntas: 6, aciertos: 3 },
];

(async () => {
  // 1. Filas que se construyen.
  const ev = { id: "e1", tipo: "adaptativo", nivel: "B1", created_at: "2026-12-13T23:30:00Z", detalle: { nivel_provisional: "B1", habilidades } };
  assert.deepEqual(filaDelTest(ev), {
    Tipo_de_entrada: "Test de Nivel",
    Idioma: "Español",
    Fecha_test_evaluacion: "2026-12-14", // 00:30 en Madrid
    Nivel_Gramatica: "B1", Aciertos_Gramatica: 11,
    Nivel_Lectora: "B2", Aciertos_Lectora: 5,
    Nivel_Auditiva: "A2", Aciertos_Auditiva: 3,
    Nota_Intermedia: 6.89, // (7,33 + 8,33 + 5) / 3
    Nivel_Intermedio_Adjudicado: "B1",
    Estado_Correccion: "En curso",
  });
  // Formato de /api/adaptive-log (con sesión).
  const conSesion = filaDelTest({ ...ev, detalle: { habilidades: [{ skill: "gramatica", level: "A2", count: 10, correct: 6 }] } });
  assert.equal(conSesion.Nivel_Gramatica, "A2");
  assert.equal(conSesion.Nota_Intermedia, 6);
  assert.equal(conSesion.Nivel_Intermedio_Adjudicado, "B1", "sin nivel provisional, el de la evaluación");

  process.env.URL_PUBLICA = "https://qa.ejemplo.es/";
  const fase2 = {
    id: "e2", tipo: "final", nivel: "B1", created_at: "2026-12-14T10:00:00Z",
    detalle: {
      fase: "produccion", comprension: "B1", nivel_ia: "B1", subnivel_ia: "B1.3", revisar: true,
      escritas: [
        { titulo: "Un correo", nivel_tarea: "B1", texto: "Hola Marta…", correccion: { nivel: "B2", feedback: "Bien organizado.", fuente: "claude" } },
        { titulo: "Una opinión", nivel_tarea: "B2", texto: "Creo que…", correccion: { nivel: "B1", feedback: null, fuente: "heuristica" } },
      ],
      oral: { titulo: "Tu ciudad", nivel_tarea: "B1", transcripcion: "vivo en roma", audio_id: "11111111-2222-3333-4444-555555555555", correccion: { nivel: "A2", feedback: "Habla con pausas.", fuente: "claude" } },
      validacion: { estado: "pendiente" },
    },
  };
  const f2 = filaDeLaFase2(fase2, true);
  assert.equal(f2.Nivel_Expresion_Escrita, "B1", "con varias tareas, el nivel más bajo");
  assert.equal(f2.Nivel_Expresion_Oral, "A2");
  assert.equal(f2.Texto_Expresion_Escrita, "Un correo (B1)\nHola Marta…\n\nUna opinión (B2)\nCreo que…");
  assert.equal(f2.Enlace_Grabacion_Oral, "https://qa.ejemplo.es/api/docente/audios/11111111-2222-3333-4444-555555555555");
  assert.equal(f2.Estado_Correccion, "Pendiente revisión humana");
  assert.equal(f2.Nivel_idioma_global, undefined, "el nivel global solo lo pone el profesor");
  assert.equal(f2.Tipo_de_entrada, "Test de Nivel", "siempre: Zoho lo pierde al convertir el lead");
  assert.equal(f2.Fecha_test_evaluacion, undefined, "completa la fila de su test");
  assert.match(String(f2.Precorreccion_IA), /^Nivel propuesto por la IA: B1 \(B1\.3\) · conviene revisarlo/);
  assert.match(String(f2.Precorreccion_IA), /Una opinión» \(tarea B2\): B1 \(estimación automática, sin IA\)/);
  assert.match(String(f2.Precorreccion_IA), /Transcripción automática: vivo en roma/);
  const validada = filaDeLaFase2({ ...fase2, detalle: { ...fase2.detalle, validacion: { estado: "validada", nivel: "B1", comentario: "Buen nivel oral en persona.", docente: "prof@cv.es" } } }, false);
  assert.equal(validada.Nivel_idioma_global, "B1");
  assert.equal(validada.Estado_Correccion, "Completado y validado");
  assert.equal(validada.Tipo_de_entrada, "Test de Nivel", "sin test previo, fila propia completa");
  assert.match(String(validada.Precorreccion_IA), /Validado por el profesor \(prof@cv\.es\): B1\. Buen nivel oral en persona\./);

  // 2. Sin credenciales no hace nada.
  delete process.env.ZOHO_CRM_CLIENT_ID;
  assert.deepEqual(await procesarTestsZoho(), { enviados: 0, pendientes: 0, fallidos: 0 });
  Object.assign(process.env, { ZOHO_CRM_CLIENT_ID: "id", ZOHO_CRM_CLIENT_SECRET: "s", ZOHO_CRM_REFRESH_TOKEN: "r" });

  // 3. Test de alguien cuya ficha aún no se conoce: espera.
  await registrarEvaluacion({ email: "giulia@test.com", nivel: "B1", tipo: "adaptativo", verificado: false, detalle: { nivel_provisional: "B1", habilidades } });
  await registrarEvaluacion({ email: "giulia@test.com", nivel: "A2", tipo: "clasico", verificado: false }); // el clásico no va a Zoho
  assert.deepEqual(await procesarTestsZoho(), { enviados: 0, pendientes: 1, fallidos: 0 });
  // La sincronización encontró su lead: ya se puede.
  fichas["Leads/5001"] = { id: "5001", Informacion_Test_de_Nivel: [{ id: "F0", Tipo_de_entrada: "Certificación oficial" }] };
  await query(`insert into zoho_fichas (email, modulo, id) values ('giulia@test.com', 'Leads', '5001')`);
  await query(`update evaluaciones set zoho_proximo = now()`);
  assert.deepEqual(await procesarTestsZoho(), { enviados: 1, pendientes: 0, fallidos: 0 });
  assert.equal(filas("Leads/5001").length, 2, "la fila que ya tenía se queda");
  assert.equal(filas("Leads/5001")[0].Tipo_de_entrada, "Certificación oficial");
  assert.equal(filas("Leads/5001")[1].Nivel_Gramatica, "B1");
  assert.equal(filas("Leads/5001")[1].Estado_Correccion, "En curso");
  assert.deepEqual(await procesarTestsZoho(), { enviados: 0, pendientes: 0, fallidos: 0 }, "nada más que enviar");

  // 4. Fase 2: completa la misma fila; la validación del profesor, también.
  const base = await testBase("giulia@test.com", null);
  assert.ok(base);
  const [p] = await query<{ id: string }>(
    `insert into evaluaciones (email, idioma, nivel, tipo, verificado, detalle, zoho_pendiente, zoho_base) values ('giulia@test.com', 'Español', 'B1', 'final', false, $1::jsonb, true, $2) returning id`,
    [JSON.stringify(fase2.detalle), base]
  );
  assert.deepEqual(await procesarTestsZoho(), { enviados: 1, pendientes: 0, fallidos: 0 });
  assert.equal(filas("Leads/5001").length, 2, "no se añade otra fila");
  assert.equal(filas("Leads/5001")[1].Nivel_Gramatica, "B1", "se conserva lo del test");
  assert.equal(filas("Leads/5001")[1].Estado_Correccion, "Pendiente revisión humana");
  await query(
    `update evaluaciones set detalle = jsonb_set(detalle, '{validacion}', '{"estado":"validada","nivel":"B2"}'::jsonb), zoho_pendiente = true, zoho_proximo = now() where id = $1`,
    [p.id]
  );
  assert.deepEqual(await procesarTestsZoho(), { enviados: 1, pendientes: 0, fallidos: 0 });
  assert.equal(filas("Leads/5001")[1].Nivel_idioma_global, "B2");
  assert.equal(filas("Leads/5001")[1].Estado_Correccion, "Completado y validado");

  // 5. Enlace ?id= de una Persona: su subformulario y Alumno = true.
  fichas["Contacts/1024966000000000001"] = { id: "1024966000000000001", Alumno: false };
  await registrarEvaluacion({ idZoho: "1024966000000000001", nivel: "A2", tipo: "adaptativo", verificado: false, detalle: { habilidades } });
  assert.deepEqual(await procesarTestsZoho(), { enviados: 1, pendientes: 0, fallidos: 0 });
  assert.equal(filas("Contacts/1024966000000000001").length, 1);
  assert.equal(fichas["Contacts/1024966000000000001"].Alumno, true);

  // 6. La ficha ya no existe (borrada, sin convertir): no se reintenta.
  await query(`insert into zoho_fichas (email, modulo, id) values ('ida@test.com', 'Leads', '5404')`);
  await registrarEvaluacion({ email: "ida@test.com", nivel: "A1", tipo: "adaptativo", verificado: false, detalle: { habilidades } });
  assert.deepEqual(await procesarTestsZoho(), { enviados: 0, pendientes: 0, fallidos: 1 });

  // 7. El lead se convirtió en Persona entre el test y la fase 2: Zoho copió la fila con otro ID y sin
  //    Tipo_de_entrada (como en el sandbox). La fase 2 completa esa fila de la Persona.
  fichas["Leads/5002"] = { id: "5002" };
  await query(`insert into zoho_fichas (email, modulo, id) values ('noa@test.com', 'Leads', '5002')`);
  await registrarEvaluacion({ email: "noa@test.com", nivel: "B1", tipo: "adaptativo", verificado: false, detalle: { nivel_provisional: "B1", habilidades } });
  assert.deepEqual(await procesarTestsZoho(), { enviados: 1, pendientes: 0, fallidos: 0 });
  const copia = { ...filas("Leads/5002")[0], id: "P1", Tipo_de_entrada: null };
  fichas["Contacts/1024966000000000002"] = { id: "1024966000000000002", Alumno: true, Informacion_academica: [{ id: "P0", Fecha_test_evaluacion: "2025-01-01", Nota_Intermedia: 5 }, copia] };
  delete fichas["Leads/5002"];
  convertidos["5002"] = "1024966000000000002";
  const baseNoa = await testBase("noa@test.com", null);
  await query(
    `insert into evaluaciones (email, idioma, nivel, tipo, verificado, detalle, zoho_pendiente, zoho_base) values ('noa@test.com', 'Español', 'B1', 'final', false, $1::jsonb, true, $2)`,
    [JSON.stringify(fase2.detalle), baseNoa]
  );
  assert.deepEqual(await procesarTestsZoho(), { enviados: 1, pendientes: 0, fallidos: 0 });
  const enPersona = filas("Contacts/1024966000000000002");
  assert.equal(enPersona.length, 2, "no se añade otra fila");
  assert.equal(enPersona[1].Estado_Correccion, "Pendiente revisión humana");
  assert.equal(enPersona[1].Tipo_de_entrada, "Test de Nivel", "se recupera lo que Zoho perdió");
  assert.equal(enPersona[1].Nivel_Gramatica, "B1", "se conserva lo del test");
  assert.equal(enPersona[0].Estado_Correccion, undefined, "la otra fila no se toca");
  const [ficha] = await query<{ modulo: string; id: string }>(`select modulo, id from zoho_fichas where email = 'noa@test.com'`);
  assert.deepEqual({ ...ficha }, { modulo: "Contacts", id: "1024966000000000002" }, "el email apunta ya a la Persona");
  const [b] = await query<{ zoho_modulo: string; zoho_fila: string }>(`select zoho_modulo, zoho_fila from evaluaciones where id = $1`, [baseNoa]);
  assert.deepEqual({ ...b }, { zoho_modulo: "Contacts", zoho_fila: "P1" }, "el test base también pasa a la Persona");

  // 8. Lead convertido y su fila no aparece en la Persona: se añade una fila entera.
  fichas["Leads/5003"] = { id: "5003" };
  await query(`insert into zoho_fichas (email, modulo, id) values ('leo@test.com', 'Leads', '5003')`);
  await registrarEvaluacion({ email: "leo@test.com", nivel: "B1", tipo: "adaptativo", verificado: false, detalle: { nivel_provisional: "B1", habilidades } });
  assert.deepEqual(await procesarTestsZoho(), { enviados: 1, pendientes: 0, fallidos: 0 });
  fichas["Contacts/1024966000000000003"] = { id: "1024966000000000003", Alumno: true };
  delete fichas["Leads/5003"];
  convertidos["5003"] = "1024966000000000003";
  await query(
    `insert into evaluaciones (email, idioma, nivel, tipo, verificado, detalle, zoho_pendiente, zoho_base) values ('leo@test.com', 'Español', 'B1', 'final', false, $1::jsonb, true, $2)`,
    [JSON.stringify(fase2.detalle), await testBase("leo@test.com", null)]
  );
  assert.deepEqual(await procesarTestsZoho(), { enviados: 1, pendientes: 0, fallidos: 0 });
  const leo = filas("Contacts/1024966000000000003");
  assert.equal(leo.length, 1);
  assert.equal(leo[0].Nivel_Gramatica, "B1", "con los datos del test");
  assert.equal(leo[0].Estado_Correccion, "Pendiente revisión humana", "y los de la fase 2");

  console.log("zohoTest.test: OK");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
