import { autorizado, noAutorizado, verAlumno } from "@/lib/api-v1";

export const runtime = "nodejs";

// GET /api/v1/alumnos/{email} — ficha del alumno con todo su histórico de niveles.
export async function GET(req: Request, { params }: { params: Promise<{ email: string }> }) {
  if (!autorizado(req)) return noAutorizado();
  const a = await verAlumno(decodeURIComponent((await params).email));
  return a ? Response.json(a) : Response.json({ error: "not_found" }, { status: 404 });
}
