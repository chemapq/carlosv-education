// Edad mínima para registrarse uno mismo por la web. En España, por debajo de 14 años el
// consentimiento lo dan los padres (LOPDGDD, art. 7): los menores hacen el test con el enlace de su
// colegio o agencia. Con el del grupo (?grupo=) sí se recogen y se envían a Zoho sus datos, porque el
// colegio tiene el consentimiento de las familias (23/12/2026). Por libre, no; tampoco crean cuenta.
export const EDAD_MINIMA = 14;

/** Años cumplidos a partir de "AAAA-MM-DD"; null si la fecha no es válida o es futura. */
export function edad(fecha: string | undefined | null, hoy = new Date()): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha ?? "");
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const nac = new Date(Date.UTC(y, mo - 1, d));
  if (nac.getUTCMonth() !== mo - 1 || nac.getTime() > hoy.getTime()) return null;
  let a = hoy.getUTCFullYear() - y;
  if (hoy.getUTCMonth() + 1 < mo || (hoy.getUTCMonth() + 1 === mo && hoy.getUTCDate() < d)) a--;
  return a;
}

/** true si la fecha es válida y la persona tiene menos de EDAD_MINIMA años. */
export const esMenor = (fecha: string | undefined | null) => {
  const a = edad(fecha);
  return a !== null && a < EDAD_MINIMA;
};
