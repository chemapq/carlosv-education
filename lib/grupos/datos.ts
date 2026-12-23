// ============================================================
// Gestor de grupos — datos y reglas.
// Roles: CVE (cuenta admin/superadmin de la app), profesor, directivo, participante y familia.
// Matriz de permisos y decisiones provisionales: docs/GESTOR_GRUPOS.md.
// ============================================================

import { createHash, randomBytes } from "crypto";
import { query } from "../pg";
import { asegurarEsquema } from "./esquema";
import { avisarZoho, presupuestoParaGrupo } from "./zoho";

export const grupoActivo = () => process.env.GRUPOS_ACTIVO === "1";

export type Rol = "profesor" | "directivo" | "participante" | "familia";
export type Persona = {
  id: string;
  programa_id: string;
  rol: Rol;
  nombre: string;
  email: string | null;
  menor: boolean;
  participante_id: string | null;
  activo: boolean;
  user_id?: string | null; // cuenta de users con la que entra (rol 'grupo')
  token_hash?: string | null; // la cookie lleva un trozo: un enlace nuevo invalida las sesiones abiertas
};
export type Programa = {
  id: string;
  codigo: string;
  nombre: string;
  colegio: string;
  destino: string;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  cierre_altas: string | null;
  descripcion: string | null;
  recomendaciones: string | null;
  alojamiento: string | null;
  info_publicada: boolean;
  landing_publica: boolean;
  estado: "borrador" | "abierto" | "cerrado" | "archivado";
  id_zoho: string | null;
  clave_alta: string | null; // clave de inscripción que CVE pasa al colegio para que alumnos y familias se registren
};

const hoy = () => new Date().toISOString().slice(0, 10);
const fecha = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : (v as string | null) ?? null);
const txt = (v: unknown, n = 2000) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : null);
const hash = (t: string) => createHash("sha256").update(t).digest("hex");

function aPrograma(r: Record<string, unknown>): Programa {
  return { ...(r as Programa), fecha_inicio: fecha(r.fecha_inicio), fecha_fin: fecha(r.fecha_fin), cierre_altas: fecha(r.cierre_altas) };
}

// ---------- Programas ----------

export function codigoDe(nombre: string): string {
  const base = nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  return `${base || "programa"}-${randomBytes(2).toString("hex")}`;
}

const CAMPOS = ["nombre", "colegio", "destino", "fecha_inicio", "fecha_fin", "cierre_altas", "descripcion", "recomendaciones", "alojamiento", "info_publicada", "landing_publica", "estado", "id_zoho"] as const;

export async function crearPrograma(d: Record<string, unknown>): Promise<Programa> {
  await asegurarEsquema();
  const nombre = txt(d.nombre, 200);
  const colegio = txt(d.colegio, 200);
  if (!nombre || !colegio) throw new Error("faltan_datos");
  const [r] = await query(
    `insert into g_programas (codigo, clave_alta, nombre, colegio, destino, fecha_inicio, fecha_fin, cierre_altas, descripcion)
     values ($1, $9, $2, $3, $4, $5, $6, $7, $8) returning *`,
    [codigoDe(nombre), nombre, colegio, txt(d.destino, 120) ?? "España", txt(d.fecha_inicio, 10), txt(d.fecha_fin, 10), txt(d.cierre_altas, 10), txt(d.descripcion), nuevaClave()]
  );
  return aPrograma(r);
}

export async function listarProgramas() {
  await asegurarEsquema();
  const rows = await query(
    `select p.*, (select count(*)::int from g_personas x where x.programa_id = p.id and x.rol = 'participante' and x.activo) as participantes
     from g_programas p order by p.estado = 'archivado', p.fecha_inicio nulls last, p.created_at desc`
  );
  return rows.map((r) => ({ ...aPrograma(r), participantes: r.participantes as number }));
}

export async function programa(id: string): Promise<Programa | null> {
  await asegurarEsquema();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [r] = await query(`select * from g_programas where id = $1`, [id]);
  return r ? aPrograma(r) : null;
}

export async function programaPublico(codigo: string) {
  await asegurarEsquema();
  const [r] = await query(`select * from g_programas where codigo = $1 and landing_publica and estado <> 'archivado'`, [codigo]);
  if (!r) return null;
  const p = aPrograma(r);
  // Lo público: información general del viaje. Alojamiento y agenda solo en la zona privada (decisión 9).
  return { codigo: p.codigo, nombre: p.nombre, colegio: p.colegio, destino: p.destino, fecha_inicio: p.fecha_inicio, fecha_fin: p.fecha_fin, descripcion: p.descripcion, recomendaciones: p.recomendaciones };
}

/**
 * Grupo del enlace del test de nivel: programa abierto o cerrado, nunca borrador ni archivado.
 *   /test-adaptativo?grupo=<código del programa>   (el de la app)
 *   /test-adaptativo?grupo=<ID del presupuesto>    (campo «Enlace de evaluador» que rellena Zoho, 15/12/2026)
 * Con el ID de un presupuesto que aún no tiene programa, se crea abierto con los datos del presupuesto:
 * los grupos se gestionan desde Zoho, sin pasar por el panel de la app.
 */
export type GrupoDeEnlace = { codigo: string; nombre: string; colegio: string; presupuesto: string | null; id_zoho: string | null };
const presupuestoSinGrupo = new Map<string, number>(); // IDs que Zoho no conoce: no se vuelven a preguntar en 10 min
export async function programaPorEnlace(codigo: unknown): Promise<GrupoDeEnlace | null> {
  if (typeof codigo !== "string" || !/^[a-z0-9-]{3,60}$/.test(codigo)) return null;
  await asegurarEsquema();
  const cols = `codigo, nombre, colegio, zoho_presupuesto, id_zoho, estado`;
  let [r] = await query(`select ${cols} from g_programas where codigo = $1 or id_zoho = $1 order by codigo = $1 desc, created_at limit 1`, [codigo]);
  if (!r && /^\d{15,30}$/.test(codigo) && (presupuestoSinGrupo.get(codigo) ?? 0) < Date.now()) {
    // Zoho caído: el test sigue como sin grupo (sale la pregunta de la agencia); se volverá a mirar en la próxima visita.
    const q = await presupuestoParaGrupo(codigo).catch((e) => (console.error("[grupos] enlace con presupuesto:", String(e)), undefined));
    if (q === null) presupuestoSinGrupo.set(codigo, Date.now() + 10 * 60_000);
    else if (q) {
      // «where not exists»: si dos alumnos entran a la vez, el segundo usa el programa del primero.
      await query(
        `insert into g_programas (codigo, clave_alta, nombre, colegio, fecha_inicio, fecha_fin, estado, id_zoho, zoho_presupuesto)
         select $1, $2, $3, $4, $5::date, $6::date, 'abierto', $7, $8 where not exists (select 1 from g_programas where id_zoho = $7)`,
        [codigoDe(q.nombre), nuevaClave(), q.nombre.slice(0, 200), q.colegio.slice(0, 200), q.llegada, q.fin, q.id, q.numero]
      );
      [r] = await query(`select ${cols} from g_programas where id_zoho = $1 order by created_at limit 1`, [q.id]);
    }
  }
  if (!r || !["abierto", "cerrado"].includes(r.estado)) return null;
  return { codigo: r.codigo, nombre: r.nombre, colegio: r.colegio, presupuesto: r.zoho_presupuesto != null ? String(r.zoho_presupuesto) : null, id_zoho: r.id_zoho ?? null };
}

export async function actualizarPrograma(id: string, d: Record<string, unknown>) {
  await asegurarEsquema();
  const sets: string[] = [];
  const vals: unknown[] = [];
  const [antes] = "id_zoho" in d ? await query(`select id_zoho, zoho_presupuesto from g_programas where id = $1`, [id]) : [];
  for (const c of CAMPOS) {
    if (!(c in d)) continue;
    let v = d[c];
    if (c === "info_publicada" || c === "landing_publica") v = !!v;
    else if (c === "estado") v = ["borrador", "abierto", "cerrado", "archivado"].includes(v as string) ? v : undefined;
    else if (c.startsWith("fecha") || c === "cierre_altas") v = txt(v, 10);
    else v = txt(v);
    if (v === undefined || ((c === "nombre" || c === "colegio") && !v)) continue;
    vals.push(v);
    sets.push(`${c} = $${vals.length}`);
  }
  if (d.estado === "archivado") sets.push(`archivado_at = coalesce(archivado_at, now())`);
  if (!sets.length) return programa(id);
  sets.push(`updated_at = now()`);
  vals.push(id);
  const [r] = await query(`update g_programas set ${sets.join(", ")} where id = $${vals.length} returning *`, vals);
  // Presupuesto de Zoho nuevo (o aún sin comprobar): se comprueba y se envía a su gente.
  if (r && antes && (r.id_zoho !== antes.id_zoho || (r.id_zoho && !r.zoho_presupuesto))) await avisarZoho("programa", id);
  return r ? aPrograma(r) : null;
}

/** Decisión 2: se puede dar de alta o de baja hasta la fecha de cierre (CVE siempre puede). */
export function altasAbiertas(p: Programa): boolean {
  return p.estado !== "archivado" && p.estado !== "cerrado" && (!p.cierre_altas || hoy() <= p.cierre_altas);
}

// ---------- Requisitos, plazos, agenda, avisos ----------

export async function anadirRequisito(pid: string, d: Record<string, unknown>) {
  const nombre = txt(d.nombre, 200);
  if (!nombre) throw new Error("faltan_datos");
  const [r] = await query(
    `insert into g_requisitos (programa_id, nombre, descripcion, obligatorio, fecha_limite, orden)
     values ($1, $2, $3, $4, $5, coalesce((select max(orden) + 1 from g_requisitos where programa_id = $1), 0)) returning *`,
    [pid, nombre, txt(d.descripcion, 500), d.obligatorio !== false, txt(d.fecha_limite, 10)]
  );
  return r;
}

export async function anadirPlazo(pid: string, d: Record<string, unknown>) {
  const concepto = txt(d.concepto, 200);
  const importe = Number(d.importe);
  if (!concepto || !(importe > 0) || importe > 100000) throw new Error("faltan_datos");
  const [r] = await query(`insert into g_plazos (programa_id, concepto, importe, vence) values ($1, $2, $3, $4) returning *`, [pid, concepto, importe.toFixed(2), txt(d.vence, 10)]);
  return r;
}

export async function anadirAgenda(pid: string, d: Record<string, unknown>) {
  const titulo = txt(d.titulo, 200);
  const f = txt(d.fecha, 10);
  if (!titulo || !f) throw new Error("faltan_datos");
  const [r] = await query(`insert into g_agenda (programa_id, fecha, hora, titulo, detalle, publicado) values ($1, $2, $3, $4, $5, $6) returning *`, [
    pid, f, txt(d.hora, 20), titulo, txt(d.detalle, 1000), d.publicado !== false,
  ]);
  return r;
}

export async function crearAviso(pid: string, autor: string, texto: string, para: string = "todos") {
  const t = txt(texto, 2000);
  if (!t) throw new Error("faltan_datos");
  const [r] = await query(`insert into g_avisos (programa_id, autor, para, texto) values ($1, $2, $3, $4) returning *`, [
    pid, autor.slice(0, 120), ["todos", "profesores", "participantes"].includes(para) ? para : "todos", t,
  ]);
  return r;
}

export async function borrarDe(tabla: "g_requisitos" | "g_plazos" | "g_agenda" | "g_avisos", pid: string, id: number) {
  await query(`delete from ${tabla} where id = $1 and programa_id = $2`, [id, pid]);
}

// ---------- Clave de inscripción ----------

// Sin letras ni cifras que se confundan (0/O, 1/I/L): se dicta por teléfono o se copia de una circular.
const ALFABETO = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export function nuevaClave(): string {
  const b = randomBytes(8);
  const c = Array.from(b, (x) => ALFABETO[x % ALFABETO.length]).join("");
  return `${c.slice(0, 4)}-${c.slice(4)}`;
}
const normalizarClave = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^(.{4})(.{4})$/, "$1-$2");

/** Nueva clave de inscripción (la anterior deja de valer). */
export async function renovarClave(pid: string): Promise<string | null> {
  const c = nuevaClave();
  const [r] = await query(`update g_programas set clave_alta = $1, updated_at = now() where id = $2 returning id`, [c, pid]);
  return r ? c : null;
}

/** Programa con altas abiertas para esa clave; null si no existe o ya no admite altas. */
export async function programaPorClave(clave: string): Promise<Programa | null> {
  await asegurarEsquema();
  const [r] = await query(`select * from g_programas where clave_alta = $1`, [normalizarClave(String(clave ?? ""))]);
  const p = r ? aPrograma(r) : null;
  return p && p.estado !== "borrador" && altasAbiertas(p) ? p : null;
}

// ---------- Personas y enlaces ----------

export function nuevoToken() {
  const token = randomBytes(24).toString("base64url");
  return { token, hash: hash(token) };
}

export async function anadirPersona(pid: string, d: { rol: Rol; nombre: string; email?: string | null; menor?: boolean; participante_id?: string | null }) {
  await asegurarEsquema();
  const nombre = txt(d.nombre, 160);
  if (!nombre || !["profesor", "directivo", "participante", "familia"].includes(d.rol)) throw new Error("faltan_datos");
  const email = txt(d.email, 200)?.toLowerCase() ?? null;
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("email");
  const t = nuevoToken();
  const [p] = await query<Persona>(
    `insert into g_personas (programa_id, rol, nombre, email, menor, participante_id, token_hash) values ($1, $2, $3, $4, $5, $6, $7) returning *`,
    [pid, d.rol, nombre, email, !!d.menor && d.rol === "participante", d.participante_id ?? null, t.hash]
  );
  const res: { persona: Persona; token: string; familia?: { persona: Persona; token: string } } = { persona: p, token: t.token };
  // Decisión 3: cada participante menor tiene un acceso de familia propio (lo da CVE a los padres).
  if (p.rol === "participante" && p.menor) {
    const tf = nuevoToken();
    const [f] = await query<Persona>(
      `insert into g_personas (programa_id, rol, nombre, participante_id, token_hash) values ($1, 'familia', $2, $3, $4) returning *`,
      [pid, `Familia de ${nombre}`.slice(0, 160), p.id, tf.hash]
    );
    res.familia = { persona: f, token: tf.token };
  }
  await avisarZoho("persona", p.id);
  return res;
}

/**
 * Alta masiva de participantes, una línea por persona: «Nombre Apellidos; email; menor».
 * El email es opcional (decisión 8) y «menor» admite sí/si/s/yes/y/x/1.
 */
export function leerLineas(texto: string) {
  return texto
    .split(/\r?\n/)
    .map((l) => l.split(/[;\t]/).map((c) => c.trim()))
    .filter((c) => c[0])
    .slice(0, 500)
    .map(([nombre, email, menor]) => ({ nombre, email: email || null, menor: /^(s[ií]?|y(es)?|x|1|true)$/i.test(menor ?? "") }));
}

export async function regenerarEnlace(pid: string, personaId: string) {
  const t = nuevoToken();
  const [p] = await query(`update g_personas set token_hash = $1, activo = true, updated_at = now() where id = $2 and programa_id = $3 returning id`, [t.hash, personaId, pid]);
  await avisarZoho("persona", p?.id); // si estaba de baja, vuelve al viaje
  return p ? t.token : null;
}

export async function bajaPersona(pid: string, personaId: string) {
  const rows = await query(`update g_personas set activo = false, token_hash = null, updated_at = now() where (id = $1 or participante_id = $1) and programa_id = $2 returning id`, [personaId, pid]);
  for (const r of rows) await avisarZoho("persona", r.id);
}

export async function personaPorToken(token: string): Promise<Persona | null> {
  await asegurarEsquema();
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
  const [p] = await query<Persona>(
    `update g_personas x set ultimo_acceso = now() from g_programas p
     where x.token_hash = $1 and x.activo and p.id = x.programa_id and p.estado <> 'archivado' returning x.*`,
    [hash(token)]
  );
  return p ?? null;
}

/** Une una persona a una cuenta de users. */
export async function vincular(personaId: string, userId: string) {
  await query(`update g_personas set user_id = $1, updated_at = now() where id = $2`, [userId, personaId]);
  await avisarZoho("persona", personaId); // la familia: ahora tiene nombre y email (los de su cuenta)
}

/** Personas activas de una cuenta en programas no archivados (un profesor puede tener dos viajes; una familia, dos hijos). */
export async function personasDeCuenta(userId: string): Promise<(Persona & { programa_nombre: string })[]> {
  await asegurarEsquema();
  return query(
    `select x.*, p.nombre as programa_nombre from g_personas x join g_programas p on p.id = x.programa_id
     where x.user_id = $1 and x.activo and p.estado <> 'archivado' order by p.fecha_inicio nulls last, x.created_at`,
    [userId]
  );
}

export async function personaPorId(id: string): Promise<Persona | null> {
  await asegurarEsquema();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [p] = await query<Persona>(
    `select x.* from g_personas x join g_programas p on p.id = x.programa_id where x.id = $1 and x.activo and p.estado <> 'archivado'`,
    [id]
  );
  return p ?? null;
}

// ---------- Estado de cada participante (el semáforo del panel) ----------

export type Estado = {
  id: string;
  nombre: string;
  email: string | null;
  menor: boolean;
  docs: { obligatorios: number; validados: number; subidos: number; rechazados: number; vencidos: number };
  pagos: { total: number; pagado: number; vencido: number };
  salud: { completa: boolean; consentimiento: boolean };
  semaforo: "verde" | "ambar" | "rojo";
  pendientes: string[];
};

export async function estadoParticipantes(pid: string, soloId?: string): Promise<Estado[]> {
  await asegurarEsquema();
  const parts = await query(
    `select id, nombre, email, menor from g_personas where programa_id = $1 and rol = 'participante' and activo ${soloId ? "and id = $2" : ""} order by nombre`,
    soloId ? [pid, soloId] : [pid]
  );
  if (!parts.length) return [];
  const reqs = await query(`select id, nombre, obligatorio, fecha_limite from g_requisitos where programa_id = $1`, [pid]);
  const plazos = await query(`select id, concepto, importe, vence from g_plazos where programa_id = $1`, [pid]);
  const ids = parts.map((p) => p.id);
  // Último documento de cada participante y requisito.
  const docs = await query(
    `select distinct on (participante_id, requisito_id) participante_id, requisito_id, estado
     from g_documentos where participante_id = any($1::uuid[]) order by participante_id, requisito_id, created_at desc`,
    [ids]
  );
  const pagos = await query(
    `select detalle->>'participante' as participante, detalle->>'plazo' as plazo, importe from pagos
     where producto = 'grupo_plazo' and estado = 'pagado' and detalle->>'participante' = any($1::text[])`,
    [ids]
  );
  const salud = await query(`select participante_id, alergias, medicacion, dieta, consentimiento from g_salud where participante_id = any($1::uuid[])`, [ids]);
  const h = hoy();

  return parts.map((p) => {
    const pendientes: string[] = [];
    const misDocs = docs.filter((d) => d.participante_id === p.id);
    const est = { obligatorios: 0, validados: 0, subidos: 0, rechazados: 0, vencidos: 0 };
    for (const r of reqs) {
      const d = misDocs.find((x) => x.requisito_id === r.id);
      if (r.obligatorio) est.obligatorios++;
      if (d?.estado === "validado") est.validados++;
      else if (d?.estado === "subido") est.subidos++;
      else {
        if (d?.estado === "rechazado") est.rechazados++;
        if (r.obligatorio) {
          pendientes.push(`doc:${r.nombre}`);
          if (r.fecha_limite && fecha(r.fecha_limite)! < h) est.vencidos++;
        }
      }
    }
    const misPagos = pagos.filter((x) => x.participante === p.id);
    const pg = { total: 0, pagado: 0, vencido: 0 };
    for (const pl of plazos) {
      const importe = Number(pl.importe);
      const pagado = misPagos.filter((x) => Number(x.plazo) === pl.id).reduce((s, x) => s + Number(x.importe), 0);
      pg.total += importe;
      pg.pagado += Math.min(pagado, importe);
      if (pagado < importe) {
        pendientes.push(`pago:${pl.concepto}`);
        if (pl.vence && fecha(pl.vence)! < h) pg.vencido += importe - pagado;
      }
    }
    const s = salud.find((x) => x.participante_id === p.id);
    const sal = { completa: !!s, consentimiento: !!s?.consentimiento };
    if (!sal.completa) pendientes.push("salud");
    const semaforo = est.vencidos || pg.vencido || est.rechazados ? "rojo" : pendientes.length || est.subidos ? "ambar" : "verde";
    return { id: p.id, nombre: p.nombre, email: p.email, menor: p.menor, docs: est, pagos: pg, salud: sal, semaforo, pendientes };
  });
}

// ---------- Documentos ----------

export async function registrarDocumento(d: { participante_id: string; requisito_id: number; fichero: string; nombre: string; mime: string; bytes: number; subido_por: string }) {
  const [r] = await query(
    `insert into g_documentos (participante_id, requisito_id, fichero, nombre_original, mime, bytes, subido_por)
     values ($1, $2, $3, $4, $5, $6, $7) returning id, requisito_id, estado, nombre_original, created_at`,
    [d.participante_id, d.requisito_id, d.fichero, d.nombre.slice(0, 200), d.mime, d.bytes, d.subido_por]
  );
  return r;
}

export async function revisarDocumento(pid: string, docId: string, estado: "validado" | "rechazado", nota: string | null, revisor: string) {
  const [r] = await query(
    `update g_documentos d set estado = $1, nota = $2, revisado_por = $3, revisado_at = now()
     from g_personas x where d.id = $4 and x.id = d.participante_id and x.programa_id = $5 returning d.id, d.participante_id`,
    [estado, txt(nota, 500), revisor, docId, pid]
  );
  await avisarZoho("persona", r?.participante_id); // pasaporte y normas
  return !!r;
}

export async function documentosDe(participanteId: string) {
  return query(
    `select id, requisito_id, estado, nota, nombre_original, mime, bytes, created_at from g_documentos where participante_id = $1 order by created_at desc`,
    [participanteId]
  );
}

// ---------- Salud (datos especialmente protegidos) ----------

export async function guardarSalud(participanteId: string, d: Record<string, unknown>, por: string) {
  if (d.consentimiento !== true) throw new Error("consentimiento");
  await query(
    `insert into g_salud (participante_id, alergias, medicacion, dieta, observaciones, consentimiento, consentido_por, updated_at)
     values ($1, $2, $3, $4, $5, true, $6, now())
     on conflict (participante_id) do update set alergias = excluded.alergias, medicacion = excluded.medicacion, dieta = excluded.dieta,
       observaciones = excluded.observaciones, consentimiento = true, consentido_por = excluded.consentido_por, updated_at = now()`,
    [participanteId, txt(d.alergias, 1000), txt(d.medicacion, 1000), txt(d.dieta, 500), txt(d.observaciones, 1000), por]
  );
}

export async function saludDe(participanteId: string) {
  const [s] = await query(`select alergias, medicacion, dieta, observaciones, consentimiento, updated_at from g_salud where participante_id = $1`, [participanteId]);
  return s ?? null;
}

/** Decisión 5: el profesor ve alergias, medicación y dieta (seguridad en el viaje) solo con consentimiento. */
export async function saludDelGrupo(pid: string) {
  return query(
    `select x.id, x.nombre, s.alergias, s.medicacion, s.dieta from g_salud s join g_personas x on x.id = s.participante_id
     where x.programa_id = $1 and x.activo and s.consentimiento and (s.alergias is not null or s.medicacion is not null or s.dieta is not null)
     order by x.nombre`,
    [pid]
  );
}

// ---------- Pagos ----------

export async function plazosDe(pid: string) {
  return query(`select id, concepto, importe, vence from g_plazos where programa_id = $1 order by vence nulls last, id`, [pid]);
}

export async function pagadoPorPlazo(participanteId: string): Promise<Record<number, number>> {
  const rows = await query(
    `select (detalle->>'plazo')::int as plazo, sum(importe)::float as pagado from pagos
     where producto = 'grupo_plazo' and estado = 'pagado' and detalle->>'participante' = $1 group by 1`,
    [participanteId]
  );
  return Object.fromEntries(rows.map((r) => [r.plazo, r.pagado]));
}

/** CVE apunta un cobro hecho fuera de la web (transferencia, Flywire…) para que el semáforo lo refleje. */
export async function pagoManual(pid: string, participanteId: string, plazoId: number, importe: number, nota: string | null, autor: string) {
  const [pl] = await query(`select id from g_plazos where id = $1 and programa_id = $2`, [plazoId, pid]);
  const [pa] = await query(`select id from g_personas where id = $1 and programa_id = $2 and rol = 'participante'`, [participanteId, pid]);
  if (!pl || !pa || !(importe > 0)) throw new Error("faltan_datos");
  const id = `MAN-${randomBytes(6).toString("hex").toUpperCase()}`;
  await query(
    `insert into pagos (id, pasarela, producto, importe, estado, detalle, pagado_at) values ($1, 'manual', 'grupo_plazo', $2, 'pagado', $3, now())`,
    [id, importe.toFixed(2), JSON.stringify({ programa: pid, participante: participanteId, plazo: plazoId, nota: txt(nota, 300), autor })]
  );
  await avisarZoho("pago", id);
  return id;
}

// ---------- Cierre (decisión 10) ----------

/**
 * Purga de un programa archivado: borra documentos y datos de salud y corta los accesos.
 * Quedan el programa, las personas (nombre) y los pagos, que el ERP puede necesitar.
 * El borrado de los ficheros lo hace la ruta (lib/grupos/ficheros).
 */
export async function purgarPrograma(pid: string): Promise<boolean> {
  const p = await programa(pid);
  if (!p || p.estado !== "archivado") return false;
  await query(`delete from g_documentos d using g_personas x where x.id = d.participante_id and x.programa_id = $1`, [pid]);
  await query(`delete from g_salud s using g_personas x where x.id = s.participante_id and x.programa_id = $1`, [pid]);
  await query(`update g_personas set token_hash = null, activo = false where programa_id = $1`, [pid]);
  return true;
}

// ---------- Lecturas para los paneles ----------

export async function requisitosDe(pid: string) {
  return query(`select id, nombre, descripcion, obligatorio, fecha_limite from g_requisitos where programa_id = $1 order by orden, id`, [pid]);
}

export async function agendaDe(pid: string, soloPublicada: boolean) {
  return query(`select id, fecha, hora, titulo, detalle, publicado from g_agenda where programa_id = $1 ${soloPublicada ? "and publicado" : ""} order by fecha, hora nulls first, id`, [pid]);
}

export async function avisosDe(pid: string, para?: "profesores" | "participantes") {
  return query(
    `select id, autor, para, texto, created_at from g_avisos where programa_id = $1 ${para ? "and para in ('todos', $2)" : ""} order by created_at desc limit 100`,
    para ? [pid, para] : [pid]
  );
}

export async function personasDe(pid: string) {
  return query(
    `select id, rol, nombre, email, menor, participante_id, activo, ultimo_acceso, created_at, user_id is not null as con_cuenta, id_zoho from g_personas where programa_id = $1 order by rol, nombre`,
    [pid]
  );
}

/** CSV para el profesor y CVE: una fila por participante con su estado (sin datos de salud). */
export async function csvPrograma(pid: string): Promise<string> {
  const filas = await estadoParticipantes(pid);
  // Un valor que empieza por = + - @ (o tabulador) se abriría como fórmula en Excel: se antepone una comilla.
  const esc = (v: unknown) => {
    const s = String(v ?? "");
    return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
  };
  const cab = ["Participante", "Email", "Menor", "Estado", "Documentos validados", "Documentos obligatorios", "Pagado (EUR)", "Total (EUR)", "Vencido (EUR)", "Salud completada", "Pendientes"];
  const lineas = filas.map((f) =>
    [f.nombre, f.email, f.menor ? "sí" : "no", f.semaforo, f.docs.validados, f.docs.obligatorios, f.pagos.pagado.toFixed(2), f.pagos.total.toFixed(2), f.pagos.vencido.toFixed(2), f.salud.completa ? "sí" : "no", f.pendientes.join(" | ")].map(esc).join(";")
  );
  return "﻿" + [cab.map(esc).join(";"), ...lineas].join("\r\n");
}
