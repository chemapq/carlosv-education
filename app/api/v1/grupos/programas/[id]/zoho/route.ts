import { autorizado, noAutorizado } from "@/lib/api-v1";
import { apagado } from "@/lib/grupos/acceso";
import { vincularProgramaZoho } from "@/lib/grupos/api-zoho";

export const runtime = "nodejs";

// PUT /api/v1/grupos/programas/{id}/zoho  { "id_zoho": "..." } — Zoho guarda el ID de su ficha en el programa
// (null lo quita). Después, ?programa=<id_zoho> filtra los participantes por ese ID.
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!autorizado(req)) return noAutorizado();
  const off = apagado();
  if (off) return off;
  const b = await req.json().catch(() => null);
  if (!b || !("id_zoho" in b)) return Response.json({ error: "falta_id_zoho" }, { status: 400 });
  const idZoho = typeof b.id_zoho === "string" && b.id_zoho.trim() ? b.id_zoho.trim() : null;
  if (idZoho && !/^[A-Za-z0-9_.-]{1,64}$/.test(idZoho)) return Response.json({ error: "id_zoho_invalido" }, { status: 400 });
  const r = await vincularProgramaZoho((await params).id, idZoho);
  return r ? Response.json(r) : Response.json({ error: "no_existe" }, { status: 404 });
}
