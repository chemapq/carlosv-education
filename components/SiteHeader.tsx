"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "./Logo";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/useAuth";

export function SiteHeader() {
  const { t } = useI18n();
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const pathname = usePathname() ?? "";
  const panelHref = user?.role === "admin" || user?.role === "superadmin" ? "/admin" : user?.role === "grupo" ? "/grupos" : "/panel";
  // Evaluación, Orientación y «Evaluar mi español» son del evaluador: solo para visitantes y alumnos. No los ven el
  // equipo (admin, superadmin), las cuentas del gestor ni nadie dentro de las páginas del gestor de grupos.
  const enGestor = /^\/(grupos|programa|admin\/grupos)(\/|$)/.test(pathname);
  const delEvaluador = !enGestor && !["admin", "superadmin", "grupo"].includes(user?.role ?? "");

  const navLinks = delEvaluador && (
    <>
      {/* Fase 1 (Juan Antonio): solo Evaluación y Orientación. Acreditación y Rutas formativas, en 1-1,5 años.
          Evaluación va directa al test adaptativo (entrada principal desde el 1/10); el clásico sigue en /evaluacion
          para la fase 2 (expresión) y la certificación. /empezar abre el chat de prospección y se confundía con Orientación. */}
      <Link href="/test-adaptativo" onClick={() => setOpen(false)} className="hover:text-ink transition">{t("nav.assess")}</Link>
      <Link href="/orientacion" onClick={() => setOpen(false)} className="hover:text-ink transition">{t("nav.orientation")}</Link>
    </>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--color-line)] bg-white/90 backdrop-blur-md">
      <div className="container-cve flex h-16 items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            try {
              localStorage.removeItem("cve_welcomed");
            } catch {}
            window.location.href = "/";
          }}
          className="flex items-center"
          aria-label="Carlos V Education"
        >
          <Logo height={32} />
        </button>

        {/* Nav desktop */}
        <nav className="hidden items-center gap-7 text-sm text-ink-soft md:flex">{navLinks}</nav>

        <div className="flex items-center gap-2">
          <LanguageSwitcher compact />
          {/* Acciones desktop */}
          <div className="hidden items-center gap-2 md:flex">
            {user ? (
              <>
                <Link href={panelHref} className="text-sm text-ink-soft hover:text-ink">{t("auth.myPanel")}</Link>
                <button onClick={logout} className="btn btn-ghost !py-2 !px-4 text-sm">{t("auth.logout")}</button>
              </>
            ) : (
              <Link href="/acceder" className="text-sm text-ink-soft hover:text-ink">{t("auth.access")}</Link>
            )}
            {delEvaluador && <Link href="/empezar" className="btn btn-primary !py-2 !px-4 text-sm">{t("nav.start")}</Link>}
          </div>

          {/* Hamburguesa móvil */}
          <button
            onClick={() => setOpen((o) => !o)}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--color-line)] md:hidden"
            aria-label="Menú"
            aria-expanded={open}
          >
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              {open ? (
                <path d="M4 4l10 10M14 4L4 14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              ) : (
                <path d="M3 5h12M3 9h12M3 13h12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* Panel móvil */}
      {open && (
        <div className="border-t border-[var(--color-line)] bg-white md:hidden">
          <nav className="container-cve flex flex-col gap-1 py-3 text-ink-soft">
            {navLinks && <div className="flex flex-col gap-3 py-2">{navLinks}</div>}
            {navLinks && <div className="hairline my-1" />}
            {user ? (
              <>
                <Link href={panelHref} onClick={() => setOpen(false)} className="py-2 hover:text-ink">{t("auth.myPanel")}</Link>
                <button onClick={() => { setOpen(false); logout(); }} className="py-2 text-start hover:text-ink">{t("auth.logout")}</button>
              </>
            ) : (
              <Link href="/acceder" onClick={() => setOpen(false)} className="py-2 hover:text-ink">{t("auth.access")}</Link>
            )}
            {delEvaluador && <Link href="/empezar" onClick={() => setOpen(false)} className="btn btn-primary mt-2 text-sm">{t("nav.start")}</Link>}
          </nav>
        </div>
      )}
    </header>
  );
}
