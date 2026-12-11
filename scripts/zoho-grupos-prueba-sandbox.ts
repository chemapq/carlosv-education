// Prueba de principio a fin del gestor de grupos contra el SANDBOX de Zoho (escribe en él).
// Base local en memoria (PGlite): no toca la base de QA ni de producción.
// Crea en el sandbox, todo con «PRUEBA» en el nombre: un producto, un presupuesto de grupo, Personas, un cobro.
// Uso: npx tsx scripts/zoho-grupos-prueba-sandbox.ts
import { readFileSync } from "node:fs";

for (const l of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = l.match(/^([A-Z_]+)=(.*)$/);
  if (m) process.env[m[1]] = m[2].trim();
}
if (!process.env.ZOHO_CRM_API_URL?.includes("sandbox")) {
  console.error("Solo contra el sandbox: ZOHO_CRM_API_URL debe ser https://sandbox.zohoapis.eu");
  process.exit(1);
}

const PRESUPUESTO = 990001; // «ID presupuesto» de prueba

(async () => {
  const { usarBaseDePrueba, query } = await import("../lib/pg");
  const { reiniciarEsquema } = await import("../lib/grupos/esquema");
  const g = await import("../lib/grupos/datos");
  const z = await import("../lib/grupos/zoho");
  const { config, crm, buscar, guardar, leer } = await import("../lib/zoho");
  const { createUser } = await import("../lib/db");
  usarBaseDePrueba();
  reiniciarEsquema();
  z.procesarAlEncolar(false);
  const c = config()!;
  console.log("Zoho:", c.api);

  // 1. Presupuesto de grupo de prueba (y su producto: Quoted_Items es obligatorio). Si ya existe, se reutiliza.
  let [q] = await buscar(c, "Quotes", { criteria: `(ID_presupuesto:equals:${PRESUPUESTO})` }, ["Subject"]);
  if (!q) {
    const [prod] = await buscar(c, "Products", { criteria: "(Product_Name:equals:PRUEBA viaje de grupo)" }, ["Product_Name"]);
    const idProd = prod?.id ?? (await guardar(c, "POST", "Products", { Product_Name: "PRUEBA viaje de grupo", Unit_Price: 1000 }));
    const idQ = await guardar(c, "POST", "Quotes", {
      Subject: "PRUEBA gestor de grupos (Awakelab)",
      ID_presupuesto: PRESUPUESTO,
      Fecha_de_llegada: "2027-03-10",
      Fecha_de_finalizacion: "2027-03-20",
      N_alumnos: 3,
      Quoted_Items: [{ Product_Name: { id: idProd }, Quantity: 3, List_Price: 1000 }],
    });
    q = { id: idQ };
    console.log("Presupuesto creado:", idQ, "producto:", idProd);
  } else console.log("Presupuesto ya existía:", q.id);

  // 2. Un viaje en el gestor con lo que pasa en la vida real.
  const p = await g.crearPrograma({ nombre: "PRUEBA Madrid 2027", colegio: "PRUEBA Lincoln High School" });
  const lucia = await g.anadirPersona(p.id, { rol: "participante", nombre: "Lucía PRUEBA Gómez", menor: true });
  const marco = await g.anadirPersona(p.id, { rol: "participante", nombre: "Marco PRUEBA Rossi", email: "marco.prueba.grupos@example.com" });
  const prof = await g.anadirPersona(p.id, { rol: "profesor", nombre: "John PRUEBA Smith", email: "john.prueba.grupos@example.com" });
  const u = await createUser({ email: "familia.prueba.grupos@example.com", name: "Carmen PRUEBA Gómez", role: "grupo", salt: "s", hash: "h", consent: true });
  await g.vincular(lucia.familia!.persona.id, u.id);
  const paso = async (txt: string) => console.log(txt, JSON.stringify(await z.procesarColaGrupos()));
  await paso("Sin presupuesto →");

  await g.actualizarPrograma(p.id, { id_zoho: String(PRESUPUESTO) });
  await paso("Vincular presupuesto →");

  const req = await g.anadirRequisito(p.id, { nombre: "Pasaporte escaneado" });
  const doc = await g.registrarDocumento({ participante_id: lucia.persona.id, requisito_id: req.id, fichero: "f", nombre: "p.pdf", mime: "application/pdf", bytes: 1, subido_por: lucia.familia!.persona.id });
  await g.revisarDocumento(p.id, doc.id, "validado", null, "CVE");
  const pl = await g.anadirPlazo(p.id, { concepto: "Reserva", importe: 300 });
  await g.pagoManual(p.id, marco.persona.id, pl.id, 300, "transferencia de prueba", "CVE");
  await paso("Pasaporte y cobro →");

  await g.bajaPersona(p.id, marco.persona.id);
  await paso("Baja de Marco →");
  const tagsTrasBaja = (await leer(c, "Contacts", (await query(`select id_zoho from g_personas where id = $1`, [marco.persona.id]))[0].id_zoho, ["Tag"]))?.Tag;
  console.log("Etiquetas de Marco tras la baja:", JSON.stringify(tagsTrasBaja));
  await g.regenerarEnlace(p.id, marco.persona.id);
  await paso("Marco vuelve →");

  const cola = await query(`select tipo, estado, ultimo_error from g_zoho_cola`);
  if (cola.length) console.log("Cola:", JSON.stringify(cola));

  // 3. Lo que quedó en Zoho.
  const ids = Object.fromEntries((await query(`select nombre, id_zoho from g_personas where programa_id = $1`, [p.id])).map((r) => [r.nombre, r.id_zoho]));
  console.log("IDs en Zoho:", JSON.stringify(ids));
  const ver = ["First_Name", "Last_Name", "Email", "Presupuestos", "ID_presupuesto_grupo", "Canal", "Tutor", "Escaneado_de_pasaporte", "Lead_Source", "Tag"];
  for (const [nombre, id] of Object.entries(ids)) {
    if (!id) continue;
    const r = await leer(c, "Contacts", id as string, ver);
    const n = await crm(c, "GET", `Contacts/${id}/Notes?fields=Note_Title,Note_Content`);
    console.log(`\n${nombre} →`, JSON.stringify(r));
    console.log("  notas:", JSON.stringify(((n?.data as { Note_Content: string }[]) ?? []).map((x) => x.Note_Content)));
  }
  const [cob] = (await query(`select id_zoho from g_zoho_cobros`));
  if (cob) console.log("\nCobro →", JSON.stringify(await leer(c, "Cobros", cob.id_zoho, ["Name", "Presupuesto", "Nombre_de_Participante", "Importe_de_Cobro", "Fecha_de_Cobro", "Forma_de_pago_Cobros", "ID_presupuesto", "Obs"])));
  void prof;
  process.exit(0);
})().catch((e) => {
  console.error(String(e));
  process.exit(1);
});
