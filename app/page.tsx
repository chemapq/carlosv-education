/* eslint-disable @next/next/no-img-element */
"use client";

import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { Orientacion } from "@/components/Orientacion";
import { Programas } from "@/components/Programas";
import { WelcomeGate } from "@/components/WelcomeGate";
import { Lion } from "@/components/Logo";
import { useI18n } from "@/lib/i18n";

export default function Home() {
  const { t } = useI18n();

  const services = [
    { icon: "📝", title: t("svc.assess.title"), desc: t("svc.assess.desc"), href: "/empezar" },
    { icon: "🎙️", title: t("svc.voice.title"), desc: t("svc.voice.desc"), href: "/empezar" },
    { icon: "🧭", title: t("svc.route.title"), desc: t("svc.route.desc"), href: "/orientacion" },
  ];

  const titleWords = t("hero.title").split(" ");

  return (
    <>
      <WelcomeGate />
      <SiteHeader />

      {/* ---------------- HERO ---------------- */}
      <section className="relative overflow-hidden bg-[var(--color-bone)]">
        <Lion size={620} className="lion-water -right-24 -top-24 hidden md:block" />
        <div className="container-cve relative grid gap-10 py-16 md:grid-cols-[1.15fr_.85fr] md:py-24">
          <div className="rise">
            <span className="eyebrow text-brand">{t("hero.eyebrow")}</span>
            <h1 className="display-xl mt-4">
              {titleWords.slice(0, -1).join(" ")}{" "}
              <span className="text-brand">{titleWords.slice(-1)}</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-ink-soft">{t("hero.sub")}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/empezar" className="btn btn-primary text-base">
                {t("hero.cta1")} · {t("common.free")}
              </Link>
              <Link href="/orientacion" className="btn btn-ghost text-base">
                {t("hero.cta2")}
              </Link>
            </div>

            <div className="mt-10 flex items-center gap-6">
              {[
                { n: "A1–C2", l: t("hero.stat1") },
                { n: "13", l: t("hero.stat2") },
              ].map((s, i) => (
                <div key={i} className="border-s-2 border-brand ps-3">
                  <div className="font-display text-3xl leading-none">{s.n}</div>
                  <div className="mt-1 text-xs text-ink-soft">{s.l}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Banner de marca */}
          <div className="rise-2 self-center">
            <img
              src="/brand/hero-espanol.png"
              alt="Carlos V Education — Español para extranjeros"
              width={1402}
              height={1122}
              className="w-full rounded-[1.4rem] border border-[var(--color-line)] shadow-[0_30px_60px_-30px_rgba(184,27,25,.45)]"
            />
          </div>
        </div>
      </section>

      {/* ---------------- CERVANTES ---------------- */}
      <section id="cervantes" className="border-y border-[var(--color-line)] bg-white">
        <div className="container-cve flex flex-col items-center gap-5 py-8 text-center md:flex-row md:text-start">
          <div>
            <span className="eyebrow text-brand">{t("cervantes.badge")}</span>
            <p className="mt-1.5 text-sm text-ink-soft md:text-base">{t("cervantes.line")}</p>
          </div>
        </div>
      </section>

      {/* ---------------- SERVICIOS ---------------- */}
      <section id="rutas" className="container-cve py-16 md:py-20">
        <p className="eyebrow text-brand">{t("section.services.eyebrow")}</p>
        <h2 className="display-lg mt-2 max-w-2xl">{t("section.services.title")}</h2>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {services.map((s, i) => (
            <Link
              key={i}
              href={s.href}
              className="card group p-7 transition hover:-translate-y-1 hover:shadow-[0_28px_50px_-28px_rgba(184,27,25,.4)]"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-bone)] text-2xl">{s.icon}</div>
              <h3 className="mt-5 text-xl font-medium">{s.title}</h3>
              <p className="mt-2 text-sm text-ink-soft">{s.desc}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-sm text-brand opacity-0 transition group-hover:opacity-100">
                {t("nav.start")} →
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* ---------------- PROGRAMAS + CONTRATACIÓN ---------------- */}
      <Programas />

      {/* ---------------- ORIENTACIÓN ---------------- */}
      <section id="orientacion" className="bg-[var(--color-bone)] py-16 md:py-20">
        <div className="container-cve">
          <Orientacion />
        </div>
      </section>

      <SiteFooter />
    </>
  );
}
