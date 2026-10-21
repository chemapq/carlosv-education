import { autorizado, noAutorizado, leerDesde, paginacion } from "@/lib/api-v1";
import { listarPagos } from "@/lib/paypal";

export const runtime = "nodejs";

// GET /api/v1/pagos?desde=ISO&ref=<ID de Zoho o email>&limite=100&pagina=1 — pagos cobrados, en orden de cobro.
export async function GET(req: Request) {
  if (!autorizado(req)) return noAutorizado();
  const url = new URL(req.url);
  const desde = leerDesde(url);
  if (desde === "invalida") return Response.json({ error: "desde_invalida" }, { status: 400 });
  const ref = url.searchParams.get("ref")?.trim().slice(0, 200) || null;
  const { limite, offset, pagina } = paginacion(url);
  const datos = await listarPagos(desde, ref, limite, offset);
  return Response.json({ datos, pagina, limite, hay_mas: datos.length === limite });
}
