import { autorizado, noAutorizado, marcarCanal } from "@/lib/api-v1";

export const runtime = "nodejs";

// PUT /api/v1/alumnos/{email}/canal  { "canal": "B2B"|"B2C", "id_presupuesto_grupo": "..." }
// Zoho marca a la persona como B2B (viene con un grupo): la web deja de ofrecerle cursos y pagos.
// Vale aunque la persona aún no haya usado el evaluador.
export async function PUT(req: Request, { params }: { params: Promise<{ email: string }> }) {
  if (!autorizado(req)) return noAutorizado();
  const email = decodeURIComponent((await params).email).trim().toLowerCase();
  const b = await req.json().catch(() => ({}));
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return Response.json({ error: "email_invalido" }, { status: 400 });
  if (b.canal !== "B2B" && b.canal !== "B2C") return Response.json({ error: "canal_invalido", valores: ["B2B", "B2C"] }, { status: 400 });
  const id = typeof b.id_presupuesto_grupo === "string" && b.id_presupuesto_grupo.trim() ? b.id_presupuesto_grupo.trim().slice(0, 100) : null;
  return Response.json(await marcarCanal(email, b.canal, id));
}
