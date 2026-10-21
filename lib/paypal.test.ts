// Pago con PayPal contra un PayPal simulado (fetch falso) y Postgres en memoria. Ejecutar: npm test
import assert from "node:assert/strict";
import { usarBaseDePrueba } from "./pg";
import { crearPedido, capturar, listarPagos } from "./paypal";

usarBaseDePrueba();
process.env.PAYPAL_CLIENT_ID = "id";
process.env.PAYPAL_CLIENT_SECRET = "secreto";

let cobrado = "9.90"; // lo que PayPal dice haber capturado
const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { "Content-Type": "application/json" } });
globalThis.fetch = (async (url: string, init?: RequestInit) => {
  if (url.endsWith("/v1/oauth2/token")) return json({ access_token: "t" });
  if (url.endsWith("/v2/checkout/orders")) {
    const b = JSON.parse(String(init?.body));
    assert.equal(b.purchase_units[0].custom_id, "ZOHO-1", "la referencia es el ID de Zoho");
    const id = b.purchase_units[0].amount.value === "9.90" ? "PEDIDO1" : "PEDIDO2";
    return json({ id, links: [{ rel: "payer-action", href: `https://paypal.test/${id}` }] }, 201);
  }
  if (url.includes("/capture")) {
    return json({ status: "COMPLETED", purchase_units: [{ payments: { captures: [{ id: "CAP", status: "COMPLETED", amount: { currency_code: "EUR", value: cobrado } }] } }] }, 201);
  }
  throw new Error(`fetch inesperado ${url}`);
}) as typeof fetch;

(async () => {
  const base = { idZoho: "ZOHO-1", origin: "https://x", cancelar: "/evaluacion?pago=cancel" };
  const p = await crearPedido({ ...base, producto: "certificado_nivel", importe: 9.9, descripcion: "Certificado" });
  assert.equal(p.url, "https://paypal.test/PEDIDO1");
  assert.equal((await listarPagos(null, null, 100, 0)).length, 0, "un pedido sin capturar no cuenta como pagado");

  assert.equal(await capturar("PEDIDO1"), "pagado");
  assert.equal(await capturar("PEDIDO1"), "pagado", "recargar la vuelta no vuelve a capturar");
  const [pago] = await listarPagos(null, "ZOHO-1", 100, 0);
  assert.equal(pago.importe, 9.9);
  assert.equal(pago.producto, "certificado_nivel");

  // Si PayPal captura otro importe del que apuntamos, no se da por pagado.
  await crearPedido({ ...base, producto: "reserva_curso", importe: 450, descripcion: "Curso" });
  cobrado = "1.00";
  assert.equal(await capturar("PEDIDO2"), "error");
  assert.equal(await capturar("NO-EXISTE"), "error");
  assert.equal((await listarPagos(null, null, 100, 0)).length, 1);

  console.log("paypal.test: ok");
})().catch((e) => { console.error(e); process.exit(1); });
