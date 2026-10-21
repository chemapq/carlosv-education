import { NextResponse } from "next/server";
import { getCourse, cityOfSede, weeklyCoursePrice, packagePrice, MATRICULA, SEDES } from "@/lib/courses";
import { currentUser } from "@/lib/auth";
import { esComercial, idZohoValido } from "@/lib/db";
import { paypalConfigurado, crearPedido } from "@/lib/paypal";

export const runtime = "nodejs";

const CURRENCY = "eur";
const STRIPE_LOCALES = new Set(["es", "en", "fr", "pt", "de", "it", "zh", "ja", "ru", "ko", "sv"]);

type Body = {
  courseId?: string;
  sedeId?: string;
  weeks?: number;
  startDate?: string;
  email?: string;
  name?: string;
  lang?: string;
  origin?: string;
  idZoho?: string;
};

/**
 * Checkout de Stripe para la RESERVA de un curso. El importe se recalcula en el
 * servidor a partir del catálogo (lib/courses) — nunca se confía en el precio
 * enviado por el cliente. Line items: curso + matrícula.
 */
export async function POST(req: Request) {
  const key = process.env.STRIPE_SECRET_KEY;
  const b: Body = await req.json().catch(() => ({}));

  // B2B (Zoho lo marca por /api/v1/alumnos/{email}/canal): sin pasarela de pago.
  // Es la barrera real; la de /recomendacion solo es de interfaz.
  const email = ((await currentUser(req))?.email || b.email || "").trim().toLowerCase();
  if (email && !(await esComercial(email))) return NextResponse.json({ error: "b2b_no_checkout" }, { status: 403 });

  const course = b.courseId ? getCourse(b.courseId) : undefined;
  const sede = SEDES.find((s) => s.id === b.sedeId);
  if (!course || !sede) {
    return NextResponse.json({ error: "invalid_course_or_sede" }, { status: 400 });
  }

  const city = cityOfSede(sede.id);
  const weeks = Math.max(1, Math.min(52, Number(b.weeks) || 1));

  // Precio total (incluye matrícula) según el modelo del curso
  let total: number | null = null;
  if (course.pricing.model === "weekly") total = weeklyCoursePrice(course, city, weeks);
  else if (course.pricing.model === "package") {
    const v = course.pricing.variants.find((x) => x.city === city);
    total = v ? packagePrice(course, city, v.id) : null;
  }
  if (total == null) {
    return NextResponse.json({ error: "price_unavailable" }, { status: 400 });
  }
  const courseFee = total - MATRICULA;

  if (paypalConfigurado()) {
    const durLabel = course.pricing.model === "weekly" ? ` · ${weeks} semana(s)` : "";
    try {
      const { url, id } = await crearPedido({
        producto: "reserva_curso",
        importe: total,
        descripcion: `${course.name}${durLabel} · ${sede.name} (incluye matrícula)`,
        idZoho: idZohoValido(b.idZoho) ? b.idZoho : null,
        email: email || null,
        detalle: { curso: course.id, sede: sede.name, semanas: weeks, inicio: b.startDate ?? null, matricula: MATRICULA },
        lang: b.lang,
        origin: process.env.URL_PUBLICA || req.headers.get("origin") || "http://localhost:3018",
        cancelar: "/reserva?pago=cancel",
      });
      return NextResponse.json({ configured: true, url, id, total });
    } catch (e) {
      console.error("[paypal]", String(e));
      return NextResponse.json({ configured: true, error: "pasarela" }, { status: 502 });
    }
  }

  if (!key) {
    // Sin Stripe configurado: el front ofrece vía alternativa (asesor/WhatsApp)
    return NextResponse.json({ configured: false, total, courseFee, matricula: MATRICULA }, { status: 200 });
  }

  // URL pública del servidor primero: el origin del cuerpo no es de fiar para las URLs de vuelta de Stripe.
  const origin = process.env.URL_PUBLICA || req.headers.get("origin") || b.origin || "http://localhost:3018";
  const lang = b.lang ?? "es";
  const locale = STRIPE_LOCALES.has(lang) ? lang : "auto";
  const durLabel = course.pricing.model === "weekly" ? ` · ${weeks} semana(s)` : "";
  const desc = `${sede.name}${b.startDate ? ` · inicio ${b.startDate}` : ""}`;

  const p = new URLSearchParams();
  p.set("mode", "payment");
  p.set("allow_promotion_codes", "true");
  p.set("locale", locale);
  p.set("success_url", `${origin}/gracias?session_id={CHECKOUT_SESSION_ID}`);
  p.set("cancel_url", `${origin}/reserva?pago=cancel`);
  // Line item 1: curso
  p.set("line_items[0][quantity]", "1");
  p.set("line_items[0][price_data][currency]", CURRENCY);
  p.set("line_items[0][price_data][unit_amount]", String(Math.round(courseFee * 100)));
  p.set("line_items[0][price_data][product_data][name]", `${course.name}${durLabel} — Carlos V Education`);
  p.set("line_items[0][price_data][product_data][description]", desc);
  // Line item 2: matrícula
  p.set("line_items[1][quantity]", "1");
  p.set("line_items[1][price_data][currency]", CURRENCY);
  p.set("line_items[1][price_data][unit_amount]", String(Math.round(MATRICULA * 100)));
  p.set("line_items[1][price_data][product_data][name]", "Matrícula");
  if (b.email) p.set("customer_email", b.email);
  p.set("metadata[producto]", "reserva_curso");
  p.set("metadata[curso]", course.id);
  p.set("metadata[sede]", sede.name);
  p.set("metadata[semanas]", String(weeks));
  if (b.startDate) p.set("metadata[inicio]", b.startDate);
  if (b.name) p.set("metadata[nombre]", b.name);

  try {
    const r = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: p.toString(),
    });
    const data = await r.json();
    if (!r.ok) return NextResponse.json({ configured: true, error: data?.error?.message ?? "stripe_error" }, { status: 502 });
    return NextResponse.json({ configured: true, url: data.url, id: data.id, total });
  } catch (e) {
    return NextResponse.json({ configured: true, error: String(e) }, { status: 502 });
  }
}
