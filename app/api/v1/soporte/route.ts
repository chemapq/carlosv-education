import { autorizado, noAutorizado, leerDesde, paginacion } from "@/lib/api-v1";
import { query } from "@/lib/pg";

export const runtime = "nodejs";

// GET /api/v1/soporte?desde=ISO — incidencias técnicas del botón de soporte, en orden, para sistemas.
export async function GET(req: Request) {
  if (!autorizado(req)) return noAutorizado();
  const url = new URL(req.url);
  const desde = leerDesde(url);
  if (desde === "invalida") return Response.json({ error: "desde_invalida" }, { status: 400 });
  const { limite, offset, pagina } = paginacion(url);
  const rows = await query(
    `select id, email, id_zoho, mensaje, pagina, navegador, created_at from soporte
     where $1::timestamptz is null or created_at >= $1 order by created_at, id limit $2 offset $3`,
    [desde, limite, offset]
  );
  const datos = rows.map((r) => ({ ...r, created_at: undefined, creado: new Date(r.created_at).toISOString() }));
  return Response.json({ datos, pagina, limite, hay_mas: datos.length === limite });
}
