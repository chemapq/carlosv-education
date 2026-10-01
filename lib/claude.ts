// ============================================================
// Cliente Claude centralizado (SDK oficial @anthropic-ai/sdk).
// Se activa solo si hay ANTHROPIC_API_KEY. Cada llamador enriquece
// su respuesta con Claude y cae a su heurística determinista ante
// CUALQUIER fallo (sin clave, timeout, error de red, JSON inválido).
// Modelo por defecto: Opus 4.8 (orientación, prospección). Override con CVE_CLAUDE_MODEL
// (p. ej. "claude-haiku-4-5" para menor coste/latencia). El corrector usa GRADER_MODEL.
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

// Corrector de producción (rúbrica DELE): el modelo recomendado actual, con
// respaldo en el servidor si una petición se rechaza (refusal).
export const GRADER_MODEL = process.env.CVE_GRADER_MODEL || "claude-opus-5-5";

/**
 * Llamada con salida estructurada: la respuesta cumple `schema` (JSON Schema con
 * `additionalProperties: false` y `required`). No se usa `temperature` (los modelos
 * actuales la rechazan): la estabilidad viene del esquema y de descriptores explícitos.
 * Lanza ante fallo, rechazo o respuesta cortada → el llamador cae a su heurística.
 */
export async function claudeStructured<T>(opts: {
  system: string;
  user: string;
  schema: Record<string, unknown>;
  maxTokens?: number;
}): Promise<T> {
  const msg = await client().beta.messages.create(
    {
      model: GRADER_MODEL,
      max_tokens: opts.maxTokens ?? 8000,
      system: opts.system,
      messages: [{ role: "user", content: opts.user }],
      output_config: { effort: "medium", format: { type: "json_schema", schema: opts.schema } },
      betas: ["server-side-fallback-2026-06-01"],
      fallbacks: [{ model: "claude-opus-4-8" }],
    },
    { timeout: 28_000 }
  );
  if (msg.stop_reason === "refusal" || msg.stop_reason === "max_tokens") throw new Error(`claude: ${msg.stop_reason}`);
  const block = msg.content.find((b) => b.type === "text");
  if (!block || block.type !== "text") throw new Error("claude: sin texto");
  return JSON.parse(block.text) as T;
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
