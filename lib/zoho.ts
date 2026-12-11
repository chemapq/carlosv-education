// ============================================================
// Escritura en Zoho CRM desde el evaluador (petición de 9/12/2026).
// Hasta ahora Zoho solo leía /api/v1; esto añade el sentido contrario: cuando alguien
// deja sus datos en el evaluador, se busca y se crea o actualiza su ficha en Zoho.
//
// Identificación (petición de 9/12/2026): un email puede ser de toda una familia (un padre que
// inscribe a sus hijos) y una persona puede venir con un email nuevo. Por eso se busca en cascada,
// primero en Personas (Contacts) y luego en Leads:
//   1. Email (todos los campos de email) + nombre y primer apellido + fecha de nacimiento compatible
//      → es la misma persona: se completa su ficha. Solo se rellenan los campos que estén vacíos; lo que
//      ya tiene no se cambia nunca (petición de Santiago, 11/12/2026): quien sepa el email y el nombre de
//      otra persona no puede cambiarle el teléfono ni la fecha. Corregir un dato que ya existe es cosa del comercial.
//   2. Teléfono + (nombre o fecha de nacimiento)               → posible: no se toca su ficha.
//   3. Nombre y primer apellido + fecha de nacimiento exactas    → posible: no se toca su ficha.
//   Varias fichas encajan en el paso 1                           → posible: no se toca ninguna.
// «Posible»: se crea un lead nuevo con la etiqueta «Posible duplicado» y en la descripción con qué
// ficha coincide, para que un comercial lo revise y fusione (opción B).
// Si nada encaja, se crea un lead nuevo sin etiqueta.
//
// Personas (actualizada o posible): con ID_presupuesto_grupo relleno y Canal distinto de B2C viene
// con un grupo y aquí queda como B2B (la web no le ofrece cursos ni pago; también si solo es posible,
// por prudencia). Persona confirmada sin grupo → B2C (se le puede enviar información comercial).
//
// Enlace del grupo (/test-adaptativo?grupo=<codigo>, 11/12/2026): el código es de un programa del gestor
// de grupos. Como el enlace no verifica quién es, nunca cambia una ficha que ya existe: el lead nuevo
// va con Canal B2B y en la descripción el grupo y su presupuesto; un lead que ya existe recibe Canal B2B
// solo si lo tenía vacío. En la web queda como B2B (sin cursos ni pago), con el presupuesto del programa.
//
// No se escribe el nivel del test ni el consentimiento comercial (Acepta_recibir_info_comercial):
// ese consentimiento solo lo da la persona.
// Sin ZOHO_CRM_CLIENT_ID / _SECRET / _REFRESH_TOKEN no hace nada (desarrollo, tests, QA).
// ============================================================

import { marcarCanal } from "./api-v1";

export type DatosEvaluador = {
  email: string;
  nombre?: string | null;
  apellidos?: string | null;
  telefono?: string | null;
  fecha_nacimiento?: string | null; // AAAA-MM-DD
  sexo?: string | null; // mujer | hombre | no_indica
  pais?: string | null; // residencia, nombre en español
  nacionalidad?: string | null; // nombre en español
  campana?: string | null; // utm_campaign
  grupo?: { codigo: string; nombre: string; colegio: string; presupuesto: string | null } | null; // enlace del grupo
};

export type ResultadoZoho =
  | { accion: "desactivado" }
  | { accion: "persona_grupo"; id: string; id_presupuesto_grupo: string }
  | { accion: "persona_comercial"; id: string }
  | { accion: "lead_actualizado"; id: string }
  | { accion: "lead_creado"; id: string }
  | { accion: "lead_revision"; id: string; coincide: Coincidencia[] };

export type Coincidencia = { modulo: "Personas" | "Leads"; id: string; por: "email" | "telefono" | "nombre_y_fecha" };

export type Registro = Record<string, unknown> & { id: string };

// ---------------- Mapeo (campos del CRM de Carlos V, leídos el 9/12/2026) ----------------

const SEXO_ZOHO: Record<string, string> = { mujer: "Femenino", hombre: "Masculino", no_indica: "Prefiero no decir" };
export const ORIGEN_LEAD = "App Carlos V Education"; // Lead_Source de los leads que crea el evaluador
// Desplegables: solo se envía el valor si existe en Zoho (p. ej. «Chequia» no está en su lista de países).
const DESPLEGABLES = ["Sexo", "Pais_actual", "Nacionalidad", "Lead_Source", "Canal"];

/** Campos de Zoho a partir de lo que dejó en el evaluador. Solo los que tienen valor: nunca borra lo que ya hay. */
export function camposZoho(d: DatosEvaluador, modulo: "personas" | "leads"): Record<string, unknown> {
  const fecha = d.fecha_nacimiento && /^\d{4}-\d{2}-\d{2}$/.test(d.fecha_nacimiento) ? d.fecha_nacimiento : null;
  const f: Record<string, unknown> = {
    Email: d.email,
    First_Name: d.nombre,
    Last_Name: d.apellidos,
    Phone: d.telefono,
    // Personas usa el campo estándar; Leads, uno propio.
    [modulo === "personas" ? "Date_of_Birth" : "Fecha_de_nacimiento"]: fecha,
    Sexo: d.sexo ? SEXO_ZOHO[d.sexo] : null,
    Pais_actual: d.pais,
    Nacionalidad: d.nacionalidad,
    Nombre_de_Campa_a: d.campana,
  };
  return Object.fromEntries(Object.entries(f).filter(([, v]) => !vacio(v)));
}

// ---------------- Configuración ----------------

export function config() {
  const env = process.env;
  const clientId = env.ZOHO_CRM_CLIENT_ID?.trim();
  const clientSecret = env.ZOHO_CRM_CLIENT_SECRET?.trim();
  const refreshToken = env.ZOHO_CRM_REFRESH_TOKEN?.trim();
  if (!clientId || !clientSecret || !refreshToken) return null;
  return {
    clientId,
    clientSecret,
    refreshToken,
    accounts: (env.ZOHO_CRM_ACCOUNTS_URL || "https://accounts.zoho.eu").replace(/\/+$/, ""),
    api: (env.ZOHO_CRM_API_URL || "https://www.zohoapis.eu").replace(/\/+$/, ""),
    version: env.ZOHO_CRM_VERSION || "v8",
  };
}
export type Config = NonNullable<ReturnType<typeof config>>;

const PERSONAS = "Contacts";
const LEADS = "Leads";
const CAMPO_PRESUPUESTO = "ID_presupuesto_grupo";
const CAMPO_CANAL = "Canal";

export const zohoActivo = () => config() !== null;

/**
 * Error de Zoho. `reintentable`: vale la pena volver a intentarlo más tarde (red caída, Zoho
 * caído, límite de peticiones, token). Un 400 (dato rechazado) no se arregla reintentando.
 */
export class ErrorZoho extends Error {
  constructor(mensaje: string, readonly reintentable: boolean) {
    super(mensaje);
  }
}
const reintentableHttp = (status: number) => status === 401 || status === 408 || status === 429 || status >= 500;

// ---------------- HTTP y OAuth ----------------

let fetchImpl: typeof fetch = (...a) => fetch(...a);
let token: { valor: string; caduca: number } | null = null;
let renovando: Promise<string> | null = null;
const opciones = new Map<string, { valores: Map<string, Set<string>>; caduca: number }>();

/** Solo tests: sustituye fetch y olvida token y desplegables. */
export function usarFetchDePrueba(f: typeof fetch) {
  fetchImpl = f;
  token = null;
  renovando = null;
  opciones.clear();
}

async function accessToken(c: Config): Promise<string> {
  if (token && token.caduca > Date.now() + 60_000) return token.valor;
  // Una sola renovación a la vez: Zoho limita cuántos tokens se piden por minuto.
  renovando ??= (async () => {
    const body = new URLSearchParams({ grant_type: "refresh_token", client_id: c.clientId, client_secret: c.clientSecret, refresh_token: c.refreshToken });
    const r = await fetchImpl(`${c.accounts}/oauth/v2/token`, { method: "POST", body, signal: AbortSignal.timeout(15_000) });
    const j = (await r.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error?: string };
    if (!r.ok || !j.access_token) throw new ErrorZoho(`zoho_token: ${j.error || r.status}`, j.error !== "invalid_client");
    token = { valor: j.access_token, caduca: Date.now() + (j.expires_in ?? 3600) * 1000 };
    return token.valor;
  })().finally(() => (renovando = null));
  return renovando;
}

export async function crm(c: Config, method: string, ruta: string, body?: unknown): Promise<Record<string, unknown> | null> {
  const r = await fetchImpl(`${c.api}/crm/${c.version}/${ruta}`, {
    method,
    headers: { Authorization: `Zoho-oauthtoken ${await accessToken(c)}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15_000),
  });
  if (r.status === 204) return null; // búsqueda sin resultados
  const json = (await r.json().catch(() => null)) as Record<string, unknown> | null;
  if (r.status === 401) token = null; // token revocado o caducado antes de tiempo: se renueva en la siguiente llamada
  if (!r.ok) throw new ErrorZoho(`zoho ${method} ${ruta.split("?")[0]}: HTTP ${r.status} ${JSON.stringify(json)?.slice(0, 300)}`, reintentableHttp(r.status));
  return json;
}

/** Valores admitidos por los desplegables del módulo (caché de 1 hora). */
async function valoresDesplegables(c: Config, modulo: string): Promise<Map<string, Set<string>>> {
  const cache = opciones.get(modulo);
  if (cache && cache.caduca > Date.now()) return cache.valores;
  const json = await crm(c, "GET", `settings/fields?module=${encodeURIComponent(modulo)}`);
  const campos = (json?.fields as { api_name: string; pick_list_values?: { actual_value: string }[] }[] | undefined) ?? [];
  const valores = new Map(
    campos.filter((f) => DESPLEGABLES.includes(f.api_name)).map((f) => [f.api_name, new Set((f.pick_list_values ?? []).map((p) => p.actual_value))])
  );
  opciones.set(modulo, { valores, caduca: Date.now() + 3_600_000 });
  return valores;
}

/** Quita los valores de desplegable que Zoho no tiene (rechazaría o crearía valores nuevos). */
export async function soloValoresValidos(c: Config, modulo: string, campos: Record<string, unknown>): Promise<Record<string, unknown>> {
  const valores = await valoresDesplegables(c, modulo);
  const fuera: string[] = [];
  const limpio = Object.fromEntries(
    Object.entries(campos).filter(([k, v]) => {
      if (!DESPLEGABLES.includes(k)) return true;
      const ok = valores.get(k)?.has(String(v)) ?? false;
      if (!ok) fuera.push(`${k}=${v}`);
      return ok;
    })
  );
  if (fuera.length) console.warn("[zoho] valores que no existen en los desplegables de", modulo, "→ no se envían:", fuera.join(", "));
  return limpio;
}

/** Búsqueda en un módulo: `email` y `phone` buscan en todos los campos de ese tipo; `criteria`, por campos concretos. */
export async function buscar(c: Config, modulo: string, filtro: Record<string, string>, campos: string[]): Promise<Registro[]> {
  const todos: Registro[] = [];
  for (let page = 1; page <= 3; page++) {
    const q = new URLSearchParams({ ...filtro, fields: ["id", ...campos].join(","), per_page: "200", page: String(page) });
    const json = await crm(c, "GET", `${encodeURIComponent(modulo)}/search?${q}`);
    todos.push(...((json?.data as Registro[] | undefined) ?? []));
    if (!(json?.info as { more_records?: boolean } | undefined)?.more_records) break;
  }
  return todos;
}

export async function guardar(c: Config, method: "POST" | "PUT", modulo: string, registro: Record<string, unknown>): Promise<string> {
  const json = await crm(c, method, encodeURIComponent(modulo), { data: [registro] });
  const r = (json?.data as { status?: string; code?: string; message?: string; details?: { id?: string } }[] | undefined)?.[0];
  if (r?.status !== "success" || !r.details?.id)
    throw new ErrorZoho(`zoho ${method} ${modulo}: ${r?.code ?? "?"} ${r?.message ?? ""} ${JSON.stringify(r?.details ?? {})}`, false);
  return r.details.id;
}

/** Un registro por su ID; null si no existe (o se borró). */
export async function leer(c: Config, modulo: string, id: string, campos: string[]): Promise<Registro | null> {
  if (!/^\d{1,30}$/.test(id)) return null;
  try {
    const json = await crm(c, "GET", `${encodeURIComponent(modulo)}/${id}?${new URLSearchParams({ fields: ["id", ...campos].join(",") })}`);
    return ((json?.data as Registro[] | undefined) ?? [])[0] ?? null;
  } catch (e) {
    if (e instanceof ErrorZoho && / HTTP (204|400|404) /.test(e.message)) return null; // ID que no existe
    throw e;
  }
}

/** Añade una etiqueta a un registro (Zoho la crea si no existe). */
export async function etiquetar(c: Config, modulo: string, id: string, etiqueta: string): Promise<void> {
  await crm(c, "POST", `${encodeURIComponent(modulo)}/${id}/actions/add_tags`, { tags: [{ name: etiqueta }] });
}

/** Quita una etiqueta de un registro (si no la tiene, no pasa nada). */
export async function quitarEtiqueta(c: Config, modulo: string, id: string, etiqueta: string): Promise<void> {
  await crm(c, "POST", `${encodeURIComponent(modulo)}/${id}/actions/remove_tags`, { tags: [{ name: etiqueta }] });
}

/** Nota en un registro, para que el comercial vea qué ha pasado y cuándo. */
export async function nota(c: Config, modulo: string, id: string, titulo: string, contenido: string): Promise<void> {
  await crm(c, "POST", `${encodeURIComponent(modulo)}/${id}/Notes`, { data: [{ Note_Title: titulo.slice(0, 120), Note_Content: contenido.slice(0, 2000) }] });
}

// ---------------- Reglas ----------------

const vacio = (v: unknown) => v === null || v === undefined || (typeof v === "string" && !v.trim());

/** Persona que viene con un grupo: ID_presupuesto_grupo relleno y Canal distinto de B2C (también si Canal está vacío). */
export function vieneConGrupo(persona: Record<string, unknown>): boolean {
  const canal = persona[CAMPO_CANAL];
  return !vacio(persona[CAMPO_PRESUPUESTO]) && (typeof canal === "string" ? canal : "").trim().toUpperCase() !== "B2C";
}

/** «Mª José  PÉREZ» → «m jose perez»: sin tildes, minúsculas, solo letras y números, espacios simples. */
export const normalizar = (v: unknown) =>
  typeof v === "string"
    ? v.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim()
    : "";
const primera = (v: unknown) => normalizar(v).split(" ")[0] ?? "";

type Persona = { nombre?: string | null; apellidos?: string | null; fecha_nacimiento?: string | null };

/** Mismo nombre de pila y, si ambos lo tienen, mismo primer apellido (mucha gente omite el segundo). */
export function nombreCoincide(d: Persona, r: Record<string, unknown>): boolean {
  const n1 = primera(d.nombre);
  if (!n1 || n1 !== primera(r.First_Name)) return false;
  const a1 = primera(d.apellidos), a2 = primera(r.Last_Name);
  return !a1 || !a2 || a1 === a2;
}
const fechaDe = (r: Record<string, unknown>, campo: string) => (typeof r[campo] === "string" ? (r[campo] as string).slice(0, 10) : "");
/** Las dos fechas existen y son iguales. */
const fechaCoincide = (d: Persona, r: Record<string, unknown>, campo: string) => !!d.fecha_nacimiento && d.fecha_nacimiento === fechaDe(r, campo);
/** No se contradicen: si las dos existen, son iguales (a muchas fichas antiguas les falta). */
const fechaCompatible = (d: Persona, r: Record<string, unknown>, campo: string) =>
  !d.fecha_nacimiento || !fechaDe(r, campo) || d.fecha_nacimiento === fechaDe(r, campo);

const MODULOS = [
  { api: PERSONAS, nombre: "Personas" as const, fecha: "Date_of_Birth", extra: [CAMPO_PRESUPUESTO, CAMPO_CANAL] },
  { api: LEADS, nombre: "Leads" as const, fecha: "Fecha_de_nacimiento", extra: [CAMPO_CANAL] as string[] },
];
type Modulo = (typeof MODULOS)[number];
type Encontrado = { modulo: Modulo; registro: Registro; por: Coincidencia["por"] };

/**
 * Cascada de identificación. Devuelve la ficha si es seguro que es la misma persona,
 * o las posibles coincidencias si hay duda (entonces no se toca ninguna).
 */
async function identificar(c: Config, d: DatosEvaluador): Promise<{ segura: Encontrado | null; posibles: Encontrado[] }> {
  // Además de lo que sirve para identificar, lo que se podría completar (para saber qué está vacío).
  const campos = (m: Modulo) => ["Email", "First_Name", "Last_Name", "Phone", m.fecha, "Sexo", "Pais_actual", "Nacionalidad", "Nombre_de_Campa_a", ...m.extra];

  // 1. Email (un padre puede usar el mismo para varios hijos: se confirma con nombre y fecha).
  for (const m of MODULOS) {
    const encaja = (await buscar(c, m.api, { email: d.email }, campos(m))).filter((r) => nombreCoincide(d, r) && fechaCompatible(d, r, m.fecha));
    if (encaja.length === 1) return { segura: { modulo: m, registro: encaja[0], por: "email" }, posibles: [] };
    if (encaja.length > 1) return { segura: null, posibles: encaja.map((r) => ({ modulo: m, registro: r, por: "email" as const })) };
  }

  const posibles: Encontrado[] = [];
  const anadir = (e: Encontrado) => !posibles.some((p) => p.registro.id === e.registro.id) && posibles.push(e);
  // 2. Teléfono (puede haber cambiado de email).
  if (d.telefono && d.telefono.replace(/\D/g, "").length >= 6) {
    for (const m of MODULOS) {
      for (const r of await buscar(c, m.api, { phone: d.telefono }, campos(m))) {
        if (fechaCompatible(d, r, m.fecha) && (nombreCoincide(d, r) || fechaCoincide(d, r, m.fecha))) anadir({ modulo: m, registro: r, por: "telefono" });
      }
    }
  }
  // 3. Nombre y primer apellido + fecha de nacimiento.
  if (d.fecha_nacimiento && d.nombre && d.apellidos) {
    for (const m of MODULOS) {
      for (const r of await buscar(c, m.api, { criteria: `(${m.fecha}:equals:${d.fecha_nacimiento})` }, campos(m))) {
        if (nombreCoincide(d, r)) anadir({ modulo: m, registro: r, por: "nombre_y_fecha" });
      }
    }
  }
  return { segura: null, posibles };
}

/** De los campos a enviar, solo los que la ficha tiene vacíos: nunca se cambia un dato que ya existe. */
export const soloVacios = (campos: Record<string, unknown>, registro: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(campos).filter(([k]) => vacio(registro[k])));

const sinEmail = ({ Email: _e, ...resto }: Record<string, unknown>) => (void _e, resto); // el email es la clave de búsqueda: no se toca
export const ETIQUETA_REVISION = "Posible duplicado";
const POR: Record<Coincidencia["por"], string> = { email: "mismo email", telefono: "mismo teléfono", nombre_y_fecha: "mismo nombre y fecha de nacimiento" };

/** Línea de la descripción del lead que llega con el enlace de un grupo. */
export const textoGrupo = (g: NonNullable<DatosEvaluador["grupo"]>) =>
  `Evaluador de nivel: enlace del grupo «${g.nombre}» (${g.colegio}; código ${g.codigo}${g.presupuesto ? `; presupuesto nº ${g.presupuesto}` : "; sin presupuesto vinculado"}).`;

/** Busca a la persona en Zoho y crea o actualiza su ficha según las reglas de arriba. */
export async function sincronizarConZoho(d: DatosEvaluador): Promise<ResultadoZoho> {
  const c = config();
  if (!c) return { accion: "desactivado" };
  const email = d.email.trim().toLowerCase();
  if (!email.includes("@")) throw new ErrorZoho("zoho: email no válido", false);
  const fecha = d.fecha_nacimiento && /^\d{4}-\d{2}-\d{2}$/.test(d.fecha_nacimiento) ? d.fecha_nacimiento : null;
  const datos = { ...d, email, fecha_nacimiento: fecha };

  const { segura, posibles } = await identificar(c, datos);

  // Es la misma persona: se completa su ficha (solo los campos vacíos; ver arriba).
  if (segura) {
    const { modulo, registro } = segura;
    const base = soloVacios(camposZoho(datos, modulo.nombre === "Personas" ? "personas" : "leads"), registro);
    // Enlace del grupo en un lead que ya existe: Canal B2B solo si no tenía.
    if (d.grupo && modulo.nombre === "Leads" && vacio(registro[CAMPO_CANAL])) base[CAMPO_CANAL] = "B2B";
    const cambios = sinEmail(await soloValoresValidos(c, modulo.api, base));
    if (Object.keys(cambios).length) await guardar(c, "PUT", modulo.api, { id: registro.id, ...cambios });
    if (modulo.nombre === "Leads") {
      if (d.grupo) await marcarCanal(email, "B2B", d.grupo.presupuesto);
      return { accion: "lead_actualizado", id: registro.id };
    }
    const grupo = vieneConGrupo(registro);
    const presupuesto = grupo ? String(registro[CAMPO_PRESUPUESTO]).trim() : null;
    // Reflejo local: decide si la web le ofrece cursos y pago (lib/db.esComercial). Con el enlace de un grupo, B2B.
    await marcarCanal(email, grupo || d.grupo ? "B2B" : "B2C", presupuesto ?? d.grupo?.presupuesto ?? null);
    return grupo ? { accion: "persona_grupo", id: registro.id, id_presupuesto_grupo: presupuesto! } : { accion: "persona_comercial", id: registro.id };
  }

  // Lead nuevo; si hay posibles coincidencias, con etiqueta y nota para que un comercial lo revise.
  const nuevo: Record<string, unknown> = await soloValoresValidos(c, LEADS, {
    ...camposZoho(datos, "leads"),
    Lead_Source: ORIGEN_LEAD,
    ...(d.grupo ? { [CAMPO_CANAL]: "B2B" } : {}),
  });
  // Last_Name es obligatorio en Zoho: si no lo dio, el nombre o la parte local del email.
  if (vacio(nuevo.Last_Name)) nuevo.Last_Name = (d.nombre?.trim() || email.split("@")[0]).slice(0, 80);
  const notas: string[] = [];
  if (d.grupo) notas.push(textoGrupo(d.grupo));
  if (posibles.length) {
    nuevo.Tag = [{ name: ETIQUETA_REVISION }];
    notas.push(
      "Evaluador de nivel: posible duplicado. Revisar y fusionar si es la misma persona.",
      ...posibles.slice(0, 10).map((p) => `· ${p.modulo.nombre} ${p.registro.id} (${POR[p.por]})`),
    );
  }
  if (notas.length) nuevo.Description = notas.join("\n");
  const id = await guardar(c, "POST", LEADS, nuevo);
  if (d.grupo) await marcarCanal(email, "B2B", d.grupo.presupuesto);
  if (!posibles.length) return { accion: "lead_creado", id };

  // Por prudencia: si alguna posible es una Persona que viene con un grupo, no se le ofrecen cursos ni pago.
  const grupo = posibles.find((p) => p.modulo.nombre === "Personas" && vieneConGrupo(p.registro));
  if (grupo) await marcarCanal(email, "B2B", String(grupo.registro[CAMPO_PRESUPUESTO]).trim());
  return { accion: "lead_revision", id, coincide: posibles.map((p) => ({ modulo: p.modulo.nombre, id: p.registro.id, por: p.por })) };
}
