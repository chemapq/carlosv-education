"use client";

import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { useI18n } from "@/lib/i18n";

export default function GraciasPage() {
  const { t, dir } = useI18n();
  return (
    <div dir={dir}>
      <SiteHeader />
      <div className="container-cve max-w-xl py-16 md:py-24 text-center">
        <div className="mx-auto mb-6 w-fit">
        </div>
        <div className="mb-4 text-4xl">✅</div>
        <h1 className="display-lg">{t("pay.thanksTitle")}</h1>
        <p className="mt-3 text-ink-soft">{t("pay.thanksDesc")}</p>
        <Link href="/" className="btn btn-primary mt-8">
          {t("pay.back")}
        </Link>
      </div>
    </div>
  );
}
