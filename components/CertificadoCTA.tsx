"use client";

import { useState } from "react";
import { useI18n } from "@/lib/i18n";

/**
 * CTA de pago del certificado (9,90 €) vía Stripe Checkout.
 * El checkout lleva `allow_promotion_codes`, así que un código del 100%
 * cubre el importe. Si Stripe no está configurado, el botón informa y queda
 * deshabilitado (no rompe el flujo gratuito).
 */
export function CertificadoCTA({ email, name }: { email?: string; name?: string }) {
  const { t, lang } = useI18n();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const go = async () => {
    setLoading(true);
    setError(null);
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
      setError(data.configured === false ? "stripe_off" : data.error || "error");
    } catch {
      setError("error");
    }
    setLoading(false);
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

      {error === "stripe_off" && (
        <p className="mt-2 text-xs text-ink-soft">⚙️ Stripe no configurado (define STRIPE_SECRET_KEY).</p>
      )}
      {error && error !== "stripe_off" && (
        <p className="mt-2 text-xs text-brand">⚠️ {error}</p>
      )}
    </div>
  );
}
