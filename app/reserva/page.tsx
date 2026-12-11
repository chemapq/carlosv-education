"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/useAuth";
import { getCourse, SEDES } from "@/lib/courses";
import { useDelNavegador } from "@/lib/navegador";

type Reserva = {
  courseId: string;
  courseName: string;
  weeks: number | null;
  sedeId: string;
  level: string;
  objective: string;
  price: number | null;
};

const WHATSAPP = "34639282140";

function nextMondays(count: number): Date[] {
  const out: Date[] = [];
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  const add = ((1 - d.getDay() + 7) % 7) || 7;
  d.setDate(d.getDate() + add);
  for (let i = 0; i < count; i++) {
    out.push(new Date(d));
    d.setDate(d.getDate() + 7);
  }
  return out;
}

export default function ReservaPage() {
  const { t, lang, dir } = useI18n();
  const { user } = useAuth();
  const router = useRouter();

  const reservaGuardada = useDelNavegador(() => localStorage.getItem("cve_reserva"), null);
  const r = useMemo<Reserva | null>(() => {
    try {
      return reservaGuardada ? JSON.parse(reservaGuardada) : null;
    } catch {
      return null;
    }
  }, [reservaGuardada]);
  const [startIdx, setStartIdx] = useState(0);
  const [alojamiento, setAlojamiento] = useState(false);
  const [paying, setPaying] = useState(false);
  const [err, setErr] = useState(false);

  const mondays = useMemo(() => nextMondays(8), []);
  const sede = SEDES.find((s) => s.id === r?.sedeId);
  void getCourse;

  const wWord = (n: number) => (n === 1 ? t("common.week") : t("common.weeks"));
  const dfmt = (d: Date) => new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "es-ES", { weekday: "short", day: "numeric", month: "short" }).format(d);
  const cfmt = (n: number) => new Intl.NumberFormat(lang === "en" ? "en-GB" : "es-ES", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);

  const start = mondays[startIdx];
  const end = useMemo(() => {
    if (!start || !r?.weeks) return null;
    const e = new Date(start);
    e.setDate(e.getDate() + (r.weeks - 1) * 7 + 4);
    return e;
  }, [start, r]);

  async function pay() {
    if (!r || !sede) return;
    setErr(false);
    setPaying(true);
    try {
      const res = await fetch("/api/checkout-curso", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId: r.courseId,
          sedeId: r.sedeId,
          weeks: r.weeks ?? 1,
          startDate: start ? dfmt(start) : undefined,
          email: user?.email,
          name: user?.name,
          lang,
          origin: typeof window !== "undefined" ? window.location.origin : undefined,
          alojamiento,
          idZoho: localStorage.getItem("cve_zoho_id"),
        }),
      });
      const d = await res.json();
      if (d.url) {
        window.location.href = d.url; // pasarela (PayPal o Stripe)
        return;
      }
      // Sin URL de pago (sin pasarela o error) → cerrar por asesor
      const msg = encodeURIComponent(
        `Hola, quiero reservar el ${r.courseName} en ${sede.name}${start ? `, inicio ${dfmt(start)}` : ""}${r.weeks ? `, ${r.weeks} semanas` : ""}${alojamiento ? " + alojamiento" : ""}.`
      );
      window.location.href = `https://wa.me/${WHATSAPP}?text=${msg}`;
    } catch {
      setErr(true);
    } finally {
      setPaying(false);
    }
  }

  if (!r) {
    return (
      <div dir={dir}>
        <SiteHeader />
        <div className="container-cve max-w-2xl py-16 text-center">
          <span className="text-4xl">🗓️</span>
          <h1 className="display-lg mt-4">{t("resv.noneTitle")}</h1>
          <p className="mt-3 text-ink-soft">{t("resv.noneBody")}</p>
          <button onClick={() => router.push("/recomendacion")} className="btn btn-primary mt-6">{t("resv.seeReco")} →</button>
        </div>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div dir={dir}>
      <SiteHeader />
      <div className="container-cve max-w-3xl py-10 md:py-14">
        <button type="button" onClick={() => router.push("/recomendacion")} className="btn btn-ghost mb-5 !px-4 !py-2 text-sm">
          ← {t("common.back")}
        </button>
        <span className="block eyebrow text-brand">{t("resv.eyebrow")}</span>
        <h1 className="display-lg mt-2">{r.courseName}</h1>
        <p className="mt-2 text-ink-soft">{sede?.name}{r.weeks ? ` · ${r.weeks} ${wWord(r.weeks)}` : ""}</p>

        {r.weeks && (
          <div className="card mt-7 p-6">
            <h2 className="text-lg font-medium">{t("resv.whenTitle")}</h2>
            <p className="mt-1 text-sm text-ink-soft">{t("resv.whenBody")}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {mondays.map((m, i) => (
                <button key={i} onClick={() => setStartIdx(i)} className={`chip cursor-pointer ${startIdx === i ? "!border-brand text-brand" : "hover:border-ink"}`}>
                  {dfmt(m)}
                </button>
              ))}
            </div>
            {start && end && (
              <p className="mt-4 text-sm">
                {t("resv.from")} <b>{dfmt(start)}</b> {t("resv.to")} <b>{dfmt(end)}</b>
              </p>
            )}
          </div>
        )}

        <div className="card mt-5 p-6">
          <label className="flex cursor-pointer items-start gap-3">
            <input type="checkbox" checked={alojamiento} onChange={(e) => setAlojamiento(e.target.checked)} className="mt-1 h-5 w-5 accent-[var(--color-brand)]" />
            <span>
              <span className="font-medium">{t("resv.wantLodging")}</span>
              <span className="mt-1 block text-sm text-ink-soft">{t("resv.lodgingNote")}</span>
            </span>
          </label>
        </div>

        <div className="card mt-5 overflow-hidden">
          <div className="flex items-center justify-between gap-4 p-6">
            <div>
              <div className="text-sm text-ink-soft">{t("resv.courseTotal")}</div>
              <div className="mt-1 font-display text-4xl text-brand">{r.price != null ? cfmt(r.price) : "—"}</div>
              <div className="text-xs text-ink-soft">{t("resv.totalNote")}</div>
            </div>
            <span className="hidden text-5xl sm:block">🎓</span>
          </div>
          <div className="border-t border-[var(--color-line)] p-6">
            <button onClick={pay} disabled={paying} className="btn btn-primary w-full text-base disabled:opacity-50">
              {paying ? "…" : t("resv.pay")} →
            </button>
            {err && <p className="mt-3 text-sm text-brand">{t("resv.payError")}</p>}
            <p className="mt-3 text-center text-xs text-ink-soft">{t("resv.paySecure")}</p>
          </div>
        </div>
      </div>
      <SiteFooter />
    </div>
  );
}
