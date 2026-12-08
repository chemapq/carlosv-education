import { autorizado, noAutorizado, leerDesde, paginacion } from "@/lib/api-v1";
import { apagado } from "@/lib/grupos/acceso";
import { listarParticipantesZoho } from "@/lib/grupos/api-zoho";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/v1/grupos/participantes?desde=ISO&programa=<id o ID de Zoho>&limite=100&pagina=1
// Participantes (los leads del gestor) nuevos o con cambios: alta, baja, cuenta, documentos, pagos o salud.
export async function GET(req: Request) {
  if (!autorizado(req)) return noAutorizado();
  const off = apagado();
  if (off) return off;
  const url = new URL(req.url);
  const desde = leerDesde(url);
  if (desde === "invalida") return Response.json({ error: "desde_invalida" }, { status: 400 });
  const programa = url.searchParams.get("programa")?.trim().slice(0, 64) || null;
  const { limite, offset, pagina } = paginacion(url);
  const datos = await listarParticipantesZoho(desde, programa, limite, offset);
  return Response.json({ datos, pagina, limite, hay_mas: datos.length === limite });
}
