import { audioDe, SinVoz } from "@/lib/voz";
import { huellaValida } from "@/lib/vozFrases";
import { fraseDe } from "@/lib/vozPermitidos";

export const runtime = "nodejs";

// GET /api/voz/{huella} — MP3 de una frase fija de la web (lib/vozPermitidos.ts) con la voz elegida (Cristina o Fer).
// El navegador manda la huella de la frase y la voz, nunca el texto: lo que no es una frase fija no se locuta (404).
// 503 si no hay voz ahora (sin clave, ElevenLabs caído u ocupada): la página sigue con la voz del navegador.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!huellaValida(id)) return Response.json({ error: "id_invalido" }, { status: 400 });
  const frase = await fraseDe(id);
  if (!frase) return Response.json({ error: "frase_desconocida" }, { status: 404 });
  try {
    const audio = await audioDe(id, frase.texto, frase.voz);
    // La huella cambia si cambia la frase o la voz (VERSION_VOZ): el navegador puede guardar el audio para siempre.
    return new Response(new Uint8Array(audio), {
      headers: { "Content-Type": "audio/mpeg", "Content-Length": String(audio.length), "Cache-Control": "public, max-age=31536000, immutable" },
    });
  } catch (e) {
    if (e instanceof SinVoz) return Response.json({ error: "sin_voz", motivo: e.message }, { status: 503, headers: { "Cache-Control": "no-store" } });
    console.error("voz:", String((e as Error)?.message ?? e).slice(0, 200));
    return Response.json({ error: "sin_voz" }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
