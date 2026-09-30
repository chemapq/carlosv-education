// ============================================================
// Detección robusta de credenciales Supabase (solo servidor).
// Acepta los nombres estándar (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY) o los
// que inyecta la integración Vercel↔Supabase cuando se configura con un prefijo
// (p.ej. "MITIENDA_SUPABASE_URL", "MITIENDA_SUPABASE_SERVICE_ROLE_KEY").
// Nunca considera variables NEXT_PUBLIC_* (serían públicas → no para el secreto).
// ============================================================

function pick(suffix: string): string | undefined {
  const exact = process.env[suffix];
  if (exact) return exact;
  for (const [k, v] of Object.entries(process.env)) {
    if (v && k !== suffix && !k.startsWith("NEXT_PUBLIC_") && k.endsWith(`_${suffix}`)) return v;
  }
  return undefined;
}

export const SUPABASE_URL = pick("SUPABASE_URL");
export const SUPABASE_SERVICE_ROLE_KEY = pick("SUPABASE_SERVICE_ROLE_KEY");
