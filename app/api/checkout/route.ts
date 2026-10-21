import { NextResponse } from "next/server";
import { paypalConfigurado, crearPedido } from "@/lib/paypal";
import { idZohoValido } from "@/lib/db";

export const runtime = "nodejs";

// Importe del certificado de nivel: 9,90 € (en céntimos)
const AMOUNT = 990;
const CURRENCY = "eur";

// Locales que admite Stripe Checkout (los demás → "auto")
const STRIPE_LOCALES = new Set(["es", "en", "fr", "pt", "de", "it", "zh", "ja", "ru", "ko", "sv"]);

type Body = { origin?: string; lang?: string; email?: string; name?: string; idZoho?: string };

/**
 * Crea una sesión de Stripe Checkout para el certificado de nivel (9,90 €).
 * `allow_promotion_codes: true` → el alumno puede introducir un código de
 * descuento; un cupón del 100% (ver scripts/stripe-setup.mjs) cubre el total
 * y el pago se completa en 0 €.
 * Sin STRIPE_SECRET_KEY devuelve { configured: false } y el front lo oculta.
 */
export async function POST(req: Request) {
  if (paypalConfigurado()) {
    const b: Body = await req.json().catch(() => ({}));
    try {
      const { url, id } = await crearPedido({
        producto: "certificado_nivel",
        importe: AMOUNT / 100,
        descripcion: "Certificado de nivel de español — Carlos V Education",
        idZoho: idZohoValido(b.idZoho) ? b.idZoho : null,
        email: b.email,
        lang: b.lang,
        origin: process.env.URL_PUBLICA || req.headers.get("origin") || "http://localhost:3018",
        cancelar: "/evaluacion?pago=cancel",
      });
      return NextResponse.json({ configured: true, url, id });
    } catch (e) {
      console.error("[paypal]", String(e));
      return NextResponse.json({ configured: true, error: "pasarela" }, { status: 502 });
    }
  }

  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    return NextResponse.json({ configured: false, error: "stripe_not_configured" }, { status: 200 });
  }

  let body: Body = {};
  try {
    body = await req.json();
  } catch {}

  // URL pública del servidor primero: el origin del cuerpo no es de fiar para las URLs de vuelta de Stripe.
  const origin = process.env.URL_PUBLICA || req.headers.get("origin") || body.origin || "http://localhost:3018";
  const lang = body.lang ?? "es";
  const locale = STRIPE_LOCALES.has(lang) ? lang : "auto";

  const params = new URLSearchParams();
  params.set("mode", "payment");
  params.set("allow_promotion_codes", "true"); // ← permite el código que cubre los 9,90 €
  params.set("locale", locale);
  params.set("success_url", `${origin}/gracias?session_id={CHECKOUT_SESSION_ID}`);
  params.set("cancel_url", `${origin}/evaluacion?pago=cancel`);
  params.set("line_items[0][quantity]", "1");
  params.set("line_items[0][price_data][currency]", CURRENCY);
  params.set("line_items[0][price_data][unit_amount]", String(AMOUNT));
  params.set("line_items[0][price_data][product_data][name]", "Certificado de nivel de español — Carlos V Education");
  params.set("line_items[0][price_data][product_data][description]", "Evaluación MCER con certificado");
  if (body.email) params.set("customer_email", body.email);
  params.set("metadata[producto]", "certificado_nivel");
  params.set("metadata[lang]", lang);
  if (body.name) params.set("metadata[nombre]", body.name);

  try {
    const r = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
    });
    const data = await r.json();
    if (!r.ok) {
      return NextResponse.json({ configured: true, error: data?.error?.message ?? "stripe_error" }, { status: 502 });
    }
    return NextResponse.json({ configured: true, url: data.url, id: data.id });
  } catch (e) {
    return NextResponse.json({ configured: true, error: String(e) }, { status: 502 });
  }
}
