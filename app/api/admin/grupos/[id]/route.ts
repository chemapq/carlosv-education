import { NextResponse } from "next/server";
import { apagado, esCVE, prohibido } from "@/lib/grupos/acceso";
import {
  actualizarPrograma, agendaDe, anadirAgenda, anadirPersona, anadirPlazo, anadirRequisito, avisosDe, bajaPersona, borrarDe,
  crearAviso, estadoParticipantes, leerLineas, pagoManual, personasDe, plazosDe, programa, purgarPrograma, regenerarEnlace,
  renovarClave, requisitosDe, revisarDocumento, saludDelGrupo, type Rol,
} from "@/lib/grupos/datos";
import { altaStaff } from "@/lib/grupos/cuentas";
import { estadoZohoPrograma } from "@/lib/grupos/zoho";
import { borrarFicherosDe } from "@/lib/grupos/ficheros";
import { query } from "@/lib/pg";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };
const enlace = (req: Request, token: string) => `${process.env.URL_PUBLICA || new URL(req.url).origin}/grupos/entrar/${token}`;

// GET /api/admin/grupos/<id> — todo lo del programa para CVE.
export async function GET(req: Request, { params }: Ctx) {
  const off = apagado();
  if (off) return off;
  if (!(await esCVE(req))) return prohibido();
  const { id } = await params;
  const p = await programa(id);
  if (!p) return NextResponse.json({ error: "no_existe" }, { status: 404 });
  const documentos = await query(
    `select d.id, d.participante_id, d.requisito_id, d.estado, d.nota, d.nombre_original, d.mime, d.bytes, d.created_at
     from g_documentos d join g_personas x on x.id = d.participante_id where x.programa_id = $1 order by d.created_at desc`,
    [id]
  );
  return NextResponse.json({
    programa: p,
    requisitos: await requisitosDe(id),
    plazos: await plazosDe(id),
    personas: await personasDe(id),
    estado: await estadoParticipantes(id),
    documentos,
    salud: await saludDelGrupo(id),
    agenda: await agendaDe(id, false),
    avisos: await avisosDe(id),
    zoho: await estadoZohoPrograma(id),
  });
}

// PATCH /api/admin/grupos/<id> — datos del programa (nombre, fechas, textos, publicar, estado…).
export async function PATCH(req: Request, { params }: Ctx) {
  const off = apagado();
  if (off) return off;
  if (!(await esCVE(req))) return prohibido();
  const { id } = await params;
  const p = await actualizarPrograma(id, await req.json().catch(() => ({})));
  return p ? NextResponse.json({ programa: p }) : NextResponse.json({ error: "no_existe" }, { status: 404 });
}

// POST /api/admin/grupos/<id> {accion, ...} — altas, enlaces, requisitos, plazos, validaciones, agenda, avisos, purga.
export async function POST(req: Request, { params }: Ctx) {
  const off = apagado();
  if (off) return off;
  const cve = await esCVE(req);
  if (!cve) return prohibido();
  const { id } = await params;
  if (!(await programa(id))) return NextResponse.json({ error: "no_existe" }, { status: 404 });
  const b = await req.json().catch(() => ({}));
  const autor = `CVE · ${cve.name || cve.email}`;
  try {
    switch (b.accion) {
      case "requisito":
        return NextResponse.json({ requisito: await anadirRequisito(id, b) });
      case "plazo":
        return NextResponse.json({ plazo: await anadirPlazo(id, b) });
      case "agenda":
        return NextResponse.json({ agenda: await anadirAgenda(id, b) });
      case "aviso":
        return NextResponse.json({ aviso: await crearAviso(id, autor, b.texto, b.para) });
      case "borrar": {
        const tabla = ({ requisito: "g_requisitos", plazo: "g_plazos", agenda: "g_agenda", aviso: "g_avisos" } as const)[b.tipo as "requisito"];
        if (!tabla) return NextResponse.json({ error: "tipo" }, { status: 400 });
        await borrarDe(tabla, id, Number(b.id));
        return NextResponse.json({ ok: true });
      }
      case "persona": {
        const r = await anadirPersona(id, { rol: b.rol as Rol, nombre: b.nombre, email: b.email, menor: !!b.menor });
        return NextResponse.json({
          enlaces: [{ nombre: r.persona.nombre, rol: r.persona.rol, url: enlace(req, r.token) }, ...(r.familia ? [{ nombre: r.familia.persona.nombre, rol: "familia", url: enlace(req, r.familia.token) }] : [])],
        });
      }
      case "cuenta": // profesor o directivo con cuenta y contraseña provisional
        return NextResponse.json(await altaStaff(id, b));
      case "clave_alta":
        return NextResponse.json({ clave_alta: await renovarClave(id) });
      case "alta_masiva": {
        const enlaces: { nombre: string; rol: string; url: string }[] = [];
        for (const l of leerLineas(String(b.texto ?? ""))) {
          const r = await anadirPersona(id, { rol: "participante", ...l });
          enlaces.push({ nombre: r.persona.nombre, rol: "participante", url: enlace(req, r.token) });
          if (r.familia) enlaces.push({ nombre: r.familia.persona.nombre, rol: "familia", url: enlace(req, r.familia.token) });
        }
        return NextResponse.json({ enlaces });
      }
      case "enlace": {
        const token = await regenerarEnlace(id, String(b.persona));
        return token ? NextResponse.json({ url: enlace(req, token) }) : NextResponse.json({ error: "no_existe" }, { status: 404 });
      }
      case "baja":
        await bajaPersona(id, String(b.persona));
        return NextResponse.json({ ok: true });
      case "documento": {
        const ok = await revisarDocumento(id, String(b.documento), b.estado === "rechazado" ? "rechazado" : "validado", b.nota ?? null, autor);
        return ok ? NextResponse.json({ ok }) : NextResponse.json({ error: "no_existe" }, { status: 404 });
      }
      case "pago_manual":
        await pagoManual(id, String(b.participante), Number(b.plazo), Number(b.importe), b.nota ?? null, autor);
        return NextResponse.json({ ok: true });
      case "purgar": {
        const ok = await purgarPrograma(id);
        if (ok) await borrarFicherosDe(id);
        return ok ? NextResponse.json({ ok }) : NextResponse.json({ error: "solo_archivados" }, { status: 400 });
      }
      default:
        return NextResponse.json({ error: "accion" }, { status: 400 });
    }
  } catch (e) {
    return NextResponse.json({ error: String((e as Error).message) }, { status: 400 });
  }
}
