import { autorizado, noAutorizado, leerDesde, paginacion, listarAlumnos } from "@/lib/api-v1";

export const runtime = "nodejs";

// GET /api/v1/alumnos?desde=ISO&limite=100&pagina=1 — alumnos nuevos o con cambios desde la fecha.
export async function GET(req: Request) {
  if (!autorizado(req)) return noAutorizado();
  const url = new URL(req.url);
  const desde = leerDesde(url);
  if (desde === "invalida") return Response.json({ error: "desde_invalida" }, { status: 400 });
  const { limite, offset, pagina } = paginacion(url);
  const datos = await listarAlumnos(desde, limite, offset);
  return Response.json({ datos, pagina, limite, hay_mas: datos.length === limite });
}
