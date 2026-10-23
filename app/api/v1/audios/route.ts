import { autorizado, noAutorizado, leerDesde, paginacion } from "@/lib/api-v1";
import { listarAudios } from "@/lib/audios";

export const runtime = "nodejs";

// GET /api/v1/audios?desde=ISO&ref=<ID de Zoho o email> — grabaciones pendientes de descargar, en orden.
// Zoho descarga cada una en `url` y confirma con DELETE /api/v1/audios/{id}; sin confirmar se borran a los 7 días.
export async function GET(req: Request) {
  if (!autorizado(req)) return noAutorizado();
  const url = new URL(req.url);
  const desde = leerDesde(url);
  if (desde === "invalida") return Response.json({ error: "desde_invalida" }, { status: 400 });
  const ref = url.searchParams.get("ref")?.trim().slice(0, 200) || null;
  const { limite, offset, pagina } = paginacion(url);
  const datos = await listarAudios(desde, ref, limite, offset);
  return Response.json({ datos, pagina, limite, hay_mas: datos.length === limite });
}
