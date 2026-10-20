"use client";

import { useState } from "react";
import { useI18n } from "@/lib/i18n";

/**
 * CTA de pago del certificado (9,90 €) vía Stripe Checkout.
 * El checkout lleva `allow_promotion_codes`, así que un código del 100%
 * cubre el importe. Sin pasarela configurada (o si falla) se pide por WhatsApp
 * al equipo de Carlos V, igual que la reserva de cursos.
 */
const WHATSAPP = "34639282140";

export function CertificadoCTA({ email, name }: { email?: string; name?: string }) {
  const { t, lang } = useI18n();
  const [loading, setLoading] = useState(false);

  const go = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ origin: window.location.origin, lang, email, name }),
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url; // → Stripe Checkout (con campo de código)
        return;
      }
    } catch {}
    const msg = encodeURIComponent("Hola, quiero obtener el certificado de nivel MCER de Carlos V Education (9,90 €).");
    window.location.href = `https://wa.me/${WHATSAPP}?text=${msg}`;
  };

  return (
    <div className="card border-2 !border-brand/30 p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xl">🎓</span>
            <h2 className="text-lg font-medium">{t("pay.title")}</h2>
          </div>
          <p className="mt-2 text-sm text-ink-soft">{t("pay.desc")}</p>
        </div>
        <div className="shrink-0 text-end">
          <div className="font-display text-3xl leading-none text-brand">9,90 €</div>
        </div>
      </div>

      <button onClick={go} disabled={loading} className="btn btn-primary mt-4">
        {loading ? `… ${t("pay.loading")}` : t("pay.cta")}
      </button>

      <p className="mt-3 flex items-center gap-1.5 text-xs text-ink-soft">
        <span>🏷️</span> {t("pay.code")}
      </p>
    </div>
  );
}
