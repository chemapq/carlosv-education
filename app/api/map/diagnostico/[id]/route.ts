import { NextResponse } from "next/server";
import { query } from "@/lib/pg";
import { mapActivo, estadoExtraccion, targetDe, brecha, borrarEnMap, MapError } from "@/lib/map";

export const runtime = "nodejs";
export const maxDuration = 60;

type Fila = { id: string; ocupacion: string; job_id: number; estado: string; resumen: unknown };
const UUID = /^[0-9a-f-]{36}$/i;

async function fila(id: string) {
  if (!UUID.test(id)) return null;
  const [d] = await query<Fila>(`select id, ocupacion, job_id, estado, resumen from diagnosticos where id = $1`, [id]);
  return d ?? null;
}

/** Estado del diagnóstico. Mientras MAP extrae, cada consulta le pregunta; al terminar se calcula la brecha una vez. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const d = await fila((await params).id);
  if (!d) return NextResponse.json({ error: "no_existe" }, { status: 404 });
  if (d.estado === "completed" || d.estado === "failed" || !mapActivo()) return NextResponse.json({ estado: d.estado, resumen: d.resumen });
  try {
    const ex = await estadoExtraccion(d.job_id);
    if (ex.estado !== "completed") {
      if (ex.estado !== d.estado) await query(`update diagnosticos set estado = $2, updated_at = now() where id = $1`, [d.id, ex.estado]);
      return NextResponse.json({ estado: ex.estado, resumen: null });
    }
    const b = await brecha(await targetDe(d.ocupacion), d.job_id);
    const habilidades = ex.habilidades.filter((h) => h.estado === "tiene" && h.citada).map((h) => h.nombre).slice(0, 15);
    const resumen = { ...b, habilidades };
    await query(`update diagnosticos set estado = 'completed', resumen = $2, updated_at = now() where id = $1`, [d.id, JSON.stringify(resumen)]);
    return NextResponse.json({ estado: "completed", resumen });
  } catch (e) {
    console.error("[map] consulta del diagnóstico", e instanceof MapError ? `${e.status} ${e.detalle}` : String(e));
    return NextResponse.json({ estado: d.estado, resumen: null, aviso: "reintentar" });
  }
}

/** Borra el diagnóstico aquí y en MAP (lo pide la persona desde la pantalla del resultado). */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const d = await fila((await params).id);
  if (!d) return NextResponse.json({ ok: true });
  try {
    if (mapActivo()) await borrarEnMap(d.job_id);
  } catch (e) {
    console.error("[map] borrado en MAP", String(e));
    return NextResponse.json({ error: "map" }, { status: 502 });
  }
  await query(`delete from diagnosticos where id = $1`, [d.id]);
  return NextResponse.json({ ok: true });
}
