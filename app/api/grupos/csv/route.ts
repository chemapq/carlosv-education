import { apagado, esCVE, personaActual, prohibido } from "@/lib/grupos/acceso";
import { csvPrograma, programa } from "@/lib/grupos/datos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/grupos/csv[?programa=<id> para CVE] — estado del grupo en CSV (sin datos de salud).
export async function GET(req: Request) {
  const off = apagado();
  if (off) return off;
  let pid: string | null = null;
  const p = await personaActual(req);
  if (p && (p.rol === "profesor" || p.rol === "directivo")) pid = p.programa_id;
  else if (await esCVE(req)) pid = new URL(req.url).searchParams.get("programa");
  const prog = pid ? await programa(pid) : null;
  if (!prog) return prohibido();
  const nombre = prog.codigo.replace(/[^\w-]+/g, "_");
  return new Response(await csvPrograma(prog.id), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="grupo-${nombre}.csv"`, "Cache-Control": "no-store" },
  });
}
