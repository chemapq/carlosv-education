import { NextResponse, after } from "next/server";
import { query } from "@/lib/pg";
import { currentUser } from "@/lib/auth";
import { idZohoValido, nivelMcer, updateUser } from "@/lib/db";
import { TAREAS_ESCRITAS, TAREAS_ORALES } from "@/lib/bancoCV";
import { corregirEscrita, corregirOral, mediaRubricas, oralComoEscrita } from "@/lib/correccion";
import { nivelFinal, type Rubrica } from "@/lib/nivelFinal";
import { vincularAudios } from "@/lib/audios";
import { procesarTestsZoho, testBase } from "@/lib/zohoTest";
import type { Cefr } from "@/lib/questions";

export const runtime = "nodejs";
export const maxDuration = 60;

const ESCRITAS = Object.values(TAREAS_ESCRITAS).flat();
const ORALES = Object.values(TAREAS_ORALES).flat();
const palabras = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;

type Body = {
  nivel?: string; // medido en el test adaptativo
  theta?: number;
  escritas?: { tarea: string; texto: string }[];
  oral?: { tarea: string; transcripcion?: string; audioId?: string; duracion?: number } | null;
  idZoho?: string;
  email?: string;
  lang?: string;
};

// POST /api/produccion — fase 2: pre-corrige escrita y oral con las rúbricas de Carlos V y guarda la
// evaluación como «final» pendiente de validación docente (/docente). Zoho la lee en /api/v1.
export async function POST(req: Request) {
  const b: Body = await req.json().catch(() => ({}));
  const medido = nivelMcer(b.nivel ?? "") as Cefr | null;
  if (!medido) return NextResponse.json({ error: "nivel_invalido" }, { status: 400 });
  const user = await currentUser(req);
  const email = user?.email ?? (typeof b.email === "string" && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(b.email.trim()) ? b.email.trim().toLowerCase() : null);
  const idZoho = !user && idZohoValido(b.idZoho) ? b.idZoho : null;
  if (!email && !idZoho) return NextResponse.json({ error: "sin_identidad" }, { status: 400 });

  const escritas = (b.escritas ?? [])
    .map((e) => ({ tarea: ESCRITAS.find((t) => t.id === e.tarea), texto: String(e.texto ?? "").slice(0, 8000) }))
    .filter((e) => e.tarea && e.texto.trim()) as { tarea: (typeof ESCRITAS)[number]; texto: string }[];
  const tareaOral = b.oral ? ORALES.find((t) => t.id === b.oral!.tarea) : undefined;
  if (!escritas.length && !tareaOral) return NextResponse.json({ error: "vacio" }, { status: 400 });
  const lang = typeof b.lang === "string" ? b.lang.slice(0, 5) : "es";
  const transcripcion = String(b.oral?.transcripcion ?? "").slice(0, 8000);

  const [correccionesEscritas, correccionOral] = await Promise.all([
    Promise.all(escritas.map((e) => corregirEscrita(e.tarea, e.texto, lang))),
    tareaOral ? corregirOral(tareaOral, transcripcion, lang) : Promise.resolve(null),
  ]);

  const rubricas: Rubrica[] = correccionesEscritas.flatMap((c) => (c.rubrica ? [c.rubrica] : []));
  if (correccionOral?.rubrica) rubricas.push(oralComoEscrita(correccionOral.rubrica));
  const final = nivelFinal({ thetaComprension: typeof b.theta === "number" ? b.theta : null, nivelComprension: medido, rubrica: mediaRubricas(rubricas) });

  const audioId = typeof b.oral?.audioId === "string" && /^[0-9a-f-]{36}$/.test(b.oral.audioId) ? b.oral.audioId : null;
  const detalle = {
    fase: "produccion",
    comprension: medido,
    nivel_ia: final.nivel,
    subnivel_ia: final.subnivel,
    expresion: final.expresion,
    revisar: final.revisar || correccionOral?.fuente === "pendiente",
    escritas: escritas.map((e, i) => ({
      tarea: e.tarea.id, titulo: e.tarea.titulo, nivel_tarea: e.tarea.level, texto: e.texto, palabras: palabras(e.texto), correccion: correccionesEscritas[i],
    })),
    oral: tareaOral
      ? { tarea: tareaOral.id, titulo: tareaOral.titulo, nivel_tarea: tareaOral.level, transcripcion, audio_id: audioId, duracion: Math.round(Number(b.oral?.duracion)) || null, correccion: correccionOral }
      : null,
    validacion: { estado: "pendiente" }, // la nota la valida un profesor (normativa europea de IA)
    consentimiento_voz: true,
  };
  const [ev] = await query<{ id: string }>(
    `insert into evaluaciones (email, id_zoho, idioma, nivel, tipo, verificado, detalle, zoho_pendiente, zoho_base)
     values ($1, $2, 'Español', $3, 'final', $4, $5::jsonb, true, $6) returning id`,
    [email, idZoho, final.nivel, !!user, JSON.stringify(detalle), await testBase(email, idZoho)]
  );
  if (audioId) await vincularAudios([audioId], ev.id, idZoho, email);
  if (user) await updateUser(user.id, { profile: { ...user.profile, fase2At: new Date().toISOString() } }).catch((e) => console.error("[produccion] fase2At:", String(e))); // «Mi panel» deja de ofrecerla
  after(() => procesarTestsZoho()); // completa en Zoho la fila de su test (lib/zohoTest.ts)

  return NextResponse.json({
    id: ev.id,
    nivel: final.nivel,
    subnivel: final.subnivel,
    comprension: final.comprension,
    expresion: final.expresion,
    escritas: detalle.escritas.map((e) => ({ tarea: e.tarea, titulo: e.titulo, nivel: e.correccion.nivel, feedback: e.correccion.feedback, rubrica: e.correccion.rubrica, fuente: e.correccion.fuente })),
    oral: detalle.oral ? { tarea: detalle.oral.tarea, titulo: detalle.oral.titulo, nivel: correccionOral?.nivel ?? null, feedback: correccionOral?.feedback ?? null, rubrica: correccionOral?.rubrica ?? null, fuente: correccionOral?.fuente } : null,
  });
}
