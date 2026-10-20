import { autorizado, noAutorizado, resultadosPorIdZoho } from "@/lib/api-v1";
import { idZohoValido } from "@/lib/db";

export const runtime = "nodejs";

// GET /api/v1/resultados/{id} — entrada A: resultados del alumno que llegó con el enlace ?id=<ID de Zoho>.
// El primero es el más reciente. Cada uno trae nivel, tipo, fecha y el detalle con destrezas y respuestas.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!autorizado(req)) return noAutorizado();
  const id = decodeURIComponent((await params).id);
  if (!idZohoValido(id)) return Response.json({ error: "id_invalido" }, { status: 400 });
  const resultados = await resultadosPorIdZoho(id);
  return resultados.length ? Response.json({ id_zoho: id, resultados }) : Response.json({ error: "not_found" }, { status: 404 });
}
