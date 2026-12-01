import { query } from "@/lib/pg";
import { apagado, esCVE, participanteDe, personaActual, prohibido } from "@/lib/grupos/acceso";
import { leerFichero } from "@/lib/grupos/ficheros";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/grupos/documento/<id> — el fichero, solo para CVE o para el propio participante y su familia.
// El profesor ve el estado de cada documento, no el fichero (decisión 5).
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const off = apagado();
  if (off) return off;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return prohibido();
  const [d] = await query(`select participante_id, fichero, mime, nombre_original from g_documentos where id = $1`, [id]);
  if (!d) return prohibido();
  let ok = !!(await esCVE(req));
  if (!ok) {
    const p = await personaActual(req);
    ok = !!p && participanteDe(p) === d.participante_id;
  }
  if (!ok) return prohibido();
  const datos = await leerFichero(d.fichero);
  const nombre = String(d.nombre_original || "documento").replace(/[^\w.\- ]+/g, "_");
  return new Response(new Uint8Array(datos), {
    headers: {
      "Content-Type": d.mime,
      "Content-Disposition": `inline; filename="${nombre}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
