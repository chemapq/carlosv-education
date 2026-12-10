import { NextResponse, after } from "next/server";
import { updateUser, registrarEvaluacion } from "@/lib/db";
import { currentUser, publicUser } from "@/lib/auth";
import { sincronizarConZohoSinFallar, datosDeUsuario, cambioDeContacto } from "@/lib/zohoCola";

export const runtime = "nodejs";

// Guarda el perfil de prospección y/o el resultado del test en el usuario actual.
export async function POST(req: Request) {
  const u = await currentUser(req);
  if (!u) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const b = await req.json().catch(() => ({}));
  const patch: Record<string, unknown> = {};
  if (b.profile) patch.profile = { ...u.profile, ...b.profile };
  if (b.result) {
    const entry = { ...b.result, at: new Date().toISOString() };
    patch.result = entry; // último (compatibilidad)
    patch.results = [...(u.results ?? []), entry].slice(-30); // historial (máx 30)
    // Histórico que importa Zoho: solo nivel y puntuaciones, nunca las fotos del proctoring.
    if (entry.level) {
      await registrarEvaluacion({
        email: u.email,
        nivel: entry.level,
        tipo: entry.type === "cert" ? "certificacion" : entry.type === "final" ? "final" : "clasico",
        verificado: true,
        detalle:
          entry.type === "final"
            ? (JSON.stringify(entry.final ?? {}).length < 4000 ? { ...entry.final } : {})
            : { gramatica: entry.grammarPercent ?? null, pronunciacion: entry.pronunciation ?? null, identidad_verificada: !!entry.proctor?.verified },
      });
    }
  }
  if (typeof b.name === "string") patch.name = b.name;
  if (typeof b.phone === "string") patch.phone = b.phone;
  if (typeof b.lang === "string") patch.lang = b.lang;

  const up = await updateUser(u.id, patch);
  // Si ha cambiado su nombre, teléfono, país, nacionalidad, sexo o fecha de nacimiento, se actualiza Zoho (lib/zoho.ts).
  if (up && cambioDeContacto(u, up)) after(() => sincronizarConZohoSinFallar(datosDeUsuario(up)));
  return NextResponse.json({ user: up ? publicUser(up) : null });
}
