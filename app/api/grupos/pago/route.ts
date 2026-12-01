import { NextResponse } from "next/server";
import { apagado, participanteDe, personaActual, prohibido } from "@/lib/grupos/acceso";
import { pagadoPorPlazo, plazosDe, programa } from "@/lib/grupos/datos";
import { crearPedido, paypalConfigurado } from "@/lib/paypal";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/grupos/pago {plazo} — paga lo que falta de un plazo con PayPal (cobra Carlos V, decisión 6).
// El importe sale del servidor; el pago queda en la tabla pagos con el participante y el plazo.
export async function POST(req: Request) {
  const off = apagado();
  if (off) return off;
  const p = await personaActual(req);
  const part = p ? participanteDe(p) : null;
  if (!p || !part) return prohibido();
  if (!paypalConfigurado()) return NextResponse.json({ error: "sin_pasarela" }, { status: 503 });
  const { plazo, lang } = await req.json().catch(() => ({}));
  const pl = (await plazosDe(p.programa_id)).find((x) => x.id === Number(plazo));
  if (!pl) return NextResponse.json({ error: "plazo" }, { status: 400 });
  const falta = Number(pl.importe) - ((await pagadoPorPlazo(part))[pl.id] ?? 0);
  if (falta <= 0) return NextResponse.json({ error: "pagado" }, { status: 400 });
  const prog = (await programa(p.programa_id))!;
  try {
    const { url } = await crearPedido({
      producto: "grupo_plazo",
      importe: Math.round(falta * 100) / 100,
      descripcion: `${prog.nombre} · ${pl.concepto}`,
      email: null,
      detalle: { programa: p.programa_id, participante: part, plazo: pl.id, pagado_por: p.id },
      lang: typeof lang === "string" ? lang : "es",
      origin: process.env.URL_PUBLICA || new URL(req.url).origin,
      cancelar: "/grupos?pago=cancelado",
    });
    return NextResponse.json({ url });
  } catch (e) {
    console.error("[grupos] pago", String(e));
    return NextResponse.json({ error: "pasarela" }, { status: 502 });
  }
}
