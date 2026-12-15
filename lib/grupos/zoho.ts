// ============================================================
// Gestor de grupos → Zoho CRM (petición de 10/12/2026). Mismo cliente que el evaluador (lib/zoho.ts):
// la app escribe en Zoho; en QA, en el sandbox (ZOHO_CRM_API_URL=https://sandbox.zohoapis.eu).
//
//   Programa      ↔ presupuesto de grupo (Quotes). CVE pone en el programa el ID del registro o su
//                   «ID presupuesto»; aquí se comprueba que existe y se guardan los dos.
//   Participante  → Persona (Contacts) con Presupuestos (lookup), ID_presupuesto_grupo y Canal = B2B.
//                   Pasaporte y normas validados → Escaneado_de_pasaporte / Normas_Firmadas = true (solo se
//                   marcan, nunca se desmarcan; provisional: por el nombre del requisito).
//   Familia       → Persona (con el nombre y email de su cuenta) y una nota en el participante (no se usa
//                   el campo Tutor: ver anotarFamilia).
//   Profesor y directivo → Persona, con una nota del viaje (falta decidir con Paco si van al presupuesto).
//   Baja          → se quita el presupuesto actual de la Persona (solo si es el de este viaje),
//                   etiqueta «Baja grupo» y nota con el viaje (provisional, a confirmar con Paco).
//                   Si vuelve (enlace renovado), recupera el presupuesto y se le quita la etiqueta.
//   Cobro         → registro en Cobros (presupuesto, participante, importe, fecha, forma de pago).
//
// Identificación (los menores no tienen email y las familias comparten uno): una vez encontrada,
// la ficha se guarda en g_personas.id_zoho y no se vuelve a buscar. La primera vez, en cascada:
//   1. Persona del mismo presupuesto con el mismo nombre (el comercial pudo cargar la lista antes).
//   2. Persona con el mismo email y el mismo nombre.
//   Varias posibles, o un lead con ese email y nombre → Persona nueva con la etiqueta «Posible duplicado».
//
// Nunca salen datos de salud, ficheros, enlaces ni contraseñas.
// Envíos: cola g_zoho_cola (tipo + id). Los datos se leen al enviar, así un reintento nunca manda algo
// viejo. Reintentos como el evaluador (lib/zohoCola.ts): 1, 5, 15, 30 min y cada hora, hasta 24.
// ============================================================

import { query } from "../pg";
import { asegurarEsquema } from "./esquema";
import { marcarCanal } from "../api-v1";
import {
  buscar, config, crm, ErrorZoho, ETIQUETA_REVISION, etiquetar, quitarEtiqueta, guardar, leer, normalizar, nota, ORIGEN_LEAD,
  soloValoresValidos, zohoActivo, type Config, type Registro,
} from "../zoho";
import { espera, MAX_INTENTOS, reintentable } from "../zohoCola";

const PERSONAS = "Contacts";
const LEADS = "Leads";
const PRESUPUESTOS = "Quotes";
const COBROS = "Cobros";
export const ETIQUETA_BAJA = "Baja grupo";

export type TipoEnvio = "programa" | "persona" | "pago";
export type ResultadoGrupo = { accion: string; id?: string; detalle?: string };

// ---------------- Nombres ----------------

/**
 * El gestor guarda el nombre en un solo campo. Para Zoho: con 3 palabras o más, las dos últimas son
 * los apellidos («Ana María García López» → «Ana María» + «García López»); con 2, la última.
 * Provisional hasta que el gestor tenga nombre y apellidos separados (propuesta a Santiago).
 */
export function partirNombre(completo: string): { First_Name: string | null; Last_Name: string } {
  const p = completo.trim().split(/\s+/).filter(Boolean);
  if (p.length <= 1) return { First_Name: null, Last_Name: p[0] ?? "" };
  const n = p.length >= 3 ? p.length - 2 : p.length - 1;
  return { First_Name: p.slice(0, n).join(" "), Last_Name: p.slice(n).join(" ") };
}

/** La ficha encaja con el nombre: mismo primer nombre y su primer apellido aparece en el nombre completo. */
export function mismoNombre(completo: string, r: Record<string, unknown>): boolean {
  const t = normalizar(completo).split(" ").filter(Boolean);
  const n = normalizar(r.First_Name).split(" ")[0];
  const a = normalizar(r.Last_Name).split(" ")[0];
  if (!t.length || !a) return false;
  if (!n) return t.includes(a); // ficha sin nombre de pila: basta el apellido
  return t[0] === n && t.slice(1).includes(a);
}

// ---------------- Programa ↔ presupuesto ----------------

type Presupuesto = { id: string; numero: number; llegada: string | null; fin: string | null };
const CAMPOS_PRESUPUESTO = ["ID_presupuesto", "Subject", "Fecha_de_llegada", "Fecha_de_finalizacion"];

/** Los registros modificados más recientemente (hasta 1000), leídos de la lista y no del buscador. */
async function recientes(c: Config, modulo: string, campos: string[]): Promise<Registro[]> {
  const todos: Registro[] = [];
  for (let page = 1; page <= 5; page++) {
    const q = new URLSearchParams({ fields: ["id", ...campos].join(","), per_page: "200", page: String(page), sort_by: "Modified_Time", sort_order: "desc" });
    const json = await crm(c, "GET", `${encodeURIComponent(modulo)}?${q}`);
    todos.push(...((json?.data as Registro[] | undefined) ?? []));
    if (!(json?.info as { more_records?: boolean } | undefined)?.more_records) break;
  }
  return todos;
}

/** El valor que CVE pone en el programa: ID del registro (número largo) o «ID presupuesto» (corto). */
async function buscarPresupuesto(c: Config, valor: string): Promise<Presupuesto> {
  let r: Registro | null = null;
  if (/^\d{15,30}$/.test(valor)) r = await leer(c, PRESUPUESTOS, valor, CAMPOS_PRESUPUESTO);
  else if (/^\d{1,12}$/.test(valor)) {
    let hay = await buscar(c, PRESUPUESTOS, { criteria: `(ID_presupuesto:equals:${valor})` }, CAMPOS_PRESUPUESTO);
    // La búsqueda de Zoho tarda en ver los registros nuevos (probado en el sandbox el 11/12/2026: un presupuesto
    // recién creado no salía): si no aparece, se miran los últimos modificados, que se leen sin índice.
    if (!hay.length) hay = (await recientes(c, PRESUPUESTOS, CAMPOS_PRESUPUESTO)).filter((x) => String(x.ID_presupuesto) === valor);
    if (hay.length > 1) throw new ErrorZoho(`zoho: ${hay.length} presupuestos con ID_presupuesto ${valor}`, false);
    r = hay[0] ?? null;
  }
  if (!r) throw new ErrorZoho(`zoho: no existe el presupuesto «${valor}»`, false);
  const numero = Number(r.ID_presupuesto);
  if (!Number.isInteger(numero) || numero <= 0) throw new ErrorZoho(`zoho: el presupuesto ${r.id} no tiene «ID presupuesto»`, false);
  const dia = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null);
  return { id: r.id, numero, llegada: dia(r.Fecha_de_llegada), fin: dia(r.Fecha_de_finalizacion) };
}

/**
 * Enlace del evaluador con el ID del presupuesto (campo «Enlace de evaluador» de Presupuestos, 15/12/2026):
 * datos para crear su grupo en la app la primera vez que alguien entra. null si no existe o no tiene «ID presupuesto».
 */
export async function presupuestoParaGrupo(id: string): Promise<(Presupuesto & { nombre: string; colegio: string }) | null> {
  const c = config();
  if (!c || !/^\d{15,30}$/.test(id)) return null;
  const r = await leer(c, PRESUPUESTOS, id, [...CAMPOS_PRESUPUESTO, "Account_Name"]);
  const numero = Number(r?.ID_presupuesto);
  if (!r || !Number.isInteger(numero) || numero <= 0) return null;
  const dia = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null);
  const nombre = String(r.Subject ?? "").trim() || `Presupuesto ${numero}`;
  const cuenta = (r.Account_Name as { name?: string } | null)?.name?.trim();
  return { id: String(r.id), numero, llegada: dia(r.Fecha_de_llegada), fin: dia(r.Fecha_de_finalizacion), nombre, colegio: cuenta || nombre };
}

/** Comprueba el presupuesto del programa, guarda su ID y número, y pone en cola a sus personas y cobros. */
export async function sincronizarPrograma(pid: string): Promise<ResultadoGrupo> {
  const c = config();
  if (!c) return { accion: "desactivado" };
  const [p] = await query(`select id, id_zoho, zoho_presupuesto, fecha_inicio, fecha_fin from g_programas where id = $1`, [pid]);
  if (!p) return { accion: "no_existe" };
  const valor = String(p.id_zoho ?? "").trim();
  if (!valor) {
    await query(`update g_programas set zoho_presupuesto = null where id = $1`, [pid]);
    return { accion: "sin_presupuesto" };
  }
  const q = await buscarPresupuesto(c, valor);
  // Fechas del presupuesto solo donde el programa no las tiene: lo que escribe CVE en la app manda.
  await query(
    `update g_programas set id_zoho = $2, zoho_presupuesto = $3, fecha_inicio = coalesce(fecha_inicio, $4::date),
       fecha_fin = coalesce(fecha_fin, $5::date), updated_at = now() where id = $1`,
    [pid, q.id, q.numero, q.llegada, q.fin]
  );
  // Ahora sí se pueden reflejar las personas y los cobros que había.
  const personas = await query(`select id from g_personas where programa_id = $1 and (activo or id_zoho is not null)`, [pid]);
  const pagos = await query(
    `select pg.id from pagos pg where pg.producto = 'grupo_plazo' and pg.estado = 'pagado' and pg.detalle->>'programa' = $1
       and not exists (select 1 from g_zoho_cobros z where z.pago_id = pg.id and z.id_zoho is not null)`,
    [pid]
  );
  for (const x of personas) await meterEnCola("persona", x.id);
  for (const x of pagos) await meterEnCola("pago", x.id);
  return { accion: "vinculado", id: q.id, detalle: `ID presupuesto ${q.numero}` };
}

// ---------------- Personas ----------------

type Fila = {
  id: string; rol: "profesor" | "directivo" | "participante" | "familia"; nombre: string; email: string | null; menor: boolean;
  participante_id: string | null; activo: boolean; id_zoho: string | null; zoho_estado: string | null;
  user_nombre: string | null; user_email: string | null;
  programa_id: string; programa_nombre: string; programa_estado: string; quote_id: string | null; zoho_presupuesto: string | number | null;
};

async function fila(id: string): Promise<Fila | null> {
  const [x] = await query<Fila>(
    `select x.id, x.rol, x.nombre, x.email, x.menor, x.participante_id, x.activo, x.id_zoho, x.zoho_estado,
            u.name as user_nombre, u.email as user_email,
            p.id as programa_id, p.nombre as programa_nombre, p.estado as programa_estado,
            case when p.zoho_presupuesto is not null then p.id_zoho end as quote_id, p.zoho_presupuesto
     from g_personas x join g_programas p on p.id = x.programa_id left join users u on u.id = x.user_id where x.id = $1`,
    [id]
  );
  return x ?? null;
}

const CAMPOS_PERSONA = ["First_Name", "Last_Name", "Email", "Presupuestos", "ID_presupuesto_grupo", "Canal"];
type Localizado = { segura: Registro | null; posibles: { modulo: string; id: string; por: string }[] };

async function localizar(c: Config, x: Fila, nombre: string, email: string | null, numero: number): Promise<Localizado> {
  if (x.id_zoho) {
    const r = await leer(c, PERSONAS, x.id_zoho, CAMPOS_PERSONA);
    if (r) return { segura: r, posibles: [] };
  }
  const posibles: Localizado["posibles"] = [];
  // 1. Ya cargado en el presupuesto por el comercial.
  if (x.rol === "participante") {
    const hay = (await buscar(c, PERSONAS, { criteria: `(ID_presupuesto_grupo:equals:${numero})` }, CAMPOS_PERSONA)).filter((r) => mismoNombre(nombre, r));
    if (hay.length === 1) return { segura: hay[0], posibles: [] };
    posibles.push(...hay.map((r) => ({ modulo: "Personas", id: r.id, por: "mismo presupuesto y nombre" })));
  }
  // 2. Email + nombre (el email solo no basta: una familia usa el mismo para varios hijos).
  if (email && !posibles.length) {
    const hay = (await buscar(c, PERSONAS, { email }, CAMPOS_PERSONA)).filter((r) => mismoNombre(nombre, r));
    if (hay.length === 1) return { segura: hay[0], posibles: [] };
    posibles.push(...hay.map((r) => ({ modulo: "Personas", id: r.id, por: "mismo email y nombre" })));
    // Un lead suyo (p. ej. del evaluador) sin convertir: que el comercial lo convierta o fusione.
    for (const r of (await buscar(c, LEADS, { email }, ["First_Name", "Last_Name"])).filter((r) => mismoNombre(nombre, r)))
      posibles.push({ modulo: "Leads", id: r.id, por: "lead con el mismo email y nombre" });
  }
  return { segura: null, posibles };
}

/** Lo que corresponde a cada papel en su Persona (sin nombre ni email: esos solo al crearla). */
async function camposDelViaje(x: Fila, quoteId: string, numero: number): Promise<Record<string, unknown>> {
  if (x.rol !== "participante") return {};
  const f: Record<string, unknown> = { Presupuestos: { id: quoteId }, ID_presupuesto_grupo: numero, Canal: "B2B" };
  // Documentos: el último de cada requisito; casillas solo si el viaje tiene ese requisito.
  const docs = await query(
    `select r.nombre, (select d.estado from g_documentos d where d.participante_id = $1 and d.requisito_id = r.id order by d.created_at desc limit 1) as estado
     from g_requisitos r where r.programa_id = $2`,
    [x.id, x.programa_id]
  );
  for (const d of docs) {
    const n = normalizar(d.nombre);
    // Solo se marcan, nunca se desmarcan: un comercial pudo marcarlas a mano en Zoho (decisión del 11/12/2026).
    if (d.estado !== "validado") continue;
    if (n.includes("pasaporte")) f.Escaneado_de_pasaporte = true;
    else if (n.includes("normas")) f.Normas_Firmadas = true;
  }
  return f;
}

/**
 * La familia queda como nota en el participante, no en el lookup Tutor: en Zoho ese campo solo admite Personas
 * con la casilla Tutor_legal, que no está en uso, y ninguna de las 94.172 Personas de producción tiene Tutor
 * (revisado el 11/12/2026). Decisión: basta con la nota.
 */
async function anotarFamilia(c: Config, participante: string, familia: string, nombreFamilia: string, viaje: string) {
  await nota(c, PERSONAS, participante, `Gestor de grupos: familia`, `Familia (viaje «${viaje}»): ${nombreFamilia}, Persona ${familia}.`);
}

const hoy = () => new Date().toISOString().slice(0, 10);
const PAPEL: Record<Fila["rol"], string> = { participante: "Participante", familia: "Familia de un participante", profesor: "Profesor responsable", directivo: "Directivo del colegio" };

/** Crea o actualiza en Zoho la Persona de alguien del gestor (o refleja su baja). */
export async function sincronizarPersona(id: string): Promise<ResultadoGrupo> {
  const c = config();
  if (!c) return { accion: "desactivado" };
  const x = await fila(id);
  if (!x) return { accion: "no_existe" };
  if (!x.quote_id || !x.zoho_presupuesto) return { accion: "sin_presupuesto" }; // se enviará al vincular el programa
  const numero = Number(x.zoho_presupuesto);

  if (!x.activo) return baja(c, x, numero);

  // La familia: su nombre y email son los de la cuenta (la ficha se llama «Familia de …»).
  const nombre = (x.rol === "familia" ? x.user_nombre : x.nombre)?.trim() ?? "";
  const email = (x.email ?? x.user_email)?.trim().toLowerCase() || null;
  if (!nombre) return { accion: "sin_datos" }; // familia sin cuenta todavía: se envía cuando se registre

  const { segura, posibles } = await localizar(c, x, nombre, email, numero);
  const viaje = await camposDelViaje(x, x.quote_id, numero);
  let contacto: string;
  let accion: string;
  if (segura) {
    contacto = segura.id;
    if (Object.keys(viaje).length) await guardar(c, "PUT", PERSONAS, { id: contacto, ...viaje });
    accion = "persona_actualizada";
  } else {
    const nuevo: Record<string, unknown> = await soloValoresValidos(c, PERSONAS, { ...partirNombre(nombre), Email: email ?? undefined, Lead_Source: ORIGEN_LEAD, ...viaje });
    if (!nuevo.Last_Name) nuevo.Last_Name = nombre.slice(0, 80);
    if (posibles.length) {
      nuevo.Tag = [{ name: ETIQUETA_REVISION }];
      nuevo.Description = [
        `Gestor de grupos (${x.programa_nombre}): posible duplicado. Revisar y fusionar si es la misma persona.`,
        ...posibles.slice(0, 10).map((p) => `· ${p.modulo} ${p.id} (${p.por})`),
      ].join("\n");
    }
    contacto = await guardar(c, "POST", PERSONAS, nuevo);
    accion = posibles.length ? "persona_revision" : "persona_creada";
  }
  const primeraVez = x.id_zoho !== contacto || x.zoho_estado !== "alta";
  const vuelve = x.id_zoho === contacto && x.zoho_estado === "baja"; // estaba de baja y se reactiva (enlace renovado)
  await query(`update g_personas set id_zoho = $2, zoho_estado = 'alta' where id = $1`, [x.id, contacto]);
  if (vuelve && x.rol === "participante") await quitarEtiqueta(c, PERSONAS, contacto, ETIQUETA_BAJA);
  if (primeraVez)
    await nota(c, PERSONAS, contacto, `Gestor de grupos: ${x.programa_nombre}`,
      `${PAPEL[x.rol]} del viaje «${x.programa_nombre}» (ID presupuesto ${numero}). ${vuelve ? "Vuelve al viaje" : "Alta"} el ${hoy()}.`);

  if (x.rol === "participante" && x.email) await marcarCanal(x.email, "B2B", String(numero)); // su propio email: la web no le ofrece cursos ni pago
  // La familia, como nota en el participante. Se pone una vez: al llegar a Zoho el último de los dos.
  if (primeraVez && x.rol === "participante") {
    const [f] = await query(
      `select f.id_zoho, u.name from g_personas f left join users u on u.id = f.user_id where f.participante_id = $1 and f.rol = 'familia' and f.activo and f.id_zoho is not null limit 1`,
      [x.id]
    );
    if (f) await anotarFamilia(c, contacto, f.id_zoho, f.name ?? "", x.programa_nombre);
  }
  if (primeraVez && x.rol === "familia" && x.participante_id) {
    const [p] = await query(`select id_zoho from g_personas where id = $1`, [x.participante_id]);
    if (p?.id_zoho) await anotarFamilia(c, p.id_zoho, contacto, nombre, x.programa_nombre);
  }
  return { accion, id: contacto };
}

/** Baja: deja de estar en el viaje. Solo se quita el presupuesto si sigue siendo el de este viaje. */
async function baja(c: Config, x: Fila, numero: number): Promise<ResultadoGrupo> {
  if (x.programa_estado === "archivado") return { accion: "archivado" }; // fin del viaje, no es una baja
  if (!x.id_zoho || x.zoho_estado === "baja") return { accion: "sin_cambios" };
  if (x.rol === "participante") {
    const r = await leer(c, PERSONAS, x.id_zoho, CAMPOS_PERSONA);
    if (!r) return { accion: "no_existe_en_zoho" };
    const delViaje = (r.Presupuestos as { id?: string } | null)?.id === x.quote_id || Number(r.ID_presupuesto_grupo) === numero;
    if (delViaje) await guardar(c, "PUT", PERSONAS, { id: r.id, Presupuestos: null, ID_presupuesto_grupo: null });
    await etiquetar(c, PERSONAS, r.id, ETIQUETA_BAJA);
  }
  await nota(c, PERSONAS, x.id_zoho, `Gestor de grupos: baja`, `Baja del viaje «${x.programa_nombre}» (ID presupuesto ${numero}) el ${hoy()}.`);
  await query(`update g_personas set zoho_estado = 'baja' where id = $1`, [x.id]);
  return { accion: "baja", id: x.id_zoho };
}

// ---------------- Cobros ----------------

/**
 * Un pago cobrado de un plazo → registro en Cobros (una sola vez).
 * Dos pasos para no duplicarlo si el servidor cae (o Zoho no contesta) entre crear el cobro y apuntarlo:
 * 1) se apunta «enviando» en g_zoho_cobros, 2) se crea en Zoho, 3) se guarda su ID. Si el siguiente intento
 * encuentra un «enviando» sin ID, busca antes en los últimos cobros de Zoho el que lleva «Ref. <pago>» en Obs
 * (leídos de la lista, no del buscador, que tarda en ver lo recién creado) y, si está, se queda con ese.
 */
export async function sincronizarPago(pagoId: string): Promise<ResultadoGrupo> {
  const c = config();
  if (!c) return { accion: "desactivado" };
  const [pg] = await query(`select * from pagos where id = $1`, [pagoId]);
  if (!pg || pg.producto !== "grupo_plazo" || pg.estado !== "pagado") return { accion: "no_aplica" };
  const [hecho] = await query(`select id_zoho from g_zoho_cobros where pago_id = $1`, [pagoId]);
  if (hecho?.id_zoho) return { accion: "ya_enviado", id: hecho.id_zoho };
  if (hecho) {
    // Se cortó a medias: puede que Zoho ya lo tenga.
    const ref = `Ref. ${pagoId}`;
    const previo = (await recientes(c, COBROS, ["Obs"])).find((r) => String(r.Obs ?? "").split("\n").includes(ref));
    if (previo) {
      await query(`update g_zoho_cobros set id_zoho = $2 where pago_id = $1`, [pagoId, previo.id]);
      return { accion: "cobro_recuperado", id: previo.id };
    }
  }
  const d = (pg.detalle ?? {}) as { participante?: string; plazo?: number | string; nota?: string };
  if (!d.participante) return { accion: "no_aplica" };

  let x = await fila(d.participante);
  if (!x) return { accion: "no_aplica" };
  if (!x.quote_id || !x.zoho_presupuesto) return { accion: "sin_presupuesto" }; // se enviará al vincular el programa
  if (!x.id_zoho) {
    await sincronizarPersona(x.id); // el cobro necesita su Persona
    x = (await fila(x.id))!;
    if (!x.id_zoho) throw new ErrorZoho("zoho: el participante aún no tiene Persona", true);
  }
  const [pl] = await query(`select concepto from g_plazos where id = $1`, [Number(d.plazo)]);
  const fecha = (pg.pagado_at instanceof Date ? pg.pagado_at.toISOString() : String(pg.pagado_at ?? hoy())).slice(0, 10);
  await query(`insert into g_zoho_cobros (pago_id) values ($1) on conflict do nothing`, [pagoId]); // «enviando»
  const id = await guardar(c, "POST", COBROS, {
    Presupuesto: { id: x.quote_id },
    Nombre_de_Participante: { id: x.id_zoho },
    ID_presupuesto: Number(x.zoho_presupuesto),
    Importe_de_Cobro: Number(pg.importe),
    Fecha_de_Cobro: fecha,
    Forma_de_pago_Cobros: pg.pasarela === "paypal" ? "PayPal" : "Manual",
    Obs: [`${x.programa_nombre}${pl ? ` · ${pl.concepto}` : ""}`, `Ref. ${pg.id}`, d.nota ? `Nota: ${d.nota}` : ""].filter(Boolean).join("\n"),
  });
  await query(`update g_zoho_cobros set id_zoho = $2 where pago_id = $1`, [pagoId, id]);
  return { accion: "cobro_creado", id };
}

// ---------------- Cola ----------------

const EJECUTAR: Record<TipoEnvio, (ref: string) => Promise<ResultadoGrupo>> = { programa: sincronizarPrograma, persona: sincronizarPersona, pago: sincronizarPago };
let alEncolar = true;
/** Solo tests: no procesar la cola al momento (se llama a procesarColaGrupos a mano). */
export function procesarAlEncolar(si: boolean) {
  alEncolar = si;
}

async function meterEnCola(tipo: TipoEnvio, ref: string) {
  // Si ya estaba pendiente, se marca como cambiado: un envío en curso no lo borra y se repite.
  await query(
    `insert into g_zoho_cola (tipo, ref) values ($1, $2)
     on conflict (tipo, ref) where estado = 'pendiente' do update set updated_at = clock_timestamp(), proximo = least(g_zoho_cola.proximo, now())`,
    [tipo, ref]
  );
  otraVuelta = true; // si la cola está en marcha, que dé otra vuelta para cogerlo
}

/**
 * Para la capa de datos y las rutas: apunta qué hay que reflejar en Zoho y lo envía en segundo plano.
 * Nunca lanza ni retrasa la respuesta; sin credenciales de Zoho no hace nada.
 */
export async function avisarZoho(tipo: TipoEnvio, ref: string | null | undefined): Promise<void> {
  if (!ref || !zohoActivo()) return;
  try {
    await asegurarEsquema();
    await meterEnCola(tipo, ref);
    if (alEncolar) setTimeout(() => void procesarColaGrupos().catch((e) => console.error("[zoho-grupos] cola", String(e))), 0).unref?.();
  } catch (e) {
    console.error("[zoho-grupos] no se pudo poner en cola", JSON.stringify({ tipo, ref, error: String(e) }));
  }
}

let enMarcha = false;
let otraVuelta = false;

/** Envía lo que toca (programas, luego personas, luego cobros). Devuelve el recuento. */
export async function procesarColaGrupos(limite = 50): Promise<{ enviados: number; pendientes: number; fallidos: number }> {
  const cuenta = { enviados: 0, pendientes: 0, fallidos: 0 };
  if (!zohoActivo()) return cuenta;
  if (enMarcha) {
    otraVuelta = true; // lo nuevo se coge en la siguiente vuelta
    return cuenta;
  }
  enMarcha = true;
  try {
    await asegurarEsquema(); // la cola puede revisarse antes de que nadie haya usado el gestor
    for (let vuelta = 0; vuelta < 5; vuelta++) {
      otraVuelta = false;
      const filas = await query<{ id: number; tipo: TipoEnvio; ref: string; intentos: number; marca: string }>(
        `select id, tipo, ref, intentos, updated_at::text as marca from g_zoho_cola where estado = 'pendiente' and proximo <= now()
         order by case tipo when 'programa' then 0 when 'persona' then 1 else 2 end, id limit $1`,
        [limite]
      );
      for (const f of filas) {
        try {
          const r = await EJECUTAR[f.tipo](f.ref);
          // Si se apuntó un cambio mientras se enviaba, no se borra: se repite en la siguiente vuelta.
          const [borrada] = await query(`delete from g_zoho_cola where id = $1 and updated_at::text = $2 returning id`, [f.id, f.marca]);
          if (!borrada) otraVuelta = true;
          console.log("[zoho-grupos]", JSON.stringify({ tipo: f.tipo, ref: f.ref, ...r }));
          cuenta.enviados++;
        } catch (e) {
          const intentos = f.intentos + 1;
          const fallido = !reintentable(e) || intentos >= MAX_INTENTOS;
          await query(
            `update g_zoho_cola set intentos = $2, ultimo_error = $3, estado = $4, proximo = now() + make_interval(mins => $5), updated_at = now() where id = $1`,
            [f.id, intentos, String(e).slice(0, 1000), fallido ? "fallido" : "pendiente", espera(intentos)]
          );
          (fallido ? console.error : console.warn)(`[zoho-grupos] ${fallido ? "envío abandonado: revisar a mano" : "se reintentará"}`, JSON.stringify({ tipo: f.tipo, ref: f.ref, intentos, error: String(e) }));
          cuenta[fallido ? "fallidos" : "pendientes"]++;
        }
      }
      if (!otraVuelta && filas.length < limite) break;
    }
  } finally {
    enMarcha = false;
  }
  return cuenta;
}

/** Para el panel de CVE: estado de los envíos de un programa. */
export async function estadoZohoPrograma(pid: string) {
  if (!zohoActivo()) return { activo: false };
  const [r] = await query(
    `select count(*) filter (where q.estado = 'pendiente')::int as pendientes, count(*) filter (where q.estado = 'fallido')::int as fallidos,
            max(q.ultimo_error) filter (where q.estado = 'fallido') as ultimo_error
     from g_zoho_cola q
     where (q.tipo = 'programa' and q.ref = $1)
        or (q.tipo = 'persona' and q.ref in (select id::text from g_personas where programa_id::text = $1))
        or (q.tipo = 'pago' and q.ref in (select id from pagos where detalle->>'programa' = $1))`,
    [pid]
  );
  return { activo: true, ...r };
}

let programada = false;
/** Revisa la cola cada minuto (un solo proceso por contenedor). */
export function programarColaGrupos() {
  // Sin el gestor (GRUPOS_ACTIVO=1) no existen las tablas g_*: no hay cola que revisar.
  if (programada || !zohoActivo() || process.env.GRUPOS_ACTIVO !== "1") return;
  programada = true;
  setInterval(() => void procesarColaGrupos().catch((e) => console.error("[zoho-grupos] cola", String(e))), 60_000).unref?.();
}
