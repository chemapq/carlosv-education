"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/useAuth";
import { useDelNavegador } from "@/lib/navegador";
import { agenciaGuardada, emailDelTest, grupoGuardado } from "@/lib/viaGrupo";
import { OBJECTIVES } from "@/lib/adaptive";
import {
  recommendCourse,
  getCourse,
  SEDES,
  cityOfSede,
  weeklyCoursePrice,
  packagePrice,
  MATRICULA,
  type Cefr,
  type SubObjective,
  type Recommendation,
} from "@/lib/courses";

type Phase = "agency" | "blocked" | "objective" | "sub" | "weeks" | "result";
const VALID_LEVELS = ["A1", "A2", "B1", "B2", "C1"];
const WHATSAPP = "34639282140";

export default function RecomendacionPage() {
  const { t, lang, dir } = useI18n();
  const { user } = useAuth();
  const router = useRouter();

  const [level, setLevel] = useState<Cefr | null>(null);
  const [phase, setPhase] = useState<Phase>("agency");
  const [objective, setObjective] = useState<string>("");
  const [sub, setSub] = useState<SubObjective>("subir-nivel");
  const [weeks, setWeeks] = useState(4);
  const [sedeId, setSedeId] = useState(SEDES[0].id);
  const [checking, setChecking] = useState(false);
  // Llega desde la entrevista de Orientación con el plan ya decidido: no se vuelve a preguntar.
  const [desdeOrientacion, setDesdeOrientacion] = useState(false);

  // Nivel y plan: del usuario, de lo guardado en el navegador o de la URL (Orientación). Se aplica al cargar y cada vez
  // que cambia el usuario, durante el render (en el servidor y al hidratar, la URL y lo guardado aún están vacíos).
  const busqueda = useDelNavegador(() => window.location.search, "");
  const nivelGuardado = useDelNavegador(() => localStorage.getItem("cve_level"), null);
  // Ya contestado (test, registro o enlace de grupo): la pregunta no se enseña ni un instante.
  const yaContestado = useDelNavegador(() => agenciaGuardada() !== null, false) || typeof user?.profile?.fromAgency === "boolean";
  const [aplicado, setAplicado] = useState<{ user: typeof user; busqueda: string; nivelGuardado: string | null } | null>(null);
  if (!aplicado || aplicado.user !== user || aplicado.busqueda !== busqueda || aplicado.nivelGuardado !== nivelGuardado) {
    setAplicado({ user, busqueda, nivelGuardado });
    const qs = new URLSearchParams(busqueda);
    const raw = user?.result?.level || nivelGuardado || qs.get("nivel");
    setLevel(raw && VALID_LEVELS.includes(raw) ? (raw as Cefr) : raw ? "C1" : null);
    if (user?.profile?.objective) setObjective(user.profile.objective);
    if (qs.get("objetivo")) {
      setObjective(qs.get("objetivo")!);
      if (qs.get("sub") === "unas-semanas" || qs.get("sub") === "subir-nivel") setSub(qs.get("sub") as SubObjective);
      const w = Number(qs.get("semanas"));
      if (w >= 1 && w <= 12) setWeeks(w);
      if (SEDES.some((x) => x.id === qs.get("sede"))) setSedeId(qs.get("sede")!);
      setDesdeOrientacion(true);
    }
  }

  // Si ya lo contestó al registrarse o en el test, no se pregunta otra vez (se contrasta igualmente con Zoho).
  // Con el enlace de un grupo, nunca: directo a «tu agencia gestiona tu curso» (Carlos V, 16/12/2026).
  useEffect(() => {
    if (phase !== "agency") return;
    const fa = grupoGuardado() ? true : typeof user?.profile?.fromAgency === "boolean" ? user.profile.fromAgency : agenciaGuardada();
    if (typeof fa === "boolean") void Promise.resolve().then(() => passAgencyGate(fa));
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  const reco: Recommendation | null = useMemo(() => {
    if (!level || !objective) return null;
    return recommendCourse({ level, objective, sub, weeksIfShort: weeks });
  }, [level, objective, sub, weeks]);

  const price = useMemo(() => {
    if (!reco) return null;
    const course = getCourse(reco.courseId)!;
    const city = cityOfSede(sedeId);
    if (course.pricing.model === "weekly" && reco.weeks) return weeklyCoursePrice(course, city, reco.weeks);
    if (course.pricing.model === "package") {
      const v = course.pricing.variants.find((x) => x.city === city);
      return v ? packagePrice(course, city, v.id) : null;
    }
    return null;
  }, [reco, sedeId]);

  const cfmt = (n: number) => new Intl.NumberFormat(lang === "en" ? "en-GB" : "es-ES", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);
  const wWord = (n: number) => (n === 1 ? t("common.week") : t("common.weeks"));

  // Razón localizada: interpola la clave i18n con nivel/curso/semanas
  const reasonText = !reco
    ? ""
    : t(reco.reasonKey)
        .replace("{level}", reco.level)
        .replace("{toLevel}", reco.toLevel ?? "")
        .replace("{course}", reco.courseName)
        .replace("{weeks}", String(reco.weeks ?? ""))
        .replace("{ww}", reco.weeks ? wWord(reco.weeks) : "");

  function chooseObjective(id: string) {
    setObjective(id);
    if (id === "nacionalidad" || id === "cert_prof") setPhase("result");
    else setPhase("sub");
  }
  function chooseSub(s: SubObjective) {
    setSub(s);
    setPhase(s === "unas-semanas" ? "weeks" : "result");
  }
  async function passAgencyGate(fromAgency: boolean) {
    if (fromAgency) {
      setPhase("blocked");
      return;
    }
    setChecking(true);
    const r = await fetch("/api/agency-check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: user?.email ?? emailDelTest(), fromAgency: false }),
    })
      .then((res) => res.json())
      .catch(() => null);
    setChecking(false);
    // El CRM lo marca como grupo (B2B): no se le ofrecen cursos.
    if (r?.allowCourses === false) return setPhase("blocked");
    // Se relee la URL: este paso puede ejecutarse antes de que el estado de arriba se haya aplicado.
    const pre = desdeOrientacion || new URLSearchParams(window.location.search).has("objetivo");
    setPhase(pre ? "result" : objective ? "sub" : "objective");
  }
  function goToReserva() {
    if (!reco || !level) return;
    const payload = { courseId: reco.courseId, courseName: reco.courseName, weeks: reco.weeks, sedeId, level, objective, price };
    try {
      localStorage.setItem("cve_reserva", JSON.stringify(payload));
    } catch {}
    router.push("/reserva");
  }

  if (level === null) {
    return (
      <div dir={dir}>
        <SiteHeader />
        <div className="container-cve max-w-2xl py-16 text-center">
          <span className="text-4xl">🎯</span>
          <h1 className="display-lg mt-4">{t("reco.noLevelTitle")}</h1>
          <p className="mt-3 text-ink-soft">{t("reco.noLevelBody")}</p>
          <Link href="/test-adaptativo" className="btn btn-primary mt-6">{t("reco.assess")} →</Link>
        </div>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div dir={dir}>
      <SiteHeader />
      <div className="container-cve max-w-3xl py-10 md:py-14">
        <span className="eyebrow text-brand">{t("reco.eyebrow")}</span>
        <div className="mt-2 flex items-center gap-3">
          <h1 className="display-lg">{t("reco.title")}</h1>
          <span className="chip !border-brand text-brand">{level}</span>
        </div>

        {phase === "agency" && yaContestado && <p className="mt-8 text-ink-soft">…</p>}
        {phase === "agency" && !yaContestado && (
          <div className="card mt-8 p-7">
            <h2 className="text-xl font-medium">{t("reco.agencyQ")}</h2>
            <p className="mt-2 text-sm text-ink-soft">{t("reco.agencyBody")}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button onClick={() => passAgencyGate(false)} disabled={checking} className="btn btn-primary disabled:opacity-50">
                {checking ? "…" : t("reco.agencyNo")}
              </button>
              <button onClick={() => passAgencyGate(true)} className="btn btn-ghost">{t("reco.agencyYes")}</button>
            </div>
          </div>
        )}

        {phase === "blocked" && (
          <div className="card mt-8 p-7">
            <span className="text-3xl">🤝</span>
            <h2 className="mt-3 text-xl font-medium">{t("reco.blockedTitle")}</h2>
            {/* Sin cuenta (enlace de grupo): ni «guardado en tu cuenta» ni «Mi panel», que le pediría entrar. */}
            <p className="mt-2 text-sm text-ink-soft">{t(user ? "reco.blockedBody" : "reco.blockedBodyGuest")}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              {user && <Link href="/panel" className="btn btn-primary">{t("auth.myPanel")}</Link>}
              <a href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noopener" className={`btn ${user ? "btn-ghost" : "btn-primary"}`}>{t("reco.advisor")}</a>
            </div>
          </div>
        )}

        {phase === "objective" && (
          <div className="mt-8">
            <h2 className="text-xl font-medium">{t("reco.objectiveQ")}</h2>
            <p className="mt-1 text-sm text-ink-soft">{t("reco.objectiveHint")}</p>
            <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
              {OBJECTIVES.map((o) => (
                <button
                  key={o.key}
                  onClick={() => chooseObjective(o.key)}
                  className={`flex items-center gap-2 rounded-2xl border px-4 py-3.5 text-start transition hover:border-brand ${objective === o.key ? "border-brand bg-[var(--color-brand-50)] text-brand" : "border-[var(--color-line)]"}`}
                >
                  <span>{o.icon}</span> {t(o.i18n)}
                </button>
              ))}
            </div>
          </div>
        )}

        {phase === "sub" && (
          <div className="mt-8">
            <h2 className="text-xl font-medium">{t("reco.subQ")}</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <button onClick={() => chooseSub("subir-nivel")} className="card p-6 text-start transition hover:-translate-y-1 hover:border-brand">
                <span className="text-3xl">📈</span>
                <h3 className="mt-3 text-lg font-medium">{t("reco.subLevel")}</h3>
                <p className="mt-1 text-sm text-ink-soft">{t("reco.subLevelDesc")}</p>
              </button>
              <button onClick={() => chooseSub("unas-semanas")} className="card p-6 text-start transition hover:-translate-y-1 hover:border-brand">
                <span className="text-3xl">🗓️</span>
                <h3 className="mt-3 text-lg font-medium">{t("reco.subWeeks")}</h3>
                <p className="mt-1 text-sm text-ink-soft">{t("reco.subWeeksDesc")}</p>
              </button>
            </div>
          </div>
        )}

        {phase === "weeks" && (
          <div className="mt-8">
            <h2 className="text-xl font-medium">{t("reco.weeksQ")}</h2>
            <div className="mt-5 flex items-center gap-4">
              <input type="range" min={1} max={12} value={weeks} onChange={(e) => setWeeks(Number(e.target.value))} className="flex-1 accent-[var(--color-brand)]" />
              <span className="font-display text-3xl text-brand" style={{ minWidth: "3ch" }}>{weeks}</span>
              <span className="text-sm text-ink-soft">{wWord(weeks)}</span>
            </div>
            <button onClick={() => setPhase("result")} className="btn btn-primary mt-6">{t("reco.seeReco")} →</button>
          </div>
        )}

        {phase === "result" && reco && (
          <div className="card mt-8 overflow-hidden">
            <div className="bg-[var(--color-bone)] p-7">
              <span className="chip !border-brand text-brand">{t("reco.forYou")}</span>
              <h2 className="display-lg mt-3">{reco.courseName}</h2>
              <p className="mt-2 max-w-xl text-ink-soft">{reasonText}</p>
            </div>
            <div className="grid gap-5 p-7 sm:grid-cols-[1.2fr_.8fr]">
              <div>
                <label className="text-sm font-medium">{t("reco.chooseSede")}</label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {SEDES.map((s) => (
                    <button key={s.id} onClick={() => setSedeId(s.id)} className={`chip cursor-pointer ${sedeId === s.id ? "!border-brand text-brand" : "hover:border-ink"}`}>
                      {s.name}
                    </button>
                  ))}
                </div>
                {reco.weeks && (
                  <p className="mt-4 text-sm text-ink-soft">
                    {t("reco.duration")}: <b className="text-ink">{reco.weeks} {wWord(reco.weeks)}</b>
                    {reco.toLevel && <> · {t("reco.upTo")} <b className="text-ink">{reco.toLevel}</b></>}
                  </p>
                )}
              </div>
              <div className="rounded-2xl border border-[var(--color-line)] p-5 text-center">
                <div className="text-xs text-ink-soft">{t("reco.estPrice")}</div>
                <div className="mt-1 font-display text-4xl text-brand">{price != null ? cfmt(price) : "—"}</div>
                <div className="mt-1 text-xs text-ink-soft">{t("reco.matriculaIncl").replace("{m}", cfmt(MATRICULA))}</div>
                <button onClick={goToReserva} className="btn btn-primary mt-4 w-full">{t("reco.book")} →</button>
              </div>
            </div>
            <div className="border-t border-[var(--color-line)] px-7 py-4 text-xs text-ink-soft">{t("reco.confirmNote")}</div>
          </div>
        )}
      </div>
      <SiteFooter />
    </div>
  );
}
