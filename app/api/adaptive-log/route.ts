import { NextResponse, after } from "next/server";
import { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } from "@/lib/supaenv";
import { currentUser } from "@/lib/auth";
import { anadirTest, personaDeUsuario, sincronizar } from "@/lib/zoho";

export const runtime = "nodejs";

// ============================================================
// Registro de intentos del test adaptativo (Fase A) para calibración
// incremental de la dificultad de los ítems (Fase B: IRT calibrado).
// Best-effort: si no hay Supabase o la tabla no existe, solo audita en log.
// Tabla sugerida en supabase/schema.sql (adaptive_runs).
// ============================================================

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const row = {
    email: (b.email || "").toString().slice(0, 200) || null,
    objective: (b.objective || "").toString().slice(0, 60) || null,
    global_level: (b.global || "").toString().slice(0, 4) || null,
    avg_theta: typeof b.avgTheta === "number" ? b.avgTheta : null,
    skills: b.skills ?? null,
    responses: Array.isArray(b.responses) ? b.responses.slice(0, 60) : null,
    created_at: new Date().toISOString(),
  };

  // A Zoho solo con sesión: el email del cuerpo no está autenticado y
  // cualquiera podría apuntar un nivel a un email ajeno.
  const u = await currentUser(req);
  const nivel = row.global_level;
  if (u && nivel) after(() => sincronizar("test adaptativo", u.email, () => anadirTest(personaDeUsuario(u), nivel)));

  console.log(
    "[adaptive-log]",
    JSON.stringify({ email: row.email, objective: row.objective, global: row.global_level, n: row.responses?.length ?? 0 })
  );

  if (SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY) {
    try {
      await fetch(`${SUPABASE_URL}/rest/v1/adaptive_runs`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
          Prefer: "return=minimal",
        },
        body: JSON.stringify(row),
      });
    } catch {
      /* no bloquea */
    }
  }

  return NextResponse.json({ ok: true });
}
