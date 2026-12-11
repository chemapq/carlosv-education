// Conservación de datos personales de la entrada B (quien deja sus datos en la web sin cuenta).
// Acordado con Valle (20/10): como mucho RETENCION_DIAS (30 por defecto) desde que los dejó; Zoho
// los importa mucho antes. Pasado ese plazo se borra el lead y el resultado se queda sin email.
// Las cuentas (users) no se tocan: su titular decide. Las copias de seguridad caducan a los 14 días.
import { query } from "./pg";
import { purgarAudios } from "./audios";

export const retencionDias = () => Math.max(1, Number(process.env.RETENCION_DIAS) || 30);

export async function purgarDatosPersonales(dias = retencionDias()) {
  const limite = `${dias} days`;
  const sinCuenta = `lower(email) not in (select lower(email) from users)`;
  const leads = await query(`delete from leads where ts < now() - $1::interval returning id`, [limite]);
  const evaluaciones = await query(
    `update evaluaciones set email = null where email is not null and created_at < now() - $1::interval and ${sinCuenta} returning id`,
    [limite]
  );
  const intentos = await query(
    `update adaptive_runs set email = null where email is not null and created_at < now() - $1::interval and ${sinCuenta} returning id`,
    [limite]
  );
  const pagos = await query(
    `update pagos set email = null where email is not null and created_at < now() - $1::interval and ${sinCuenta} returning id`,
    [limite]
  );
  const soporte = await query(`update soporte set email = null where email is not null and created_at < now() - $1::interval returning id`, [limite]);
  // Envíos a Zoho que no llegaron a salir (lib/zohoCola.ts): llevan datos personales.
  const zoho = await query(`delete from zoho_pendientes where created_at < now() - $1::interval returning id`, [limite]);
  const audios = await purgarAudios();
  return { leads: leads.length, evaluaciones: evaluaciones.length, intentos: intentos.length, pagos: pagos.length, soporte: soporte.length, zoho: zoho.length, audios };
}

let programada = false;
/** Una vez al arrancar y luego cada 24 h (un solo proceso por contenedor). */
export function programarPurga() {
  if (programada) return;
  programada = true;
  const ejecutar = () =>
    purgarDatosPersonales()
      .then((r) => console.log("[retencion] datos personales purgados", JSON.stringify({ dias: retencionDias(), ...r })))
      .catch((e) => console.error("[retencion] fallo en la purga", String(e)));
  setTimeout(ejecutar, 60_000).unref?.();
  setInterval(ejecutar, 24 * 3600_000).unref?.();
}
