// Cambia el código de 10 minutos de la API Console de Zoho (Self Client → Generate Code)
// por el refresh token permanente y lo guarda en .env.local. No muestra ningún secreto.
//
//   node scripts/zoho-refresh-token.mjs            → pide el código por teclado
//   node scripts/zoho-refresh-token.mjs <código>
//
// Antes: ZOHO_CRM_CLIENT_ID y ZOHO_CRM_CLIENT_SECRET rellenos en .env.local.
// Scope del código: ZohoCRM.modules.ALL,ZohoCRM.settings.ALL

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createInterface } from "node:readline/promises";

const ARCHIVO = ".env.local";
if (!existsSync(ARCHIVO)) salir(`No encuentro ${ARCHIVO}. Ejecuta el script desde la carpeta del proyecto.`);

const texto = readFileSync(ARCHIVO, "utf8");
const env = Object.fromEntries(
  texto
    .split(/\r?\n/)
    .filter((l) => /^\s*[A-Z_]+\s*=/.test(l))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, "")];
    })
);

const relleno = (v) => v && v !== "...";
if (!relleno(env.ZOHO_CRM_CLIENT_ID) || !relleno(env.ZOHO_CRM_CLIENT_SECRET)) {
  salir("Rellena primero ZOHO_CRM_CLIENT_ID y ZOHO_CRM_CLIENT_SECRET en .env.local (API Console → Self Client → Client Secret).");
}
const accounts = (relleno(env.ZOHO_CRM_ACCOUNTS_URL) ? env.ZOHO_CRM_ACCOUNTS_URL : "https://accounts.zoho.eu").replace(/\/+$/, "");

let codigo = process.argv[2]?.trim();
if (!codigo) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  codigo = (await rl.question("Pega el código de la API Console (caduca en 10 minutos): ")).trim();
  rl.close();
}
if (!codigo) salir("No has pegado ningún código.");

const r = await fetch(`${accounts}/oauth/v2/token`, {
  method: "POST",
  body: new URLSearchParams({
    grant_type: "authorization_code",
    client_id: env.ZOHO_CRM_CLIENT_ID,
    client_secret: env.ZOHO_CRM_CLIENT_SECRET,
    code: codigo,
  }),
});
const j = await r.json().catch(() => ({}));

if (!j.refresh_token) {
  const pistas = {
    invalid_code: "El código ha caducado o ya se usó. Genera otro en la API Console y vuelve a ejecutar el script enseguida.",
    invalid_client: "El Client ID no es de esta región o no existe. Revisa ZOHO_CRM_ACCOUNTS_URL (.eu / .com) y el Client ID.",
    invalid_client_secret: "El Client Secret no coincide con el Client ID.",
  };
  salir(`Zoho no ha devuelto refresh token: ${j.error ?? `HTTP ${r.status}`}. ${pistas[j.error] ?? ""}`);
}

let nuevo = poner(texto, "ZOHO_CRM_REFRESH_TOKEN", j.refresh_token);
if (j.api_domain) nuevo = poner(nuevo, "ZOHO_CRM_API_URL", j.api_domain);
writeFileSync(ARCHIVO, nuevo, "utf8");

console.log("Listo: refresh token guardado en .env.local.");
console.log(`Dominio de la API: ${j.api_domain ?? "(no indicado; se mantiene ZOHO_CRM_API_URL)"}`);
console.log(`Permisos concedidos: ${j.scope ?? "(no indicados)"}`);

function poner(t, clave, valor) {
  const re = new RegExp(`^${clave}\\s*=.*$`, "m");
  return re.test(t) ? t.replace(re, () => `${clave}=${valor}`) : `${t.replace(/\s*$/, "")}\n${clave}=${valor}\n`;
}

function salir(msg) {
  console.error(msg);
  process.exit(1);
}
