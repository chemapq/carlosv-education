import { autorizado, noAutorizado, leerDesde, paginacion } from "@/lib/api-v1";
import { apagado } from "@/lib/grupos/acceso";
import { listarProgramasZoho } from "@/lib/grupos/api-zoho";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/v1/grupos/programas?desde=ISO&limite=100&pagina=1 — programas (viajes) nuevos o con cambios.
export async function GET(req: Request) {
  if (!autorizado(req)) return noAutorizado();
  const off = apagado();
  if (off) return off;
  const url = new URL(req.url);
  const desde = leerDesde(url);
  if (desde === "invalida") return Response.json({ error: "desde_invalida" }, { status: 400 });
  const { limite, offset, pagina } = paginacion(url);
  const datos = await listarProgramasZoho(desde, limite, offset, process.env.URL_PUBLICA || url.origin);
  return Response.json({ datos, pagina, limite, hay_mas: datos.length === limite });
}
