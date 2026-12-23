"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/useAuth";
import { tr } from "@/lib/adaptiveI18n";

export default function PanelPage() {
  const { t, dir, lang } = useI18n();
  const { user, loading, refresh } = useAuth();
  const router = useRouter();
  const [zoom, setZoom] = useState<string | null>(null); // imagen ampliada (DNI / selfie)

  // Datos frescos al entrar (verificación de identidad e historial recién guardados)
  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!loading && !user) router.push("/acceder");
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div dir={dir}>
        <SiteHeader />
        <div className="container-cve py-20 text-center text-ink-soft">…</div>
      </div>
    );
  }

  const objLabel = user.profile?.objective ? t(`obj.${user.profile.objective}`) : "—";
  const level = user.result?.level;
  const history = (user.results && user.results.length ? user.results : user.result ? [user.result] : []).slice().reverse();

  // Escrita y oral pendientes: no las ha hecho desde su último test (Carlos V, 23/12/2026: no había cómo retomarlas).
  const faltaFase2 = !!level && !(user.profile?.fase2At && user.profile.fase2At >= (user.result?.at ?? ""));

  const services = [
    { icon: "📚", title: t("panel.svcFormacion"), desc: t("panel.svcFormacionDesc") },
    { icon: "🧭", title: t("panel.svcPlan"), desc: t("panel.svcPlanDesc") },
    { icon: "📁", title: t("panel.svcDocs"), desc: t("panel.svcDocsDesc") },
  ];

  return (
    <div dir={dir}>
      <SiteHeader />
      <div className="container-cve max-w-4xl py-10 md:py-14">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="eyebrow text-brand">{t("panel.title")}</p>
            <h1 className="display-lg mt-1">
              {t("panel.welcome")}, {user.name || user.email.split("@")[0]}
            </h1>
          </div>
        </div>

        {/* Resumen */}
        <div className="mt-7 grid gap-4 sm:grid-cols-3">
          <div className="card p-5">
            <div className="text-sm text-ink-soft">{t("panel.myLevel")}</div>
            {level ? (
              <div className="mt-1 font-display text-4xl text-brand">{level}</div>
            ) : (
              <Link href="/empezar" className="mt-2 inline-block text-sm text-brand underline">{t("panel.doTest")} →</Link>
            )}
          </div>
          <div className="card p-5">
            <div className="text-sm text-ink-soft">{t("panel.myObjective")}</div>
            <div className="mt-1 font-medium">{objLabel}</div>
          </div>
          {/* Lo primero es ver qué puede contratar (petición de CV, 15/9); la cotización queda como secundaria. */}
          <div className="card flex flex-col justify-between gap-2 p-5">
            <div className="text-sm text-ink-soft">{t("pay.title")}</div>
            {level && (
              <Link href="/recomendacion" className="btn btn-primary !py-2 text-sm">
                {t("panel.seeCourses")} →
              </Link>
            )}
            <a href="/api/quote" target="_blank" rel="noopener" className="btn btn-ghost !py-2 text-sm">
              📄 {t("panel.quote")}
            </a>
          </div>
        </div>

        {/* Identidad verificada (última) — DNI + selfie */}
        {user.profile?.idVerification && (user.profile.idVerification.doc || user.profile.idVerification.photo) && (
          <div className="card mt-6 p-6">
            <div className="mb-3 flex items-center gap-2">
              <span className="chip !border-emerald-300 text-emerald-600">✓ {t("proctor.verified")}</span>
              {user.profile.idVerification.at && (
                <span className="text-xs text-ink-soft">{new Date(user.profile.idVerification.at).toLocaleDateString()}</span>
              )}
            </div>
            <div className="flex flex-wrap items-end gap-4">
              {user.profile.idVerification.doc && (
                <button type="button" onClick={() => setZoom(user.profile?.idVerification?.doc ?? null)} className="text-start">
                  <span className="mb-1 block text-xs text-ink-soft">📄 {t("proctor.docCaptured")}</span>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={user.profile.idVerification.doc} alt={t("proctor.docCaptured")} className="h-24 w-40 rounded-xl border border-[var(--color-line)] object-cover transition hover:opacity-80" />
                </button>
              )}
              {user.profile.idVerification.photo && (
                <button type="button" onClick={() => setZoom(user.profile?.idVerification?.photo ?? null)} className="text-start">
                  <span className="mb-1 block text-xs text-ink-soft">🪪 {t("panel.idSelfie")}</span>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={user.profile.idVerification.photo} alt={t("panel.idSelfie")} className="h-24 w-24 rounded-xl object-cover transition hover:opacity-80" />
                </button>
              )}
            </div>
            <p className="mt-3 text-xs text-ink-soft">{t("panel.idNote")}</p>
          </div>
        )}

        {/* Historial de tests (avance) */}
        <h2 className="display-lg mt-10">{t("panel.history")}</h2>
        {history.length ? (
          <div className="mt-4 space-y-2">
            {history.map((r, i) => (
              <div key={i} className="card flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--color-brand-50)] font-display text-xl text-brand">
                    {r.level || "—"}
                  </span>
                  <div>
                    {(r.type === "cert" || r.proctor?.verified) && (
                      <div className="mb-0.5 flex flex-wrap items-center gap-1.5">
                        {r.type === "cert" && <span className="chip !border-brand !py-0.5 !text-[10px] text-brand">MCER</span>}
                        {r.proctor?.verified && (
                          <span className="chip !border-emerald-300 !py-0.5 !text-[10px] text-emerald-600">✓ {t("proctor.verified")}</span>
                        )}
                        {r.proctor?.doc && (
                          <span className="chip !border-emerald-300 !py-0.5 !text-[10px] text-emerald-600">📄 {t("proctor.docCaptured")}</span>
                        )}
                        {r.proctor?.biometric && (
                          <span className="chip !border-emerald-300 !py-0.5 !text-[10px] text-emerald-600">🔬 {t("proctor.biometric")}</span>
                        )}
                      </div>
                    )}
                    <div className="text-xs text-ink-soft">{r.at ? new Date(r.at).toLocaleDateString() : ""}</div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-xs text-ink-soft">
                  {typeof r.grammarPercent === "number" && (
                    <span>{t("panel.grammar")}: <b className="text-ink">{r.grammarPercent}%</b></span>
                  )}
                  {typeof r.pronunciation === "number" && (
                    <span>{t("res.pronunciation")}: <b className="text-ink">{r.pronunciation}%</b></span>
                  )}
                  {r.proctor?.doc && (
                    <button type="button" onClick={() => setZoom(r.proctor?.doc ?? null)} className="shrink-0" title={t("proctor.docCaptured")}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={r.proctor.doc} alt={t("proctor.docCaptured")} className="h-10 w-16 rounded-lg border border-[var(--color-line)] object-cover transition hover:opacity-80" />
                    </button>
                  )}
                  {r.proctor?.photo && (
                    <button type="button" onClick={() => setZoom(r.proctor?.photo ?? null)} className="shrink-0" title={t("proctor.verified")}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={r.proctor.photo} alt={t("proctor.verified")} className="h-10 w-10 rounded-lg object-cover transition hover:opacity-80" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-ink-soft">{t("panel.noHistory")}</p>
        )}

        {/* Servicios */}
        <h2 className="display-lg mt-10">{t("panel.services")}</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {services.map((s, i) => (
            <div key={i} className="card p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-bone)] text-2xl">{s.icon}</div>
              <h3 className="mt-4 text-lg font-medium">{s.title}</h3>
              <p className="mt-1 text-sm text-ink-soft">{s.desc}</p>
              <span className="mt-3 inline-block rounded-full bg-[var(--color-bone)] px-3 py-1 text-xs text-ink-soft">{t("panel.soon")}</span>
            </div>
          ))}
        </div>

        {!level && (
          <div className="mt-8">
            <Link href="/empezar" className="btn btn-primary">{t("panel.doTest")} →</Link>
          </div>
        )}
        {level && (
          <div className="mt-8 flex flex-wrap gap-3">
            {faltaFase2 && <Link href="/produccion" className="btn btn-primary">✍️ {tr(lang, "ctaProduccion")}</Link>}
            <Link href="/test-adaptativo" className="btn btn-ghost">{t("panel.retest")}</Link>
          </div>
        )}
      </div>

      {/* Visor ampliado de DNI / selfie */}
      {zoom && (
        <div onClick={() => setZoom(null)} className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={zoom} alt="" className="max-h-[85vh] max-w-full rounded-xl object-contain shadow-2xl" />
          <button
            onClick={() => setZoom(null)}
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-lg text-ink"
            aria-label={t("proctor.back")}
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
