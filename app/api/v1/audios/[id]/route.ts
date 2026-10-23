import { autorizado, noAutorizado } from "@/lib/api-v1";
import { borrarAudio, leerAudio } from "@/lib/audios";

export const runtime = "nodejs";

const idValido = (id: string) => /^[0-9a-f-]{36}$/.test(id);

// GET /api/v1/audios/{id} — el fichero de audio, con un nombre que identifica alumno y evaluación.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!autorizado(req)) return noAutorizado();
  const { id } = await params;
  if (!idValido(id)) return Response.json({ error: "id_invalido" }, { status: 400 });
  const a = await leerAudio(id);
  if (!a) return Response.json({ error: "not_found" }, { status: 404 });
  return new Response(new Uint8Array(a.datos), {
    headers: { "Content-Type": a.mime, "Content-Disposition": `attachment; filename="${a.nombre}"`, "Cache-Control": "no-store" },
  });
}

// DELETE /api/v1/audios/{id} — Zoho confirma que ya lo tiene: se borra del servidor.
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!autorizado(req)) return noAutorizado();
  const { id } = await params;
  if (!idValido(id)) return Response.json({ error: "id_invalido" }, { status: 400 });
  return (await borrarAudio(id)) ? Response.json({ ok: true, borrado: id }) : Response.json({ error: "not_found" }, { status: 404 });
}
