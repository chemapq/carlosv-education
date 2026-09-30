// ============================================================
// Integración con Zoho CRM de Carlos V (región EU).
// Flujo acordado con Carlos V (doc "Digitalización: Test de Nivel"):
//  1. ¿Existe en Personas (Contacts) por email?
//     · Sí → B2B si `ID_presupuesto_grupo` está relleno (no recibe info
//       comercial ni pasarela de pago); si no, B2C.
//  2. Si no, ¿existe en Leads? · Sí → se actualiza. · No → se crea con
//     Canal = B2C y Fuente = Evaluador de Nivel.
//  3. Tras cada test se añade una fila al subformulario del registro
//     (Idioma, Nivel_idioma, Fecha_test_evaluaci_n) conservando las demás.
//
// OAuth (nunca usuario/contraseña), solo servidor:
//    ZOHO_CRM_REFRESH_TOKEN, ZOHO_CRM_CLIENT_ID, ZOHO_CRM_CLIENT_SECRET
//    ZOHO_ACCOUNTS_URL      (por defecto https://accounts.zoho.eu)
//    ZOHO_CRM_API_DOMAIN    (por defecto https://www.zohoapis.eu)
//    ZOHO_CRM_ACCESS_TOKEN  (opcional, token fijo de ~1 h para pruebas)
//    ZOHO_SUBFORM_LEADS / ZOHO_SUBFORM_CONTACTS (nombre API del subformulario)
// Sin credenciales: modo DEMO (no llama a Zoho; decide B2B por el email).
// Sin dependencias de Next para poder probarlo con node (lib/zoho.test.ts).
// ============================================================

const ACCOUNTS_URL = process.env.ZOHO_ACCOUNTS_URL || "https://accounts.zoho.eu";
const API = `${process.env.ZOHO_CRM_API_DOMAIN || "https://www.zohoapis.eu"}/crm/v8`;

export type Modulo = "Leads" | "Contacts";

// ponytail: nombres API deducidos de las etiquetas ("Información Test de Nivel",
// "Información académica") con la regla de Zoho (tildes → "_"). Confirmar con
// GET /crm/v8/settings/fields?module=Leads y ajustar por variable de entorno.
const SUBFORM: Record<Modulo, string> = {
  Leads: process.env.ZOHO_SUBFORM_LEADS || "Informaci_n_Test_de_Nivel",
  Contacts: process.env.ZOHO_SUBFORM_CONTACTS || "Informaci_n_acad_mica",
};

export type ZohoRef = { module: Modulo; id: string; comercial: boolean; demo?: boolean };

export type Persona = {
  email: string;
  name?: string; // nombre (o nombre completo si no hay apellidos)
  lastName?: string;
  phone?: string;
  country?: string;
  birthDate?: string; // YYYY-MM-DD (input type=date)
};

// Persona a partir del usuario con sesión (los datos extra viven en profile).
export function personaDeUsuario(u: {
  email: string;
  name?: string;
  phone?: string;
  profile?: { lastName?: string; country?: string; birthDate?: string };
}): Persona {
  const p = u.profile ?? {};
  return { email: u.email, name: u.name, phone: u.phone, lastName: p.lastName, country: p.country, birthDate: p.birthDate };
}

type Registro = Record<string, unknown> & { id: string };
type Fila = Record<string, unknown>;

// ---------- Reglas puras (probadas en lib/zoho.test.ts) ----------

// Personas: B2B si pertenece a un grupo. Leads: según su Canal.
export function esComercial(module: Modulo, r: Record<string, unknown>): boolean {
  if (module === "Contacts") return !r.ID_presupuesto_grupo;
  return r.Canal !== "B2B";
}

// Zoho exige Last_Name. Si el usuario no dio apellidos, se parten del nombre.
export function partirNombre(name = "", lastName = ""): { First_Name?: string; Last_Name: string } {
  const n = name.trim();
  const a = lastName.trim();
  if (a) return { First_Name: n || undefined, Last_Name: a };
  const partes = n.split(/\s+/).filter(Boolean);
  if (partes.length > 1) return { First_Name: partes[0], Last_Name: partes.slice(1).join(" ") };
  return { First_Name: n || undefined, Last_Name: n || "Sin apellidos" };
}

// Campos a actualizar en un Lead existente: solo lo que el usuario da de forma
// explícita. Los nombres solo con apellidos explícitos, para no pisar un
// Last_Name bueno con el nombre partido. Canal y Fuente nunca: son su origen real.
export function cambiosLead(p: Persona): Record<string, string> {
  const d: Record<string, string> = {};
  if (p.lastName?.trim()) {
    d.Last_Name = p.lastName.trim();
    if (p.name?.trim()) d.First_Name = p.name.trim();
  }
  if (p.phone) d.Phone = p.phone;
  if (p.country) d.Pais_actual = p.country;
  if (p.birthDate) d.Date_of_Birth = p.birthDate;
  return d;
}

// Actualizar un subformulario reescribe TODAS sus filas: las existentes se
// reenvían solo con su id (Zoho las conserva tal cual) y se añade la nueva.
// Devuelve null si ese mismo test ya está (llamadas duplicadas).
export function filasConNuevoTest(existentes: Fila[], nueva: Fila): Fila[] | null {
  const igual = (f: Fila) =>
    f.Idioma === nueva.Idioma && f.Nivel_idioma === nueva.Nivel_idioma && f.Fecha_test_evaluaci_n === nueva.Fecha_test_evaluaci_n;
  if (existentes.some(igual)) return null;
  return [...existentes.map((f) => ({ id: f.id })), nueva];
}

// Nivel MCER limpio para la lista de selección de Zoho ("B1+" → "B1").
export function nivelMcer(level?: string): string | null {
  const m = /^[ABC][12]/i.exec((level || "").trim());
  return m ? m[0].toUpperCase() : null;
}

// ---------- Cliente HTTP ----------

let tokenCache: { value: string; exp: number } | null = null;

async function token(): Promise<string | null> {
  if (process.env.ZOHO_CRM_ACCESS_TOKEN) return process.env.ZOHO_CRM_ACCESS_TOKEN;
  const { ZOHO_CRM_REFRESH_TOKEN: refresh, ZOHO_CRM_CLIENT_ID: id, ZOHO_CRM_CLIENT_SECRET: secret } = process.env;
  if (!refresh || !id || !secret) return null;
  const now = Date.now();
  if (tokenCache && tokenCache.exp > now + 30_000) return tokenCache.value;
  const q = new URLSearchParams({ refresh_token: refresh, client_id: id, client_secret: secret, grant_type: "refresh_token" });
  const r = await fetch(`${ACCOUNTS_URL}/oauth/v2/token?${q}`, { method: "POST" });
  const data = await r.json().catch(() => null);
  if (!r.ok || !data?.access_token) throw new Error(`zoho oauth ${r.status}: ${data?.error ?? ""}`);
  tokenCache = { value: data.access_token, exp: now + (Number(data.expires_in) || 3600) * 1000 };
  return tokenCache.value;
}

async function api(tk: string, path: string, init: RequestInit = {}): Promise<{ status: number; data: any }> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const r = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Zoho-oauthtoken ${tk}`, "Content-Type": "application/json", ...init.headers },
  });
  const data = r.status === 204 ? null : await r.json().catch(() => null);
  if (!r.ok) throw new Error(`zoho ${init.method || "GET"} ${path} ${r.status}: ${JSON.stringify(data).slice(0, 300)}`);
  return { status: r.status, data };
}

// Errores de escritura por registro (Zoho responde 200/202 con status "error" dentro).
function detalle(data: any, ctx: string): string { // eslint-disable-line @typescript-eslint/no-explicit-any
  const d = data?.data?.[0];
  if (d?.status !== "success") throw new Error(`zoho ${ctx}: ${JSON.stringify(d).slice(0, 300)}`);
  return d.details.id as string;
}

async function buscar(tk: string, module: Modulo, email: string): Promise<Registro | null> {
  const { data } = await api(tk, `/${module}/search?email=${encodeURIComponent(email)}`);
  return data?.data?.[0] ?? null;
}

const normEmail = (e: string) => e.trim().toLowerCase();

function demoRef(email: string): ZohoRef {
  const b2b = ["agencia", "agency", "grupo", "group", "tour", "partner"].some((k) => email.includes(k));
  return { module: "Leads", id: "demo", comercial: !b2b, demo: true };
}

// ---------- API pública ----------

/** Solo lectura: dónde está esta persona en el CRM y si se le puede vender. Null si no existe. */
export async function consultar(email: string): Promise<ZohoRef | null> {
  const e = normEmail(email);
  const tk = await token();
  if (!tk) return demoRef(e);
  for (const mod of ["Contacts", "Leads"] as const) {
    const r = await buscar(tk, mod, e);
    if (r) return { module: mod, id: r.id, comercial: esComercial(mod, r) };
  }
  return null;
}

/**
 * Busca en Personas y luego en Leads; actualiza el Lead (si `actualizar`) o lo
 * crea. Personas no se modifica aquí.
 */
export async function identificar(p: Persona, { actualizar = true } = {}): Promise<ZohoRef> {
  const email = normEmail(p.email);
  const tk = await token();
  if (!tk) return demoRef(email);

  const persona = await buscar(tk, "Contacts", email);
  if (persona) return { module: "Contacts", id: persona.id, comercial: esComercial("Contacts", persona) };

  const lead = await buscar(tk, "Leads", email);
  if (lead) {
    const datos = cambiosLead(p);
    if (actualizar && Object.keys(datos).length) {
      const { data } = await api(tk, `/Leads/${lead.id}`, { method: "PUT", body: JSON.stringify({ data: [datos] }) });
      detalle(data, "actualizar lead");
    }
    return { module: "Leads", id: lead.id, comercial: esComercial("Leads", lead) };
  }

  const nuevo = { ...cambiosLead(p), ...partirNombre(p.name, p.lastName), Email: email, Canal: "B2C", Lead_Source: "Evaluador de Nivel" };
  const { data } = await api(tk, `/Leads`, { method: "POST", body: JSON.stringify({ data: [nuevo] }) });
  return { module: "Leads", id: detalle(data, "crear lead"), comercial: true };
}

/** Registra un test en el subformulario del registro (creando el Lead si hace falta). */
export async function anadirTest(p: Persona, level: string, idioma = "Español"): Promise<void> {
  const nivel = nivelMcer(level);
  if (!nivel) return;
  // Solo localiza (o crea): los datos personales ya se actualizaron al identificarse.
  const ref = await identificar(p, { actualizar: false });
  if (ref.demo) return console.log("[zoho demo] test", JSON.stringify({ email: p.email, nivel }));

  const tk = (await token()) as string;
  const campo = SUBFORM[ref.module];
  const { data } = await api(tk, `/${ref.module}/${ref.id}`);
  const existentes: Fila[] = data?.data?.[0]?.[campo] ?? [];
  const fecha = new Date().toISOString().slice(0, 10);
  const filas = filasConNuevoTest(existentes, { Idioma: idioma, Nivel_idioma: nivel, Fecha_test_evaluaci_n: fecha });
  if (!filas) return;
  const put = await api(tk, `/${ref.module}/${ref.id}`, { method: "PUT", body: JSON.stringify({ data: [{ [campo]: filas }] }) });
  detalle(put.data, "añadir test");
}

/**
 * Envoltorio para sincronizar sin romper nada: se usa dentro de `after()` en
 * las rutas, así Zoho nunca frena ni rompe la UX. Los fallos quedan en los logs
 * de Vercel con el email para re-sincronizar; el dato no se pierde porque ya
 * está en Supabase.
 */
export async function sincronizar(etiqueta: string, email: string | undefined, fn: () => Promise<unknown>): Promise<void> {
  if (!email) return;
  try {
    await fn();
  } catch (e) {
    console.error(`[zoho] ${etiqueta} falló`, JSON.stringify({ email, error: String(e) }));
  }
}
