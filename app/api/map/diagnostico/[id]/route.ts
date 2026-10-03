import { NextResponse } from "next/server";
import { query } from "@/lib/pg";
import { mapActivo, estadoExtraccion, targetDe, brecha, borrarEnMap, anotarPurga, MapError } from "@/lib/map";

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
    const delCV = ex.habilidades.filter((h) => h.estado === "tiene");
    const b = await brecha(await targetDe(d.ocupacion), d.job_id, new Set(delCV.map((h) => h.codigo)));
    // Lo que MAP encontró en el CV: primero lo citado y lo de mayor nivel y confianza.
    const NIVEL: Record<string, number> = { alto: 3, medio: 2, bajo: 1 };
    const habilidades = delCV
      .sort((x, y) => Number(y.citada) - Number(x.citada) || (NIVEL[y.nivel] ?? 0) - (NIVEL[x.nivel] ?? 0) || y.confianza - x.confianza)
      .map((h) => h.nombre)
      .slice(0, 15);
    const resumen = { ...b, habilidades };
    await query(`update diagnosticos set estado = 'completed', resumen = $2, updated_at = now() where id = $1`, [d.id, JSON.stringify(resumen)]);
    return NextResponse.json({ estado: "completed", resumen });
  } catch (e) {
    console.error("[map] consulta del diagnóstico", e instanceof MapError ? `${e.status} ${e.detalle}` : String(e));
    return NextResponse.json({ estado: d.estado, resumen: null, aviso: "reintentar" });
  }
}

/**
 * Borra el diagnóstico de nuestra base siempre. En MAP solo se da por borrado si MAP lo
 * confirma; si no, queda en map_purgas y la respuesta lo dice (pendiente: true).
 */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const d = await fila((await params).id);
  if (!d) return NextResponse.json({ ok: true, pendiente: false });
  let confirmado = false;
  if (mapActivo()) confirmado = await borrarEnMap(d.job_id);
  else await anotarPurga(d.job_id, "MAP apagado al borrar");
  if (!confirmado) console.error("[map] borrado no confirmado por MAP; anotado en map_purgas", d.job_id);
  await query(`delete from diagnosticos where id = $1`, [d.id]);
  return NextResponse.json({ ok: true, pendiente: !confirmado });
}
