// ============================================================
// Cliente Claude centralizado (SDK oficial @anthropic-ai/sdk).
// Se activa solo si hay ANTHROPIC_API_KEY. Cada llamador enriquece
// su respuesta con Claude y cae a su heurística determinista ante
// CUALQUIER fallo (sin clave, timeout, error de red, JSON inválido).
// Modelo por defecto: Opus 4.8. Override con CVE_CLAUDE_MODEL
// (p. ej. "claude-haiku-4-5" para menor coste/latencia).
// ============================================================

import Anthropic from "@anthropic-ai/sdk";

export const CLAUDE_MODEL = process.env.CVE_CLAUDE_MODEL || "claude-opus-4-8";

/** ¿Hay clave configurada? Los llamadores lo comprueban antes de invocar. */
export const claudeAvailable = (): boolean => !!process.env.ANTHROPIC_API_KEY;

let _client: Anthropic | null = null;
function client(): Anthropic {
  if (!_client) {
    // La clave se resuelve automáticamente de ANTHROPIC_API_KEY.
    // Timeout corto + 1 reintento: ante fallo caemos a la heurística,
    // así que preferimos fallar rápido a colgar la función serverless.
    _client = new Anthropic({ timeout: 20_000, maxRetries: 1 });
  }
  return _client;
}

/** Extrae JSON de la respuesta del modelo de forma tolerante. */
function extractJSON(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    /* intentamos recortar */
  }
  const s = raw.indexOf("{");
  const e = raw.lastIndexOf("}");
  if (s >= 0 && e > s) return JSON.parse(raw.slice(s, e + 1));
  throw new Error("claude: respuesta sin JSON");
}

/**
 * Llama a Claude y devuelve JSON tipado. El `system` debe pedir "SOLO JSON".
 * Lanza ante cualquier fallo → el llamador cae a su heurística.
 */
export async function claudeJSON<T>(opts: {
  system: string;
  user: string;
  maxTokens?: number;
}): Promise<T> {
  const msg = await client().messages.create({
    model: CLAUDE_MODEL,
    max_tokens: opts.maxTokens ?? 1024,
    system: opts.system,
    messages: [{ role: "user", content: opts.user }],
  });
  const block = msg.content.find((b) => b.type === "text");
  const raw = block && block.type === "text" ? block.text : "";
  return extractJSON(raw) as T;
}

/**
 * Variante multi-turno (chat): pasa un historial de mensajes. El primer
 * mensaje debe ser de rol "user". Igual que `claudeJSON`, el `system` pide
 * "SOLO JSON" y se lanza ante cualquier fallo → el llamador cae a heurística.
 */
export async function claudeJSONChat<T>(opts: {
  system: string;
  messages: { role: "user" | "assistant"; content: string }[];
  maxTokens?: number;
}): Promise<T> {
  const msg = await client().messages.create({
    model: CLAUDE_MODEL,
    max_tokens: opts.maxTokens ?? 512,
    system: opts.system,
    messages: opts.messages,
  });
  const block = msg.content.find((b) => b.type === "text");
  const raw = block && block.type === "text" ? block.text : "";
  return extractJSON(raw) as T;
}
