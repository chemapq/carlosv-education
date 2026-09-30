"use client";

import { useState } from "react";
import { useI18n } from "@/lib/i18n";

// Programas reales de Carlos V Education (carlosveducation.es)
const PROGRAMS = [
  { icon: "🇪🇸", key: "prog.intensive" },
  { icon: "🏫", key: "prog.year" },
  { icon: "📜", key: "prog.exam" },
  { icon: "🎓", key: "prog.uni" },
  { icon: "🇪🇺", key: "prog.erasmus" },
  { icon: "👩‍🏫", key: "prog.teacher" },
];

const ACCRED = ["FEDELE", "SIELE", "Cambridge English", "CILS", "TELC"];
const WHATSAPP = "34639282140";
const PHONE = "+34 910 051 111";
const EMAIL = "info@carlosveducation.com";

export function Programas() {
  const { t, lang } = useI18n();
  const [paying, setPaying] = useState(false);

  const pay = async () => {
    setPaying(true);
    try {
      const r = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lang, origin: window.location.origin }),
      });
      const data = await r.json();
      if (data?.url) {
        window.location.href = data.url;
        return;
      }
    } catch {
      /* Stripe no configurado o error → caemos al flujo de evaluación */
    }
    window.location.href = "/empezar";
  };

  const waHref = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(
    "Hola, quiero información sobre los programas de Carlos V Education."
  )}`;

  return (
    <>
      {/* ---------------- PROGRAMAS PRESENCIALES ---------------- */}
      <section id="programas" className="container-cve py-16 md:py-20">
        <p className="eyebrow text-brand">{t("svc2.eyebrow")}</p>
        <h2 className="display-lg mt-2 max-w-2xl">{t("svc2.title")}</h2>
        <p className="mt-3 max-w-xl text-ink-soft">{t("svc2.lead")}</p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PROGRAMS.map((p) => (
            <div key={p.key} className="card flex items-center gap-4 p-5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--color-bone)] text-2xl">
                {p.icon}
              </span>
              <span className="font-medium">{t(p.key)}</span>
            </div>
          ))}
        </div>

        <div className="mt-10">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">{t("svc2.accred")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {ACCRED.map((a) => (
              <span key={a} className="chip !text-xs !normal-case !tracking-normal">
                {a}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- CTA CONTRATACIÓN ---------------- */}
      <section id="contratar" className="bg-[var(--color-bone)] py-16 md:py-20">
        <div className="container-cve">
          <h2 className="display-lg max-w-2xl">{t("cta.title")}</h2>
          <p className="mt-3 max-w-xl text-ink-soft">{t("cta.lead")}</p>

          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {/* Pagar en tiempo real */}
            <div className="card flex flex-col p-7">
              <span className="text-3xl">💳</span>
              <h3 className="mt-4 text-xl font-medium">{t("cta.payTitle")}</h3>
              <p className="mt-2 text-sm text-ink-soft">{t("cta.payDesc")}</p>
              <button onClick={pay} disabled={paying} className="btn btn-primary mt-6 self-start">
                {paying ? "…" : `${t("cta.payBtn")} →`}
              </button>
            </div>

            {/* Hablar con un asesor */}
            <div className="card flex flex-col p-7">
              <span className="text-3xl">💬</span>
              <h3 className="mt-4 text-xl font-medium">{t("cta.advTitle")}</h3>
              <p className="mt-2 text-sm text-ink-soft">{t("cta.advDesc")}</p>
              <a href={waHref} target="_blank" rel="noopener" className="btn btn-dark mt-6 self-start">
                {t("cta.advBtn")}
              </a>
            </div>
          </div>

          <p className="mt-6 text-sm text-ink-soft">
            📞 <a href={`tel:${PHONE.replace(/\s/g, "")}`} className="hover:text-ink">{PHONE}</a> · ✉️{" "}
            <a href={`mailto:${EMAIL}`} className="hover:text-ink">{EMAIL}</a> · 📍 Madrid · Sevilla · Málaga
          </p>
        </div>
      </section>
    </>
  );
}
