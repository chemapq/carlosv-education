// ============================================================
// Lo que el alumno ya contestó en el test sobre grupo o agencia, guardado en su navegador.
// Petición de Carlos V (16/12/2026): quien entra con el enlace de un grupo no vuelve a ver la pregunta
// «¿vienes con una agencia o grupo?» ni puede llegar a la recomendación de cursos con precio.
// Solo en el navegador (cliente). El servidor lo contrasta además con crm_canal (B2B) por email.
// ============================================================

const GRUPO = "cve_grupo";
const AGENCIA = "cve_from_agency";

const leer = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const escribir = (k: string, v: string | null) => {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {}
};

/** Código o ID de presupuesto del enlace de grupo con el que entró (se mantiene si vuelve sin el enlace). */
export const grupoGuardado = () => leer(GRUPO);
export const guardarGrupo = (codigo: string | null) => escribir(GRUPO, codigo);

/** Respuesta a «¿vienes con una agencia o grupo?» (con enlace de grupo, siempre true). */
export function agenciaGuardada(): boolean | null {
  if (grupoGuardado()) return true;
  const v = leer(AGENCIA);
  return v === "true" ? true : v === "false" ? false : null;
}
export const guardarAgencia = (v: boolean | null) => escribir(AGENCIA, v === null ? null : String(v));

/** Email que dejó en el test sin cuenta (cve_person), para contrastarlo con Zoho. */
export function emailDelTest(): string | null {
  try {
    const p = JSON.parse(leer("cve_person") ?? "null");
    return typeof p?.email === "string" && p.email.trim() ? p.email.trim() : null;
  } catch {
    return null;
  }
}
