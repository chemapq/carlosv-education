// Arranque del servidor (Next.js): programa la purga diaria de datos personales (lib/retencion.ts).
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { programarPurga } = await import("./lib/retencion");
  programarPurga();
}
