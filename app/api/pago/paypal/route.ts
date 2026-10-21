import { capturar } from "@/lib/paypal";

export const runtime = "nodejs";

// Vuelta de PayPal tras aprobar el pago (?token=<ID del pedido>): se captura y se manda a /gracias.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = process.env.URL_PUBLICA || url.origin;
  const id = url.searchParams.get("token") || "";
  const estado = /^[A-Z0-9]{1,64}$/.test(id) ? await capturar(id).catch((e) => (console.error("[paypal]", String(e)), "error" as const)) : "error";
  return Response.redirect(`${origin}/gracias${estado === "pagado" ? "" : "?pago=error"}`, 303);
}
