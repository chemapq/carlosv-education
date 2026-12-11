// ============================================================
// Pago con PayPal (REST, Orders v2). Carlos V cobra con PayPal; la referencia
// del pago es el ID de Zoho del alumno (Paco, 21/10), o su email si vino por la web.
//   PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET  credenciales de la app REST de Carlos V
//   PAYPAL_ENV=live                         producción; cualquier otro valor = sandbox (QA)
// Flujo: crearPedido → el alumno aprueba en PayPal → vuelve a /api/pago/paypal → capturar.
// Sin captura no se cobra nada, así que el pedido abandonado no deja dinero sin registrar.
// ============================================================

import { query } from "./pg";
import { avisarZoho } from "./grupos/zoho";

export const paypalConfigurado = () => !!(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET);
const base = () => (process.env.PAYPAL_ENV === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com");

const LOCALES: Record<string, string> = { es: "es-ES", en: "en-GB", fr: "fr-FR", pt: "pt-PT", de: "de-DE", it: "it-IT", zh: "zh-CN", ja: "ja-JP", ru: "ru-RU", ko: "ko-KR", sv: "sv-SE" };

async function token(): Promise<string> {
  const basic = Buffer.from(`${process.env.PAYPAL_CLIENT_ID}:${process.env.PAYPAL_CLIENT_SECRET}`).toString("base64");
  const r = await fetch(`${base()}/v1/oauth2/token`, {
    method: "POST",
    headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
  });
  const d = await r.json();
  if (!r.ok || !d.access_token) throw new Error(`paypal_token ${r.status}`);
  return d.access_token;
}

export type Pedido = {
  producto: "certificado_nivel" | "reserva_curso" | "grupo_plazo"; // grupo_plazo: gestor de grupos (detalle: programa, participante, plazo)
  importe: number; // euros, calculado en el servidor
  descripcion: string;
  idZoho?: string | null;
  email?: string | null;
  detalle?: Record<string, unknown>;
  lang?: string;
  origin: string;
  cancelar: string; // ruta de vuelta si cancela, p. ej. /evaluacion?pago=cancel
};

/** Crea el pedido en PayPal, lo apunta como «creado» y devuelve la URL donde el alumno paga. */
export async function crearPedido(p: Pedido): Promise<{ id: string; url: string }> {
  const valor = p.importe.toFixed(2);
  const referencia = (p.idZoho || p.email || "").slice(0, 127);
  const r = await fetch(`${base()}/v2/checkout/orders`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [{
        reference_id: p.producto,
        custom_id: referencia || undefined,
        description: p.descripcion.slice(0, 127),
        amount: { currency_code: "EUR", value: valor },
      }],
      payment_source: { paypal: { experience_context: {
        brand_name: "Carlos V Education",
        locale: LOCALES[p.lang ?? "es"],
        shipping_preference: "NO_SHIPPING",
        user_action: "PAY_NOW",
        return_url: `${p.origin}/api/pago/paypal`,
        cancel_url: `${p.origin}${p.cancelar}`,
      } } },
    }),
  });
  const d = await r.json();
  const url = d.links?.find((l: { rel: string }) => l.rel === "payer-action")?.href;
  if (!r.ok || !d.id || !url) throw new Error(`paypal_pedido ${r.status} ${d?.name ?? ""}`);
  await query(
    `insert into pagos (id, pasarela, producto, id_zoho, email, importe, detalle) values ($1, 'paypal', $2, $3, $4, $5, $6)`,
    [d.id, p.producto, p.idZoho || null, p.email?.trim().toLowerCase() || null, valor, JSON.stringify(p.detalle ?? {})]
  );
  return { id: d.id, url };
}

/** Captura un pedido aprobado. Solo lo da por pagado si PayPal cobró el importe exacto que apuntamos. */
export async function capturar(id: string): Promise<"pagado" | "error"> {
  const [pago] = await query(`select * from pagos where id = $1`, [id]);
  if (!pago) return "error";
  if (pago.estado === "pagado") return "pagado"; // recarga de la página de vuelta
  const r = await fetch(`${base()}/v2/checkout/orders/${encodeURIComponent(id)}/capture`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json", "PayPal-Request-Id": `captura-${id}` },
    body: "{}",
  });
  const d = await r.json();
  const c = d.purchase_units?.[0]?.payments?.captures?.[0];
  const ok = r.ok && d.status === "COMPLETED" && c?.status === "COMPLETED" &&
    c.amount?.currency_code === "EUR" && Number(c.amount?.value) === Number(pago.importe);
  if (!ok) {
    console.error("[paypal] captura no válida", id, r.status, d?.status ?? d?.name, c?.status);
    await query(`update pagos set estado = 'error', updated_at = now() where id = $1 and estado <> 'pagado'`, [id]);
    return "error";
  }
  await query(`update pagos set estado = 'pagado', captura_id = $2, pagado_at = now(), updated_at = now() where id = $1`, [id, c.id]);
  if (pago.producto === "grupo_plazo") await avisarZoho("pago", id); // → Cobros en Zoho (lib/grupos/zoho.ts)
  return "pagado";
}

const pago = (r: Record<string, any>) => ({ // eslint-disable-line @typescript-eslint/no-explicit-any
  id: r.id, pasarela: r.pasarela, producto: r.producto, estado: r.estado,
  importe: Number(r.importe), moneda: "EUR", id_zoho: r.id_zoho, email: r.email, detalle: r.detalle,
  creado: new Date(r.created_at).toISOString(), pagado: r.pagado_at ? new Date(r.pagado_at).toISOString() : null,
});

/** Pagos cobrados para la API v1, en orden de cobro. `ref` filtra por ID de Zoho o email. */
export async function listarPagos(desde: Date | null, ref: string | null, limite: number, offset: number) {
  const rows = await query(
    `select * from pagos where estado = 'pagado' and ($1::timestamptz is null or pagado_at >= $1)
       and ($2::text is null or id_zoho = $2 or email = lower($2))
     order by pagado_at, id limit $3 offset $4`,
    [desde, ref, limite, offset]
  );
  return rows.map(pago);
}
