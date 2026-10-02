import { NextResponse } from "next/server";
import { query } from "@/lib/pg";
import { currentUser } from "@/lib/auth";
import { mapActivo, extraerCV, FORMATOS, MAX_BYTES, MapError } from "@/lib/map";
import { ocupacion } from "@/lib/ocupaciones";

export const runtime = "nodejs";
export const dynamic = "force-dynamic"; // mapActivo() se lee del entorno del servidor en cada petición
export const maxDuration = 120; // el perfil objetivo se crea al terminar la extracción (GET), no aquí

const POR_DIA = 3; // ponytail: tope por email para no gastar la cuota de MAP; por IP si hay abuso

/** ¿Está encendido el diagnóstico? (el navegador no ve nada más de MAP) */
export function GET() {
  return NextResponse.json({ activo: mapActivo() });
}

/** Sube un CV a MAP para una ocupación de destino. Exige consentimiento expreso. */
export async function POST(req: Request) {
  if (!mapActivo()) return NextResponse.json({ error: "inactivo" }, { status: 503 });
  const f = await req.formData().catch(() => null);
  const file = f?.get("cv");
  const key = String(f?.get("ocupacion") ?? "");
  if (f?.get("consentimiento") !== "si") return NextResponse.json({ error: "consentimiento" }, { status: 400 });
  if (!ocupacion(key)) return NextResponse.json({ error: "ocupacion" }, { status: 400 });
  if (!(file instanceof Blob) || !file.size) return NextResponse.json({ error: "fichero" }, { status: 400 });
  const nombre = (file as File).name || "cv.txt";
  const ext = nombre.slice(nombre.lastIndexOf(".")).toLowerCase();
  if (!FORMATOS.includes(ext)) return NextResponse.json({ error: "formato" }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "tamano" }, { status: 400 });

  const u = await currentUser(req);
  const email = (u?.email ?? String(f?.get("email") ?? "")).trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return NextResponse.json({ error: "email" }, { status: 400 });
  const [{ n }] = await query<{ n: number }>(
    `select count(*)::int as n from diagnosticos where lower(email) = $1 and created_at > now() - interval '1 day'`,
    [email]
  );
  if (n >= POR_DIA) return NextResponse.json({ error: "limite" }, { status: 429 });

  try {
    const jobId = await extraerCV(file, `cv${ext}`); // no se envía el nombre original del fichero
    const [d] = await query<{ id: string }>(`insert into diagnosticos (email, ocupacion, job_id) values ($1, $2, $3) returning id`, [email, key, jobId]);
    return NextResponse.json({ id: d.id });
  } catch (e) {
    console.error("[map] no se pudo iniciar el diagnóstico", e instanceof MapError ? `${e.status} ${e.detalle}` : String(e));
    return NextResponse.json({ error: "map" }, { status: 502 });
  }
}
