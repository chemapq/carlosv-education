import { NextResponse } from "next/server";
import { guardarAudio, mimeValido, MAX_BYTES } from "@/lib/audios";
import { currentUser } from "@/lib/auth";
import { idZohoValido } from "@/lib/db";
import { TAREAS_ORALES } from "@/lib/bancoCV";
import { query } from "@/lib/pg";

export const runtime = "nodejs";

const TAREAS = new Set(Object.values(TAREAS_ORALES).flat().map((t) => t.id));

// POST /api/audio (multipart: audio, tarea, idZoho?, duracion?) — grabación de la tarea oral de la fase 2.
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const audio = form?.get("audio");
  const tarea = String(form?.get("tarea") ?? "");
  if (!(audio instanceof Blob) || !TAREAS.has(tarea)) return NextResponse.json({ error: "datos_invalidos" }, { status: 400 });
  if (!mimeValido(audio.type)) return NextResponse.json({ error: "formato_no_admitido" }, { status: 415 });
  if (audio.size === 0 || audio.size > MAX_BYTES) return NextResponse.json({ error: "tamano" }, { status: 413 });
  // Freno contra quien llene el disco: una feria con mucha gente no pasa de unos cientos cada 10 minutos.
  const [{ n }] = await query<{ n: number }>(`select count(*)::int as n from audios where created_at > now() - interval '10 minutes'`);
  if (n > 400) return NextResponse.json({ error: "demasiadas" }, { status: 429 });
  const idZoho = String(form?.get("idZoho") ?? "");
  const duracion = Math.round(Number(form?.get("duracion"))) || null;
  const id = await guardarAudio(Buffer.from(await audio.arrayBuffer()), audio.type, {
    tarea,
    idZoho: idZohoValido(idZoho) ? idZoho : null,
    email: (await currentUser(req))?.email ?? null,
    duracion: duracion && duracion > 0 && duracion < 600 ? duracion : null,
  });
  return NextResponse.json({ id });
}
