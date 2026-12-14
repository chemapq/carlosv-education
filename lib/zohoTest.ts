// ============================================================
// Resultado del test de nivel en Zoho (Carlos V, 14/12/2026; listado «Test de nivel – campos para Zoho»).
// Cada test es una fila del subformulario del test de nivel de la ficha:
//   Leads → Informacion_Test_de_Nivel · Personas → Informacion_academica (mismos campos).
// Siempre: Tipo_de_entrada = «Test de Nivel» e Idioma = «Español». En Personas, Alumno = true.
//
// 1. Test (gramática, lectura y audición): fecha, nivel y aciertos de cada parte, nota intermedia (0–10,
//    media de las tres) y nivel intermedio adjudicado (el provisional, que decide las tareas de la fase 2).
//    Estado «En curso».
// 2. Fase 2 (/produccion): completa la misma fila con el texto escrito, el nivel escrito y oral que propone
//    la IA, la pre-corrección y el enlace a la grabación. Estado «Pendiente revisión humana».
// 3. Validación del profesor (/docente): nivel global definitivo. Estado «Completado y validado».
// No se rellena Profesor_Revisor (tiene que ser un usuario de Zoho) ni Area.
//
// La ficha es la que eligió la sincronización de sus datos (lib/zoho.ts → tabla zoho_fichas), o la del
// enlace ?id=. Se envía en segundo plano y con reintentos (evaluaciones.zoho_pendiente), como la cola
// de lib/zohoCola.ts: si la ficha aún no existe (Zoho caído, sincronización en cola) se espera.
//
// Lead convertido en Persona (p. ej. antes de que valide el profesor): Zoho copia las filas a la Persona con
// otro ID y sin Tipo_de_entrada (comprobado en el sandbox, 14/12). Se sigue al lead hasta su Persona
// ($converted_detail), se busca allí la fila del test por sus datos (fecha, nota y aciertos) y se completa;
// si no aparece, se añade una fila entera. Desde entonces ese email apunta a la Persona.
// ============================================================

import { query } from "./pg";
import { config, crm, leer, soloValoresValidos, ErrorZoho, type Config } from "./zoho";

export const SUBFORM: Record<string, string> = { Leads: "Informacion_Test_de_Nivel", Contacts: "Informacion_academica" };
const MAX_INTENTOS = 24;
const ESPERAS_MIN = [1, 5, 15, 30, 60];
const espera = (intentos: number) => ESPERAS_MIN[Math.min(intentos - 1, ESPERAS_MIN.length - 1)];
const NIVELES = ["A1", "A2", "B1", "B2", "C1", "C2"];
const nivel = (v: unknown) => (typeof v === "string" && NIVELES.includes(v.toUpperCase().slice(0, 2)) ? v.toUpperCase().slice(0, 2) : null);

type Parte = { parte: string; nivel: string | null; preguntas: number; aciertos: number };
type Detalle = Record<string, unknown>;
export type Evaluacion = { id: string; tipo: string; nivel: string; detalle: Detalle | null; created_at: string | Date };

/** Partes del test: admite el formato del test sin sesión ({destreza, nivel, preguntas, aciertos}) y el de /api/adaptive-log ({skill, level, count, correct}). */
function partes(d: Detalle | null): Parte[] {
  const h = Array.isArray(d?.habilidades) ? (d!.habilidades as Record<string, unknown>[]) : [];
  return h.map((x) => ({
    parte: String(x.destreza ?? x.skill ?? ""),
    nivel: nivel(x.nivel ?? x.level),
    preguntas: Number(x.preguntas ?? x.count) || 0,
    aciertos: Number(x.aciertos ?? x.correct) || 0,
  }));
}

/** Día del test en España (AAAA-MM-DD). */
const fechaMadrid = (t: string | Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(new Date(t));

/** Fila del test (paso 1). */
export function filaDelTest(ev: Evaluacion): Record<string, unknown> {
  const ps = partes(ev.detalle);
  const de = (p: string) => ps.find((x) => x.parte === p);
  const conPreguntas = ps.filter((p) => p.preguntas > 0);
  const nota = conPreguntas.length ? conPreguntas.reduce((a, p) => a + (10 * p.aciertos) / p.preguntas, 0) / conPreguntas.length : null;
  return limpio({
    Tipo_de_entrada: "Test de Nivel",
    Idioma: "Español",
    Fecha_test_evaluacion: fechaMadrid(ev.created_at),
    Nivel_Gramatica: de("gramatica")?.nivel,
    Aciertos_Gramatica: de("gramatica")?.aciertos,
    Nivel_Lectora: de("lectora")?.nivel,
    Aciertos_Lectora: de("lectora")?.aciertos,
    Nivel_Auditiva: de("auditiva")?.nivel,
    Aciertos_Auditiva: de("auditiva")?.aciertos,
    Nota_Intermedia: nota === null ? null : Math.round(nota * 100) / 100,
    Nivel_Intermedio_Adjudicado: nivel(ev.detalle?.nivel_provisional) ?? nivel(ev.nivel),
    Estado_Correccion: "En curso",
  });
}

type Escrita = { titulo?: string; nivel_tarea?: string; texto?: string; correccion?: { nivel?: string | null; feedback?: string | null; fuente?: string } };
type Oral = { titulo?: string; nivel_tarea?: string; transcripcion?: string; audio_id?: string | null; correccion?: { nivel?: string | null; feedback?: string | null; fuente?: string } | null };

/** Campos de la fase 2 y de la validación (pasos 2 y 3). `conTest`: la fila no viene de un test (se añade lo básico). */
export function filaDeLaFase2(ev: Evaluacion, conTest: boolean): Record<string, unknown> {
  const d = ev.detalle ?? {};
  const escritas = (Array.isArray(d.escritas) ? d.escritas : []) as Escrita[];
  const oral = (d.oral ?? null) as Oral | null;
  const validacion = (d.validacion ?? {}) as { estado?: string; nivel?: string; comentario?: string; docente?: string };
  const validada = validacion.estado === "validada";
  // Con varias tareas escritas, el nivel más bajo (prudente: lo revisa el profesor).
  const nivelesEscritos = escritas.map((e) => nivel(e.correccion?.nivel)).filter((n): n is string => !!n).sort((a, b) => NIVELES.indexOf(a) - NIVELES.indexOf(b));
  const url = (process.env.URL_PUBLICA || "").replace(/\/+$/, "");

  const pre: string[] = [];
  if (nivel(d.nivel_ia)) pre.push(`Nivel propuesto por la IA: ${d.nivel_ia}${d.subnivel_ia ? ` (${d.subnivel_ia})` : ""}${d.revisar ? " · conviene revisarlo" : ""}`);
  for (const e of escritas) {
    pre.push(`Escrita «${e.titulo ?? "tarea"}» (tarea ${e.nivel_tarea ?? "?"}): ${nivel(e.correccion?.nivel) ?? "sin nivel"}${e.correccion?.fuente === "heuristica" ? " (estimación automática, sin IA)" : ""}${e.correccion?.feedback ? `. ${e.correccion.feedback}` : ""}`);
  }
  if (oral) {
    pre.push(`Oral «${oral.titulo ?? "tarea"}» (tarea ${oral.nivel_tarea ?? "?"}): ${nivel(oral.correccion?.nivel) ?? "pendiente de corregir"}${oral.correccion?.feedback ? `. ${oral.correccion.feedback}` : ""}`);
    if (oral.transcripcion?.trim()) pre.push(`Transcripción automática: ${oral.transcripcion.trim()}`);
  }
  if (validada) pre.push(`Validado por el profesor (${validacion.docente ?? "docente"}): ${validacion.nivel}${validacion.comentario ? `. ${validacion.comentario}` : ""}`);

  return limpio({
    // Tipo_de_entrada e Idioma siempre: al convertir un lead en Persona, Zoho no copia Tipo_de_entrada.
    Tipo_de_entrada: "Test de Nivel",
    Idioma: "Español",
    ...(conTest ? {} : { Fecha_test_evaluacion: fechaMadrid(ev.created_at), Nivel_Intermedio_Adjudicado: nivel(d.comprension) }),
    Texto_Expresion_Escrita: escritas.length ? escritas.map((e) => `${e.titulo ?? "Tarea"} (${e.nivel_tarea ?? "?"})\n${(e.texto ?? "").trim()}`).join("\n\n").slice(0, 32000) : null,
    Nivel_Expresion_Escrita: nivelesEscritos[0],
    Nivel_Expresion_Oral: nivel(oral?.correccion?.nivel),
    Precorreccion_IA: pre.length ? pre.join("\n\n").slice(0, 32000) : null,
    Enlace_Grabacion_Oral: oral?.audio_id && url ? `${url}/api/docente/audios/${oral.audio_id}` : null,
    Nivel_idioma_global: validada ? nivel(validacion.nivel) : null,
    Estado_Correccion: validada ? "Completado y validado" : "Pendiente revisión humana",
  });
}

const limpio = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined && v !== ""));

// ---------------- Envío ----------------

type Pendiente = Evaluacion & {
  email: string | null; id_zoho: string | null; zoho_modulo: string | null; zoho_ficha: string | null; zoho_fila: string | null; zoho_base: string | null; zoho_intentos: number;
};

/** Ficha de Zoho donde va la evaluación: la ya usada, la del enlace ?id= o la del email. null = todavía no se sabe. */
async function fichaDe(c: Config, ev: Pendiente): Promise<{ modulo: string; id: string } | null> {
  if (ev.zoho_modulo && ev.zoho_ficha) return { modulo: ev.zoho_modulo, id: ev.zoho_ficha };
  if (ev.id_zoho) {
    for (const modulo of ["Contacts", "Leads"]) if (await leer(c, modulo, ev.id_zoho, ["id"])) return { modulo, id: ev.id_zoho };
    const persona = await convertidoEn(c, ev.id_zoho);
    return persona ? { modulo: "Contacts", id: persona } : null;
  }
  if (!ev.email) return null;
  const [f] = await query<{ modulo: string; id: string }>(`select modulo, id from zoho_fichas where email = $1`, [ev.email]);
  return f ?? null;
}

/** Persona en la que se convirtió un lead (null si no es un lead convertido). */
async function convertidoEn(c: Config, leadId: string): Promise<string | null> {
  if (!/^\d{1,30}$/.test(leadId)) return null;
  try {
    const json = await crm(c, "GET", `Leads/${leadId}?converted=true&fields=${encodeURIComponent("$converted_detail")}`);
    const det = ((json?.data as Record<string, unknown>[] | undefined) ?? [])[0]?.$converted_detail as { contact?: string | null } | undefined;
    return det?.contact ?? null;
  } catch (e) {
    if (e instanceof ErrorZoho && / HTTP (204|400|404) /.test(e.message)) return null;
    throw e;
  }
}

/** Datos con los que se reconoce la fila de un test cuando Zoho le ha cambiado el ID (conversión). */
const HUELLA = ["Fecha_test_evaluacion", "Nota_Intermedia", "Aciertos_Gramatica", "Aciertos_Lectora", "Aciertos_Auditiva"];
export function filaQueCoincide(filas: Record<string, unknown>[], test: Record<string, unknown>): string | null {
  const claves = HUELLA.filter((k) => test[k] !== undefined && test[k] !== null);
  if (!claves.length) return null;
  const iguales = filas.filter((f) => claves.every((k) => String(f[k] ?? "") === String(test[k])));
  return (iguales.find((f) => f.Estado_Correccion !== "Completado y validado") ?? iguales[0])?.id as string ?? null;
}

type Ficha = { modulo: string; id: string };

/**
 * Escribe la fila en Zoho y devuelve la ficha y el ID de la fila.
 * `test`: la fila del test (paso 1) de esta evaluación, para reconocerla o rehacerla si el lead se convirtió.
 */
async function escribir(c: Config, ficha: Ficha, fila: string | null, campos: Record<string, unknown>, test: Record<string, unknown> | null): Promise<{ ficha: Ficha; fila: string | null }> {
  const sf = SUBFORM[ficha.modulo];
  const extra = ficha.modulo === "Contacts" ? ["Alumno"] : [];
  const reg = await leer(c, ficha.modulo, ficha.id, [sf, ...extra]);
  if (!reg) {
    const persona = ficha.modulo === "Leads" ? await convertidoEn(c, ficha.id) : null;
    if (!persona) throw new ErrorZoho(`zoho: la ficha ${ficha.modulo} ${ficha.id} ya no existe`, false);
    const nueva = { modulo: "Contacts", id: persona };
    const filas = ((await leer(c, nueva.modulo, nueva.id, [SUBFORM.Contacts]))?.[SUBFORM.Contacts] as Record<string, unknown>[] | null) ?? [];
    const enPersona = fila && test ? filaQueCoincide(filas, test) : null;
    // Sin su fila (no se encuentra o aún no se había enviado): una fila entera.
    const todo = enPersona ? campos : { ...(test ?? {}), ...campos };
    await query(`update zoho_fichas set modulo = $2, id = $3, updated_at = now() where modulo = 'Leads' and id = $1`, [ficha.id, nueva.modulo, nueva.id]);
    console.log("[zoho] lead convertido: el test va a su Persona", JSON.stringify({ lead: ficha.id, persona, fila: enPersona }));
    return escribir(c, nueva, enPersona, todo, null);
  }
  const antes = ((reg[sf] as { id: string }[] | null) ?? []).map((r) => r.id);
  const valores = await soloValoresValidos(c, sf, campos);
  // Zoho solo cambia las filas que se le mandan (comprobado en el sandbox): una fila nueva va sin id.
  const filas = fila && antes.includes(fila) ? [{ id: fila, ...valores }] : [...antes.map((id) => ({ id })), valores];
  const cambios: Record<string, unknown> = { id: ficha.id, [sf]: filas };
  if (ficha.modulo === "Contacts" && reg.Alumno !== true) cambios.Alumno = true; // campo obligatorio para Carlos V
  const json = await crm(c, "PUT", ficha.modulo, { data: [cambios] });
  const r = (json?.data as { status?: string; code?: string; message?: string }[] | undefined)?.[0];
  if (r?.status !== "success") throw new ErrorZoho(`zoho PUT ${ficha.modulo} (test): ${r?.code ?? "?"} ${r?.message ?? ""}`, false);
  if (fila && antes.includes(fila)) return { ficha, fila };
  const despues = ((await leer(c, ficha.modulo, ficha.id, [sf]))?.[sf] as { id: string }[] | null) ?? [];
  return { ficha, fila: despues.map((x) => x.id).find((id) => !antes.includes(id)) ?? null };
}

let enMarcha = false;

/** Envía a Zoho los tests pendientes (hasta `limite`). Nunca lanza. */
export async function procesarTestsZoho(limite = 20): Promise<{ enviados: number; pendientes: number; fallidos: number }> {
  const cuenta = { enviados: 0, pendientes: 0, fallidos: 0 };
  const c = config();
  if (enMarcha || !c) return cuenta;
  enMarcha = true;
  try {
    const evs = await query<Pendiente>(
      `select id, tipo, nivel, detalle, created_at, email, id_zoho, zoho_modulo, zoho_ficha, zoho_fila, zoho_base, zoho_intentos
       from evaluaciones where zoho_pendiente and zoho_proximo <= now() order by created_at limit $1`,
      [limite]
    );
    for (const ev of evs) {
      try {
        let ficha = await fichaDe(c, ev);
        let fila = ev.zoho_fila;
        let campos: Record<string, unknown>;
        let test: Record<string, unknown> | null = null;
        if (ev.detalle?.fase === "produccion") {
          // Fase 2: completa la fila de su test, si se envió; si no, una fila propia.
          const [base] = ev.zoho_base
            ? await query<Evaluacion & { zoho_modulo: string | null; zoho_ficha: string | null; zoho_fila: string | null; zoho_pendiente: boolean }>(
                `select id, tipo, nivel, detalle, created_at, zoho_modulo, zoho_ficha, zoho_fila, zoho_pendiente from evaluaciones where id = $1`, [ev.zoho_base])
            : [];
          if (base) test = filaDelTest(base);
          if (base?.zoho_pendiente) throw new Esperar("el test de esta fase 2 aún no está en Zoho");
          if (!fila && base?.zoho_fila && base.zoho_modulo && base.zoho_ficha) {
            ficha = { modulo: base.zoho_modulo, id: base.zoho_ficha };
            fila = base.zoho_fila;
          }
          campos = filaDeLaFase2(ev, !!fila);
        } else {
          campos = filaDelTest(ev);
          test = campos;
        }
        if (!ficha) throw new Esperar("todavía no hay ficha en Zoho para este alumno");
        const antes = { ...ficha, fila };
        const r = await escribir(c, ficha, fila, campos, test);
        await query(
          `update evaluaciones set zoho_pendiente = false, zoho_modulo = $2, zoho_ficha = $3, zoho_fila = $4, zoho_intentos = 0, zoho_error = null where id = $1`,
          [ev.id, r.ficha.modulo, r.ficha.id, r.fila]
        );
        // Si cambió de ficha (lead convertido), el test base y lo que lo comparta pasan a la Persona.
        if (antes.id !== r.ficha.id && antes.fila)
          await query(`update evaluaciones set zoho_modulo = $3, zoho_ficha = $4, zoho_fila = $5 where zoho_ficha = $1 and zoho_fila = $2`,
            [antes.id, antes.fila, r.ficha.modulo, r.ficha.id, r.fila]);
        console.log("[zoho] test enviado", JSON.stringify({ evaluacion: ev.id, modulo: r.ficha.modulo, ficha: r.ficha.id, fila: r.fila }));
        cuenta.enviados++;
      } catch (e) {
        const intentos = ev.zoho_intentos + 1;
        const fallido = intentos >= MAX_INTENTOS || (e instanceof ErrorZoho && !e.reintentable);
        await query(
          `update evaluaciones set zoho_intentos = $2, zoho_error = $3, zoho_pendiente = $4, zoho_proximo = now() + make_interval(mins => $5) where id = $1`,
          [ev.id, intentos, String(e instanceof Error ? e.message : e).slice(0, 1000), !fallido, espera(intentos)]
        );
        if (fallido) console.error("[zoho] test no enviado: revisar a mano", JSON.stringify({ evaluacion: ev.id, intentos, error: String(e) }));
        else if (!(e instanceof Esperar)) console.warn("[zoho] test: se reintentará", JSON.stringify({ evaluacion: ev.id, intento: intentos, error: String(e) }));
        cuenta[fallido ? "fallidos" : "pendientes"]++;
      }
    }
  } catch (e) {
    console.error("[zoho] fallo al enviar tests", String(e));
  } finally {
    enMarcha = false;
  }
  return cuenta;
}

/** Aún no se puede enviar (falta la ficha o el test): se reintenta más tarde. */
class Esperar extends Error {}

/** La fase 2 completa el último test de la misma persona (últimos 30 días), si lo hay. */
export async function testBase(email: string | null, idZoho: string | null): Promise<string | null> {
  if (!email && !idZoho) return null;
  const [r] = await query<{ id: string }>(
    `select id from evaluaciones where tipo = 'adaptativo' and ${email ? "lower(email) = $1" : "id_zoho = $1"}
       and created_at > now() - interval '30 days' order by created_at desc limit 1`,
    [email ?? idZoho]
  );
  return r?.id ?? null;
}
