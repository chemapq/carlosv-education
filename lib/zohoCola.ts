// ============================================================
// Cola de reintentos de Zoho (petición de 10/12/2026).
// Si Zoho falla cuando alguien deja sus datos (red, Zoho caído, límite de peticiones, token),
// el envío se guarda en zoho_pendientes y se reintenta con esperas crecientes:
// 1, 5, 15 y 30 minutos, y luego cada hora, hasta 24 intentos (~1 día). Después queda «fallido»
// en la tabla y en el log. Un dato que Zoho rechaza (400) no se reintenta: queda «fallido» al momento.
//
// Orden: si ya hay un envío pendiente para ese email, los datos nuevos se suman a él (los nuevos
// mandan) y no se envían directamente; así un reintento antiguo nunca pisa datos más recientes.
// La tabla lleva datos personales: se borra al enviarse y la purga diaria quita lo que quede
// pasados RETENCION_DIAS (lib/retencion.ts).
// ============================================================

import { query } from "./pg";
import { sincronizarConZoho, zohoActivo, ErrorZoho, type DatosEvaluador } from "./zoho";
import { SEXOS } from "./paises";

type UsuarioContacto = { email: string; name?: string | null; phone?: string | null; profile?: Record<string, unknown> | null };
const texto = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

/** Datos de contacto de un usuario con cuenta, tal como los guarda el registro (profile.lastName, country…). */
export function datosDeUsuario(u: UsuarioContacto): DatosEvaluador {
  const p = u.profile ?? {};
  const fecha = texto(p.birthDate);
  return {
    email: u.email,
    nombre: texto(u.name),
    apellidos: texto(p.lastName),
    telefono: texto(u.phone),
    fecha_nacimiento: fecha && /^\d{4}-\d{2}-\d{2}$/.test(fecha) ? fecha : null,
    sexo: SEXOS.find((s) => s === p.sexo) ?? null,
    pais: texto(p.country),
    nacionalidad: texto(p.originCountry),
  };
}

/** ¿Ha cambiado algún dato que va a Zoho? (guardar el resultado del test u otras cosas del perfil no cuenta). */
export const cambioDeContacto = (antes: UsuarioContacto, despues: UsuarioContacto) =>
  JSON.stringify(datosDeUsuario(antes)) !== JSON.stringify(datosDeUsuario(despues));

const ESPERAS_MIN = [1, 5, 15, 30, 60]; // después, cada 60 minutos
export const MAX_INTENTOS = 24;

export const reintentable = (e: unknown) => (e instanceof ErrorZoho ? e.reintentable : true); // red o timeout: sí
export const espera = (intentos: number) => ESPERAS_MIN[Math.min(intentos - 1, ESPERAS_MIN.length - 1)];
const sinVacios = (d: DatosEvaluador) => Object.fromEntries(Object.entries(d).filter(([, v]) => v !== null && v !== undefined && v !== ""));

/** Guarda (o suma a lo pendiente) un envío para reintentarlo. */
async function encolar(d: DatosEvaluador, error: string, estado: "pendiente" | "fallido", intentos: number) {
  const email = d.email.trim().toLowerCase();
  const datos = JSON.stringify(sinVacios({ ...d, email }));
  if (estado === "fallido") {
    await query(`insert into zoho_pendientes (email, datos, estado, intentos, ultimo_error) values ($1, $2::jsonb, 'fallido', $3, $4)`, [email, datos, intentos, error.slice(0, 1000)]);
    return;
  }
  await query(
    `insert into zoho_pendientes (email, datos, intentos, ultimo_error, proximo) values ($1, $2::jsonb, $3, $4, now() + make_interval(mins => $5))
     on conflict (email) where estado = 'pendiente'
     do update set datos = zoho_pendientes.datos || excluded.datos, ultimo_error = excluded.ultimo_error, updated_at = now()`,
    [email, datos, intentos, error.slice(0, 1000), espera(Math.max(intentos, 1))]
  );
}

/** Para las rutas: nunca lanza ni bloquea la respuesta al alumno. Si Zoho falla, queda en la cola. */
export async function sincronizarConZohoSinFallar(d: DatosEvaluador): Promise<void> {
  if (!zohoActivo()) return;
  const email = d.email.trim().toLowerCase();
  try {
    // Ya hay algo pendiente para este email: se suma ahí para no adelantarse a datos más antiguos.
    if ((await query(`select 1 from zoho_pendientes where email = $1 and estado = 'pendiente'`, [email])).length) {
      await encolar(d, "en cola detrás de un envío pendiente", "pendiente", 0);
      console.log("[zoho] en cola", JSON.stringify({ email }));
      return;
    }
    const r = await sincronizarConZoho(d);
    console.log("[zoho]", JSON.stringify({ email, ...r }));
  } catch (e) {
    const otraVez = reintentable(e);
    console.error(`[zoho] no se pudo sincronizar${otraVez ? ", se reintentará" : " (no se reintenta)"}`, JSON.stringify({ email, error: String(e) }));
    try {
      await encolar(d, String(e), otraVez ? "pendiente" : "fallido", 1);
    } catch (e2) {
      // Último recurso: el log conserva los datos para recuperarlos a mano.
      console.error("[zoho] tampoco se pudo guardar en la cola", JSON.stringify({ datos: d, error: String(e2) }));
    }
  }
}

let enMarcha = false;

/** Reintenta lo que toca ahora (hasta `limite`). Devuelve cuántos se enviaron, siguen pendientes o fallaron. */
export async function procesarPendientes(limite = 20): Promise<{ enviados: number; pendientes: number; fallidos: number }> {
  const cuenta = { enviados: 0, pendientes: 0, fallidos: 0 };
  if (enMarcha || !zohoActivo()) return cuenta;
  enMarcha = true;
  try {
    const filas = await query<{ id: number; email: string; datos: DatosEvaluador; intentos: number }>(
      `select id, email, datos, intentos from zoho_pendientes where estado = 'pendiente' and proximo <= now() order by id limit $1`,
      [limite]
    );
    for (const f of filas) {
      try {
        const r = await sincronizarConZoho(f.datos);
        await query(`delete from zoho_pendientes where id = $1`, [f.id]); // enviado: no se guardan más datos personales
        console.log("[zoho] reintento correcto", JSON.stringify({ email: f.email, intento: f.intentos + 1, ...r }));
        cuenta.enviados++;
      } catch (e) {
        const intentos = f.intentos + 1;
        const fallido = !reintentable(e) || intentos >= MAX_INTENTOS;
        await query(
          `update zoho_pendientes set intentos = $2, ultimo_error = $3, estado = $4, proximo = now() + make_interval(mins => $5), updated_at = now() where id = $1`,
          [f.id, intentos, String(e).slice(0, 1000), fallido ? "fallido" : "pendiente", espera(intentos)]
        );
        if (fallido) console.error("[zoho] envío abandonado: revisar a mano", JSON.stringify({ id: f.id, email: f.email, intentos, error: String(e) }));
        else console.warn("[zoho] reintento fallido", JSON.stringify({ email: f.email, intento: intentos, error: String(e) }));
        cuenta[fallido ? "fallidos" : "pendientes"]++;
      }
    }
  } finally {
    enMarcha = false;
  }
  return cuenta;
}

let programada = false;
/** Revisa la cola cada minuto (un solo proceso por contenedor). */
export function programarReintentosZoho() {
  if (programada || !zohoActivo()) return;
  programada = true;
  const ejecutar = () =>
    procesarPendientes()
      .then(() => import("./zohoTest").then((m) => m.procesarTestsZoho())) // resultados del test (después de los datos)
      .catch((e) => console.error("[zoho] fallo al procesar la cola", String(e)));
  setInterval(ejecutar, 60_000).unref?.();
}
