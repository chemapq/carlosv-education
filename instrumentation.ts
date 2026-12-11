// Arranque del servidor (Next.js): programa la purga diaria de datos personales (lib/retencion.ts)
// y los envíos a Zoho: reintentos del evaluador (lib/zohoCola.ts) y cola del gestor de grupos (lib/grupos/zoho.ts).
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { programarPurga } = await import("./lib/retencion");
  programarPurga();
  const { programarReintentosZoho } = await import("./lib/zohoCola");
  programarReintentosZoho();
  const { programarColaGrupos } = await import("./lib/grupos/zoho");
  programarColaGrupos();
}
