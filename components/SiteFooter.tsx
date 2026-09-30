"use client";

import { Logo } from "./Logo";
import { useI18n } from "@/lib/i18n";

export function SiteFooter() {
  const { t } = useI18n();
  return (
    <footer className="mt-24 border-t border-[var(--color-line)] bg-[var(--color-bone)]">
      <div className="container-cve flex flex-col gap-6 py-10 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-3">
          <Logo height={30} />
          <p className="max-w-sm text-sm text-ink-soft">
            {t("cervantes.line")}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex flex-col gap-1 text-sm text-ink-soft">
            <span className="font-medium text-ink">{t("footer.accredited")}</span>
            <a href="https://www.carlosveducation.es/" target="_blank" rel="noopener" className="hover:text-ink transition">
              carlosveducation.es ↗
            </a>
          </div>
        </div>
      </div>
      <div className="border-t border-[var(--color-line)]">
        <div className="container-cve py-4 text-xs text-ink-soft">
          © {new Date().getFullYear()} Carlos V Education · Idiomas Carlos V
        </div>
      </div>
    </footer>
  );
}
