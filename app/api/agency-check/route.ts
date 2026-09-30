import { NextResponse } from "next/server";

export const runtime = "nodejs";

// ============================================================
// Filtro de agencia (M08)
// Regla de negocio: solo se ofrecen cursos a alumnos que NO vienen de agencia.
// El sistema PREGUNTA al usuario y, además, CONTRASTA contra Zoho CRM.
//
// Integración Zoho vía OAuth (NUNCA usuario/contraseña):
//  - Preferido: refresh token + client id/secret (self-client / connected app).
//    El access token se acuña bajo demanda y se cachea hasta su expiración.
//  - Alternativo: un ZOHO_CRM_ACCESS_TOKEN ya emitido (caduca en ~1 h).
//  - Sin credenciales: modo DEMO (simula la respuesta del CRM por el email).
//
// Variables de entorno (región EU):
//    ZOHO_CRM_REFRESH_TOKEN, ZOHO_CRM_CLIENT_ID, ZOHO_CRM_CLIENT_SECRET
//    ZOHO_ACCOUNTS_URL     (por defecto https://accounts.zoho.eu)
//    ZOHO_CRM_API_DOMAIN   (por defecto https://www.zohoapis.eu)
//    ZOHO_CRM_ACCESS_TOKEN (opcional, si se prefiere token fijo)
// ============================================================

type CrmResult = "agency" | "clear" | "unknown";

const ACCOUNTS_URL = process.env.ZOHO_ACCOUNTS_URL || "https://accounts.zoho.eu";
const API_DOMAIN = process.env.ZOHO_CRM_API_DOMAIN || "https://www.zohoapis.eu";

// Cache del access token en el ámbito del módulo (se reutiliza entre requests
// del mismo proceso hasta poco antes de expirar).
let tokenCache: { value: string; exp: number } | null = null;

async function getZohoAccessToken(): Promise<string | null> {
  // 1) Token fijo explícito.
  const fixed = process.env.ZOHO_CRM_ACCESS_TOKEN;
  if (fixed) return fixed;

  // 2) Refresh token (flujo recomendado).
  const refresh = process.env.ZOHO_CRM_REFRESH_TOKEN;
  const clientId = process.env.ZOHO_CRM_CLIENT_ID;
  const clientSecret = process.env.ZOHO_CRM_CLIENT_SECRET;
  if (!refresh || !clientId || !clientSecret) return null;

  const now = Date.now();
  if (tokenCache && tokenCache.exp > now + 30_000) return tokenCache.value;

  try {
    const params = new URLSearchParams({
      refresh_token: refresh,
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "refresh_token",
    });
    const r = await fetch(`${ACCOUNTS_URL}/oauth/v2/token?${params.toString()}`, { method: "POST" });
    if (!r.ok) return null;
    const data = await r.json().catch(() => null);
    if (!data?.access_token) return null;
    const ttl = (Number(data.expires_in) || 3600) * 1000;
    tokenCache = { value: data.access_token, exp: now + ttl };
    return tokenCache.value;
  } catch {
    return null;
  }
}

/**
 * Cross-check contra Zoho CRM: ¿el email pertenece a un contacto que vino por
 * agencia/grupo? Si no hay credenciales, modo DEMO (simula por el email para que
 * el cross-check sea demostrable de extremo a extremo).
 */
async function checkAgencyInZohoCRM(email: string): Promise<CrmResult> {
  const token = await getZohoAccessToken();

  // Modo DEMO (sin credenciales reales de Zoho).
  if (!token) {
    if (!email) return "unknown";
    const e = email.toLowerCase();
    const looksAgency = ["agencia", "agency", "grupo", "group", "tour", "partner"].some((k) => e.includes(k));
    return looksAgency ? "agency" : "clear";
  }

  if (!email) return "unknown";
  try {
    const url = `${API_DOMAIN}/crm/v3/Contacts/search?email=${encodeURIComponent(email)}`;
    const r = await fetch(url, { headers: { Authorization: `Zoho-oauthtoken ${token}` } });
    if (r.status === 204) return "clear"; // sin coincidencias → no está en el CRM
    if (!r.ok) return "unknown";
    const data = await r.json().catch(() => null);
    const rows: Array<Record<string, unknown>> = data?.data ?? [];
    if (!rows.length) return "clear";
    // Heurística: marcar agencia si el contacto tiene origen/campo de agencia.
    const isAgency = rows.some((c) => {
      const src = String(c["Lead_Source"] ?? c["Origen"] ?? c["Agencia"] ?? "").toLowerCase();
      return src.includes("agencia") || src.includes("agency") || src.includes("grupo") || !!c["Agencia"];
    });
    return isAgency ? "agency" : "clear";
  } catch {
    return "unknown";
  }
}

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const email = (b.email || "").trim().toLowerCase();
  const userSaysAgency = !!b.fromAgency; // respuesta del usuario a "¿vienes con un grupo/agencia?"

  const crm = await checkAgencyInZohoCRM(email);

  // Solo se ofrecen cursos si el usuario dice que NO viene de agencia
  // Y el CRM no lo contradice ("agency").
  const allowCourses = !userSaysAgency && crm !== "agency";
  // Discrepancia: el usuario dice que no, pero el CRM lo marca como agencia → revisar.
  const mismatch = !userSaysAgency && crm === "agency";

  console.log("[agency-check]", JSON.stringify({ email, userSaysAgency, crm, allowCourses, mismatch, ts: new Date().toISOString() }));

  return NextResponse.json({ allowCourses, userSaysAgency, crm, mismatch });
}
