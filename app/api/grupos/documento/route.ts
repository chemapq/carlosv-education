import { NextResponse } from "next/server";
import { query } from "@/lib/pg";
import { apagado, participanteDe, personaActual, prohibido } from "@/lib/grupos/acceso";
import { registrarDocumento } from "@/lib/grupos/datos";
import { guardarFichero, MAX_BYTES, tipoReal } from "@/lib/grupos/ficheros";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/grupos/documento (multipart: requisito, fichero) — el participante o su familia sube un documento.
export async function POST(req: Request) {
  const off = apagado();
  if (off) return off;
  const p = await personaActual(req);
  const part = p ? participanteDe(p) : null;
  if (!p || !part) return prohibido();
  const f = await req.formData().catch(() => null);
  const fichero = f?.get("fichero");
  const requisito = Number(f?.get("requisito"));
  const [req0] = await query(`select id from g_requisitos where id = $1 and programa_id = $2`, [requisito, p.programa_id]);
  if (!req0) return NextResponse.json({ error: "requisito" }, { status: 400 });
  if (!(fichero instanceof Blob) || !fichero.size) return NextResponse.json({ error: "fichero" }, { status: 400 });
  if (fichero.size > MAX_BYTES) return NextResponse.json({ error: "tamano" }, { status: 400 });
  const datos = Buffer.from(await fichero.arrayBuffer());
  const mime = tipoReal(datos);
  if (!mime) return NextResponse.json({ error: "formato" }, { status: 400 });
  const rel = await guardarFichero(p.programa_id, datos, mime);
  const doc = await registrarDocumento({
    participante_id: part,
    requisito_id: requisito,
    fichero: rel,
    nombre: (fichero as File).name || "documento",
    mime,
    bytes: datos.length,
    subido_por: p.id,
  });
  return NextResponse.json({ documento: doc });
}
