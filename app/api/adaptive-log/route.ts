import { NextResponse, after } from "next/server";
import { query } from "@/lib/pg";
import { currentUser } from "@/lib/auth";
import { registrarEvaluacion, updateUser, idZohoValido } from "@/lib/db";
import { procesarTestsZoho } from "@/lib/zohoTest";

export const runtime = "nodejs";

// ============================================================
// Registro de intentos del test adaptativo (Fase A) para calibración
// incremental de la dificultad de los ítems (Fase B: IRT calibrado).
// El nivel entra en el histórico (evaluaciones) solo con sesión: el email
// del cuerpo no está autenticado y cualquiera podría apuntar un nivel a otro.
// ============================================================

// GET: ids de ítems que el alumno con sesión ya respondió en intentos anteriores (el test no los repite).
export async function GET(req: Request) {
  const u = await currentUser(req);
  if (!u) return NextResponse.json({ vistos: [] });
  const rows = await query<{ id: number }>(
    `select distinct (r->>'id')::int as id from adaptive_runs, jsonb_array_elements(coalesce(responses, '[]'::jsonb)) r where email = $1`,
    [u.email]
  ).catch(() => []);
  return NextResponse.json({ vistos: rows.map((r) => r.id) });
}

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const u = await currentUser(req);
  const email = u?.email ?? ((b.email || "").toString().slice(0, 200) || null);
  const nivel = (b.global || "").toString().slice(0, 4) || null;
  const skills = Array.isArray(b.skills) ? b.skills.slice(0, 20) : null;
  const idZoho = !u && idZohoValido(b.idZoho) ? b.idZoho : null; // entrada A: sin email
  const respuestas = Array.isArray(b.respuestas) ? b.respuestas.slice(0, 60) : null;

  try {
    await query(
      `insert into adaptive_runs (email, id_zoho, objective, global_level, avg_theta, skills, responses) values ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb)`,
      [
        idZoho ? null : email,
        idZoho,
        (b.objective || "").toString().slice(0, 60) || null,
        nivel,
        typeof b.avgTheta === "number" ? b.avgTheta : null,
        skills ? JSON.stringify(skills) : null,
        Array.isArray(b.responses) ? JSON.stringify(b.responses.slice(0, 60)) : null, // la traza alimenta la calibración y los "vistos"
      ]
    );
    if (u && nivel) {
      // El adaptativo es la entrada principal: su nivel es el del perfil (Mi panel, recomendación).
      const entry = { level: nivel, type: "adaptive" as const, at: new Date().toISOString() };
      await updateUser(u.id, { result: entry, results: [...(u.results ?? []), entry].slice(-30) });
      await registrarEvaluacion({ email: u.email, nivel, tipo: "adaptativo", verificado: true, detalle: { objetivo: b.objective ?? null, habilidades: skills, respuestas } });
      after(() => procesarTestsZoho()); // fila del test en su ficha de Zoho (lib/zohoTest.ts)
    }
  } catch (e) {
    console.error("[adaptive-log] no se pudo guardar", JSON.stringify({ email, nivel, error: String(e) }));
  }
  return NextResponse.json({ ok: true });
}
