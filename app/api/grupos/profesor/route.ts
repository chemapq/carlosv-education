import { NextResponse } from "next/server";
import { apagado, personaActual, prohibido } from "@/lib/grupos/acceso";
import { altasAbiertas, anadirPersona, bajaPersona, crearAviso, programa } from "@/lib/grupos/datos";
import { query } from "@/lib/pg";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const enlace = (req: Request, token: string) => `${process.env.URL_PUBLICA || new URL(req.url).origin}/grupos/entrar/${token}`;

// POST /api/grupos/profesor {accion: aviso|alta|baja, ...} — lo que puede hacer el profesor responsable.
// Altas y bajas solo hasta la fecha de cierre del programa (decisión 2). El directivo solo consulta.
export async function POST(req: Request) {
  const off = apagado();
  if (off) return off;
  const p = await personaActual(req);
  if (!p || p.rol !== "profesor") return prohibido();
  const b = await req.json().catch(() => ({}));
  try {
    if (b.accion === "aviso") {
      return NextResponse.json({ aviso: await crearAviso(p.programa_id, `${p.nombre} (profesor)`, b.texto, "participantes") });
    }
    const prog = (await programa(p.programa_id))!;
    if (!altasAbiertas(prog)) return NextResponse.json({ error: "altas_cerradas" }, { status: 400 });
    if (b.accion === "alta") {
      const r = await anadirPersona(p.programa_id, { rol: "participante", nombre: b.nombre, email: b.email, menor: !!b.menor });
      return NextResponse.json({
        enlaces: [{ nombre: r.persona.nombre, rol: "participante", url: enlace(req, r.token) }, ...(r.familia ? [{ nombre: r.familia.persona.nombre, rol: "familia", url: enlace(req, r.familia.token) }] : [])],
      });
    }
    if (b.accion === "baja") {
      const [x] = await query(`select id from g_personas where id = $1 and programa_id = $2 and rol = 'participante'`, [String(b.persona), p.programa_id]);
      if (!x) return prohibido();
      await bajaPersona(p.programa_id, x.id);
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "accion" }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: String((e as Error).message) }, { status: 400 });
  }
}
