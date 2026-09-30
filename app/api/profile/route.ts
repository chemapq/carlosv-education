import { NextResponse, after } from "next/server";
import { updateUser } from "@/lib/db";
import { currentUser, publicUser } from "@/lib/auth";
import { anadirTest, personaDeUsuario, sincronizar } from "@/lib/zoho";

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
    if (entry.level) after(() => sincronizar("test", u.email, () => anadirTest(personaDeUsuario(u), entry.level)));
  }
  if (typeof b.name === "string") patch.name = b.name;
  if (typeof b.phone === "string") patch.phone = b.phone;
  if (typeof b.lang === "string") patch.lang = b.lang;

  const up = await updateUser(u.id, patch);
  return NextResponse.json({ user: up ? publicUser(up) : null });
}
