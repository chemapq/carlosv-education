import { NextResponse, after } from "next/server";
import { promises as fs } from "fs";
import os from "os";
import path from "path";
import { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } from "@/lib/supaenv";
import { currentUser } from "@/lib/auth";
import { identificar, anadirTest, sincronizar } from "@/lib/zoho";

export const runtime = "nodejs";

type Lead = {
  name?: string;
  email?: string;
  phone?: string;
  level?: string;
  grammarPercent?: number;
  pronunciation?: number | null;
  goals?: string[];
  lang?: string;
  stage?: "start" | "result";
  // Solo para Zoho (no son columnas de la tabla `leads`)
  lastName?: string;
  country?: string;
  birthDate?: string;
};

/**
 * Captura de leads de la evaluación.
 * - Con SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY → inserta en tabla `leads`.
 * - Si no, fallback de desarrollo: añade a .data/leads.jsonl
 */
export async function POST(req: Request) {
  let lead: Lead = {};
  try {
    lead = await req.json();
  } catch {}

  if (!lead.email && !lead.phone && !lead.name) {
    return NextResponse.json({ ok: false, error: "empty" }, { status: 400 });
  }

  // Zoho, después de responder. Con sesión, el resultado lo sincroniza /api/profile.
  const email = lead.email?.trim().toLowerCase();
  const persona = { email: email ?? "", name: lead.name, lastName: lead.lastName, phone: lead.phone, country: lead.country, birthDate: lead.birthDate };
  if (lead.stage === "result" && lead.level) {
    if (!(await currentUser(req))) after(() => sincronizar("test", email, () => anadirTest(persona, lead.level!)));
  } else {
    after(() => sincronizar("lead", email, () => identificar(persona)));
  }

  // Solo columnas de la tabla: PostgREST rechaza claves desconocidas y el lead acabaría en /tmp.
  const { name, phone, level, grammarPercent, pronunciation, goals, lang, stage } = lead;
  const record = { name, email: lead.email, phone, level, grammarPercent, pronunciation, goals, lang, stage, ts: new Date().toISOString() };

  const url = SUPABASE_URL;
  const key = SUPABASE_SERVICE_ROLE_KEY;

  if (url && key) {
    try {
      const r = await fetch(`${url}/rest/v1/leads`, {
        method: "POST",
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          "content-type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify(record),
      });
      if (r.ok) return NextResponse.json({ ok: true, store: "supabase" });
    } catch {
      /* cae al fallback de fichero */
    }
  }

  // Fallback de fichero. En serverless (Vercel/Netlify) el cwd es de solo
  // lectura → usamos el directorio temporal (efímero). En local, .data/.
  // Nunca rompemos la UX del usuario: si no se puede persistir, lo registramos.
  const serverless = !!(process.env.VERCEL || process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME);
  try {
    const dir = serverless ? os.tmpdir() : path.join(process.cwd(), ".data");
    await fs.mkdir(dir, { recursive: true });
    await fs.appendFile(path.join(dir, "cve-leads.jsonl"), JSON.stringify(record) + "\n", "utf8");
    return NextResponse.json({ ok: true, store: serverless ? "tmp" : "file" });
  } catch {
    // Sin almacenamiento durable: registramos para que quede en los logs.
    console.log("[lead]", JSON.stringify(record));
    return NextResponse.json({ ok: true, store: "log" });
  }
}
