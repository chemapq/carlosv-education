// Comprobación de SOLO LECTURA del Zoho configurado en .env.local (en QA, el sandbox) para el gestor de grupos:
// que existen los campos que se escriben y que las búsquedas que usa lib/grupos/zoho.ts responden.
// No crea ni modifica nada. Uso: npx tsx scripts/zoho-grupos-comprobar.ts [ID presupuesto]
import { readFileSync } from "node:fs";

for (const l of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = l.match(/^([A-Z_]+)=(.*)$/);
  if (m) process.env[m[1]] = m[2].trim();
}

const CAMPOS: Record<string, string[]> = {
  Contacts: ["First_Name", "Last_Name", "Email", "Presupuestos", "ID_presupuesto_grupo", "Canal", "Tutor", "Escaneado_de_pasaporte", "Normas_Firmadas", "Lead_Source", "Description"],
  Quotes: ["Subject", "ID_presupuesto", "Fecha_de_llegada", "Fecha_de_finalizacion"],
  Cobros: ["Presupuesto", "Nombre_de_Participante", "Importe_de_Cobro", "Fecha_de_Cobro", "Forma_de_pago_Cobros", "ID_presupuesto", "Obs"],
};

(async () => {
  const { config, crm, buscar } = await import("../lib/zoho");
  const c = config();
  if (!c) throw new Error("Faltan ZOHO_CRM_* en .env.local");
  console.log("Zoho:", c.api);
  let bien = true;
  for (const [mod, campos] of Object.entries(CAMPOS)) {
    const json = await crm(c, "GET", `settings/fields?module=${mod}`);
    const hay = new Set(((json?.fields as { api_name: string }[]) ?? []).map((f) => f.api_name));
    const faltan = campos.filter((x) => !hay.has(x));
    console.log(`${mod}: ${faltan.length ? `FALTAN ${faltan.join(", ")}` : "campos OK"}`);
    bien &&= !faltan.length;
  }
  const num = process.argv[2] ?? "1";
  const q = await buscar(c, "Quotes", { criteria: `(ID_presupuesto:equals:${num})` }, ["ID_presupuesto", "Subject"]);
  console.log(`Presupuestos con ID ${num}: ${q.length}`);
  const p = await buscar(c, "Contacts", { criteria: `(ID_presupuesto_grupo:equals:${num})` }, ["First_Name"]);
  console.log(`Personas del presupuesto ${num}: ${p.length}`);
  console.log(bien ? "Todo listo para el gestor de grupos." : "Hay campos que faltan.");
  process.exit(bien ? 0 : 1);
})().catch((e) => {
  console.error(String(e));
  process.exit(1);
});
