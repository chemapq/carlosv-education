#!/usr/bin/env node
/**
 * Crea en Stripe un cupón del 100% y un código promocional que cubre los 9,90 €.
 * El checkout ya envía allow_promotion_codes:true, así que el alumno solo tiene
 * que escribir este código en la pantalla de pago y el total queda en 0 €.
 *
 * Uso:
 *   STRIPE_SECRET_KEY=sk_live_xxx node scripts/stripe-setup.mjs [CODIGO] [MAX_USOS]
 *
 * Ej.:  STRIPE_SECRET_KEY=sk_test_... node scripts/stripe-setup.mjs CARLOSV100 200
 */

const KEY = process.env.STRIPE_SECRET_KEY;
const CODE = (process.argv[2] || "CARLOSV100").toUpperCase();
const MAX = process.argv[3]; // opcional: nº máximo de canjes

if (!KEY) {
  console.error("Falta STRIPE_SECRET_KEY en el entorno.");
  process.exit(1);
}

async function stripe(path, body) {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(body).toString(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || JSON.stringify(data));
  return data;
}

const main = async () => {
  // 1) Cupón del 100% (un solo uso por compra)
  const coupon = await stripe("coupons", {
    percent_off: "100",
    duration: "once",
    name: "Beca Carlos V (100%)",
  });
  console.log("✓ Cupón creado:", coupon.id, "(100% off)");

  // 2) Código promocional legible asociado al cupón
  const promoBody = { coupon: coupon.id, code: CODE };
  if (MAX) promoBody.max_redemptions = String(MAX);
  const promo = await stripe("promotion_codes", promoBody);

  console.log("✓ Código promocional creado:", promo.code);
  console.log("\nListo. En el checkout, introducir el código:", promo.code, "→ paga 0 €.");
  if (MAX) console.log("Usos máximos:", MAX);
};

main().catch((e) => {
  console.error("Error:", e.message);
  process.exit(1);
});
