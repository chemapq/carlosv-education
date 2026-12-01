import { capturar } from "@/lib/paypal";
import { query } from "@/lib/pg";

export const runtime = "nodejs";

// Vuelta de PayPal tras aprobar el pago (?token=<ID del pedido>): se captura y se manda a /gracias,
// o al panel del grupo si era un plazo del gestor de grupos.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = process.env.URL_PUBLICA || url.origin;
  const id = url.searchParams.get("token") || "";
  const valido = /^[A-Z0-9]{1,64}$/.test(id);
  const estado = valido ? await capturar(id).catch((e) => (console.error("[paypal]", String(e)), "error" as const)) : "error";
  const [pago] = valido ? await query(`select producto from pagos where id = $1`, [id]).catch(() => []) : [];
  if (pago?.producto === "grupo_plazo") return Response.redirect(`${origin}/grupos?pago=${estado === "pagado" ? "ok" : "error"}`, 303);
  return Response.redirect(`${origin}/gracias${estado === "pagado" ? "" : "?pago=error"}`, 303);
}
