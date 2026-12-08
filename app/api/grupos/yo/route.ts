import { NextResponse } from "next/server";
import { apagado, elegirPersona, participanteDe, personaActual, personasDeSesion, quitarCookie } from "@/lib/grupos/acceso";
import {
  agendaDe, altasAbiertas, avisosDe, documentosDe, estadoParticipantes, pagadoPorPlazo, plazosDe, programa, requisitosDe, saludDe, saludDelGrupo,
} from "@/lib/grupos/datos";
import { paypalConfigurado } from "@/lib/paypal";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/grupos/yo {persona} — con una cuenta de varias personas (dos viajes, dos hijos), cuál se ve.
export async function POST(req: Request) {
  const off = apagado();
  if (off) return off;
  const { persona } = await req.json().catch(() => ({}));
  if (!(await personasDeSesion(req)).some((x) => x.id === persona)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const res = NextResponse.json({ ok: true });
  elegirPersona(res, persona);
  return res;
}

// GET /api/grupos/yo — el panel de quien entró (con su cuenta o su enlace), según su rol.
export async function GET(req: Request) {
  const off = apagado();
  if (off) return off;
  const p = await personaActual(req);
  if (!p) return NextResponse.json({ persona: null });
  const cuentas = (await personasDeSesion(req)).map((x) => ({ id: x.id, rol: x.rol, nombre: x.nombre, programa: x.programa_nombre }));
  const prog = (await programa(p.programa_id))!;
  const general = {
    nombre: prog.nombre,
    colegio: prog.colegio,
    destino: prog.destino,
    fecha_inicio: prog.fecha_inicio,
    fecha_fin: prog.fecha_fin,
    descripcion: prog.descripcion,
    recomendaciones: prog.recomendaciones,
    alojamiento: prog.info_publicada ? prog.alojamiento : null,
    altas_abiertas: altasAbiertas(prog),
    cierre_altas: prog.cierre_altas,
  };
  const comun = { persona: { id: p.id, rol: p.rol, nombre: p.nombre }, con_cuenta: !!p.user_id, cuentas, programa: general, agenda: await agendaDe(p.programa_id, true) };

  if (p.rol === "profesor" || p.rol === "directivo") {
    return NextResponse.json({
      ...comun,
      avisos: await avisosDe(p.programa_id, "profesores"),
      participantes: await estadoParticipantes(p.programa_id),
      salud: await saludDelGrupo(p.programa_id), // decisión 5: solo lo consentido y solo lo útil en el viaje
      requisitos: await requisitosDe(p.programa_id),
      plazos: await plazosDe(p.programa_id),
      puede_editar: p.rol === "profesor",
    });
  }

  const part = participanteDe(p);
  if (!part) return NextResponse.json({ persona: null });
  const [estado] = await estadoParticipantes(p.programa_id, part);
  if (!estado) {
    const res = NextResponse.json({ persona: null });
    quitarCookie(res);
    return res;
  }
  const pagado = await pagadoPorPlazo(part);
  return NextResponse.json({
    ...comun,
    avisos: await avisosDe(p.programa_id, "participantes"),
    participante: { id: estado.id, nombre: estado.nombre, menor: estado.menor },
    estado,
    requisitos: await requisitosDe(p.programa_id),
    documentos: await documentosDe(part),
    plazos: (await plazosDe(p.programa_id)).map((pl) => ({ ...pl, pagado: pagado[pl.id] ?? 0 })),
    // Datos de salud de un menor: los rellena su familia (anexo de salud, consentimiento de los padres).
    salud: await saludDe(part),
    salud_editable: p.rol === "familia" || !estado.menor,
    pago_online: paypalConfigurado(),
  });
}
