import { query } from "@/lib/pg";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Salud para el despliegue (boxes-desplegar) y el healthcheck de Docker: la app responde y la base contesta.
export async function GET() {
  try {
    await query("select 1");
    return Response.json({ ok: true });
  } catch (e) {
    console.error("[salud] base de datos", String(e));
    return Response.json({ ok: false }, { status: 503 });
  }
}
