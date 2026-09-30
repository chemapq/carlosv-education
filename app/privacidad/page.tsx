"use client";

import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { useI18n } from "@/lib/i18n";

const CONTACT_EMAIL = "info@carlosveducation.com";
const WHATSAPP = "34639282140";

const SECTIONS = [
  { icon: "🗂️", t: "priv.s1t", b: "priv.s1b" },
  { icon: "🎯", t: "priv.s2t", b: "priv.s2b" },
  { icon: "🔒", t: "priv.s3t", b: "priv.s3b" },
  { icon: "⚖️", t: "priv.s4t", b: "priv.s4b" },
];

export default function PrivacidadPage() {
  const { t, dir } = useI18n();
  return (
    <div dir={dir}>
      <SiteHeader />
      <div className="container-cve max-w-3xl py-12 md:py-16">
        <span className="eyebrow text-brand">{t("priv.eyebrow")}</span>
        <h1 className="display-lg mt-2">{t("priv.title")}</h1>
        <p className="mt-4 text-lg text-ink-soft">{t("priv.intro")}</p>

        <div className="mt-8 space-y-4">
          {SECTIONS.map((s, i) => (
            <div key={i} className="card p-6">
              <div className="flex items-start gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--color-brand-50)] text-xl">{s.icon}</span>
                <div>
                  <h2 className="text-lg font-medium">{t(s.t)}</h2>
                  <p className="mt-1.5 text-sm text-ink-soft">{t(s.b)}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="card mt-6 border-brand/30 bg-[var(--color-bone)] p-6">
          <h2 className="text-lg font-medium">{t("priv.contactT")}</h2>
          <p className="mt-1.5 text-sm text-ink-soft">{t("priv.contactB")}</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <a href={`mailto:${CONTACT_EMAIL}`} className="btn btn-primary !py-2 !px-4 text-sm">✉️ {CONTACT_EMAIL}</a>
            <a href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noopener" className="btn btn-ghost !py-2 !px-4 text-sm">WhatsApp</a>
          </div>
        </div>

        <p className="mt-6 text-xs text-ink-soft">{t("priv.disclaimer")}</p>
      </div>
      <SiteFooter />
    </div>
  );
}
