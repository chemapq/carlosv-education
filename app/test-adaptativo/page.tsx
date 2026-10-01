"use client";

// ============================================================
// Test adaptativo (Fase A) — perfila → adapta por destreza → perfil spiky
// Ruta autocontenida para no desestabilizar /evaluacion. Motor en lib/adaptiveEngine.
// Localizado a 13 idiomas vía lib/adaptiveI18n (tr).
// ============================================================

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/useAuth";
import { tr } from "@/lib/adaptiveI18n";
import {
  initState,
  nextItem,
  applyAnswer,
  isDone,
  buildProfile,
  SKILL_ICON,
  MAX_ITEMS,
  MIN_ITEMS,
  SE_OBJETIVO,
  type AdaptiveState,
  type AdaptiveItem,
  type Skill,
} from "@/lib/adaptiveEngine";
import type { MCQuestion, ImageQuestion, ListenQuestion, VideoQuestion } from "@/lib/questions";
import type { ReadingQuestion } from "@/lib/banco";

type Phase = "perfil" | "run" | "result";

// Objetivo declarado → pondera destrezas (los id coinciden con PRIORITY del motor
// y con las claves obj_<id> del diccionario).
const OBJECTIVES: { id: string; icon: string }[] = [
  { id: "turista", icon: "🧳" },
  { id: "vivir_trabajar", icon: "🏙️" },
  { id: "negocios", icon: "💼" },
  { id: "nacionalidad", icon: "🛂" },
  { id: "pce", icon: "🎓" },
  { id: "cert_prof", icon: "📜" },
  { id: "cultura", icon: "🎭" },
];

// Autoevaluación can-do → θ0 inicial (enruta el test, NO es el resultado): centro de cada banda MCER del motor.
const CANDO_THETA = [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5];

// Lengua materna → pequeño ajuste de θ0 (las lenguas romances parten con ventaja léxica).
const L1S: { id: string; delta: number }[] = [
  { id: "romance", delta: 0.35 },
  { id: "en", delta: 0.1 },
  { id: "slav", delta: 0 },
  { id: "cjk", delta: -0.15 },
  { id: "ar", delta: 0 },
];


export default function TestAdaptativoPage() {
  const { user } = useAuth();
  const { lang, dir, t } = useI18n();
  // Sin sesión: datos del alumno (lead para Zoho) y consentimiento, como en el test clásico.
  const [person, setPerson] = useState({ name: "", lastName: "", email: "", phone: "", country: "", birthDate: "" });
  const [consent, setConsent] = useState(false);
  const anonOk = !!user || (!!person.name.trim() && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(person.email.trim()) && consent);
  const router = useRouter();

  const [phase, setPhase] = useState<Phase>("perfil");
  const [objective, setObjective] = useState<string>("");
  const [canDo, setCanDo] = useState<number | null>(null);
  const [l1, setL1] = useState<string>("");

  // El objetivo ya dado en la orientación (/empezar) no se vuelve a pedir: se preselecciona.
  useEffect(() => {
    const o = user?.profile?.objective || (typeof window !== "undefined" ? localStorage.getItem("cve_objective") : null);
    if (o && OBJECTIVES.some((x) => x.id === o)) queueMicrotask(() => setObjective((cur) => cur || o));
  }, [user]);

  const [state, setState] = useState<AdaptiveState | null>(null);
  const [current, setCurrent] = useState<AdaptiveItem | null>(null);
  const [chosen, setChosen] = useState<number | null>(null);
  const [profile, setProfile] = useState<ReturnType<typeof buildProfile> | null>(null);
  const loggedRef = useRef(false);

  // Traza de respuestas (para calibración Fase B).
  const trace = useRef<{ id: number; skill: Skill; b: number; correct: boolean }[]>([]);

  async function start() {
    if (!objective || canDo == null || !anonOk) return;
    if (!user) {
      fetch("/api/leads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...person, lang, stage: "start" }) }).catch(() => {});
      // La fase 2 (expresión) guarda el nivel final con estos datos sin volver a pedirlos.
      try {
        localStorage.setItem("cve_person", JSON.stringify(person));
      } catch {}
    }
    const delta = L1S.find((x) => x.id === l1)?.delta ?? 0;
    const theta0 = CANDO_THETA[canDo] + delta;
    // Ítems ya respondidos en intentos anteriores (con sesión): no se repiten.
    const vistos: number[] = await fetch("/api/adaptive-log")
      .then((r) => (r.ok ? r.json() : { vistos: [] }))
      .then((d) => d.vistos ?? [])
      .catch(() => []);
    const s = initState(theta0, objective, vistos);
    trace.current = [];
    loggedRef.current = false;
    setState(s);
    setCurrent(nextItem(s, MAX_ITEMS));
    setChosen(null);
    setPhase("run");
  }

  function submit() {
    if (chosen == null || !state || !current) return;
    const correct = chosen === current.answer;
    trace.current.push({ id: current.id, skill: current.skill, b: current.b, correct });
    const s2 = applyAnswer(state, current, chosen);
    setState(s2);
    setChosen(null);
    if (isDone(s2, MAX_ITEMS)) {
      const p = buildProfile(s2);
      setProfile(p);
      logRun(p);
      setPhase("result");
    } else {
      setCurrent(nextItem(s2, MAX_ITEMS));
    }
  }

  function logRun(p: ReturnType<typeof buildProfile>) {
    if (loggedRef.current) return;
    loggedRef.current = true;
    try {
      localStorage.setItem("cve_adaptive_result", JSON.stringify({ global: p.global, avgTheta: p.avgTheta, perSkill: p.perSkill, objective }));
      localStorage.setItem("cve_level", p.global); // lo usan /recomendacion y la fase 2 (/evaluacion?fase=produccion)
      localStorage.setItem("cve_objective", objective);
    } catch {}
    // Sin sesión, el resultado entra como lead (con sesión lo registra /api/adaptive-log en el perfil).
    if (!user && person.email.trim()) {
      fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...person, lang, stage: "result", level: p.global, tipo: "adaptativo" }),
      }).catch(() => {});
    }
    // Log best-effort para calibración incremental (Fase B). No bloquea la UX.
    fetch("/api/adaptive-log", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: user?.email,
        objective,
        global: p.global,
        avgTheta: p.avgTheta,
        skills: p.perSkill.map((x) => ({ skill: x.skill, theta: x.theta, level: x.level, count: x.count, correct: x.correct })),
        responses: trace.current,
      }),
    }).catch(() => {});
  }

  function goReco() {
    try {
      localStorage.setItem("cve_reco_level", profile?.global ?? "");
    } catch {}
    router.push("/recomendacion");
  }

  // Progreso hacia la regla de parada (cobertura mínima por destreza).
  const progressPct = useMemo(() => {
    if (!state) return 0;
    // Avance = lo que falta para la regla de parada: mínimo de ítems y precisión (error estándar).
    const porItems = state.asked.length / MIN_ITEMS;
    const porPrecision = (1.2 - state.global.se) / (1.2 - SE_OBJETIVO);
    return Math.min(99, Math.round(Math.min(1, porItems, Math.max(0, porPrecision)) * 100));
  }, [state]);

  function speak(text: string) {
    try {
      const synth = window.speechSynthesis;
      if (!synth) return;
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "es-ES";
      u.rate = 0.95;
      synth.speak(u);
    } catch {}
  }

  return (
    <div dir={dir}>
      <SiteHeader />
      <div className="container-cve max-w-3xl py-8 md:py-12">
        {phase === "perfil" && (
          <div>
            <span className="eyebrow text-brand">{tr(lang, "eyebrow")}</span>
            <h1 className="display-lg mt-2">{tr(lang, "title")}</h1>
            <p className="mt-3 text-ink-soft">{tr(lang, "intro")}</p>

            <div className="card mt-7 p-6">
              <h2 className="text-lg font-medium">{tr(lang, "q1title")}</h2>
              <p className="mt-1 text-sm text-ink-soft">{tr(lang, "q1sub")}</p>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {OBJECTIVES.map((o) => (
                  <button
                    key={o.id}
                    onClick={() => setObjective(o.id)}
                    className={`flex items-center gap-3 rounded-xl border p-3 text-start transition ${
                      objective === o.id ? "border-brand bg-brand/5 text-brand" : "border-[var(--color-line)] hover:border-ink"
                    }`}
                  >
                    <span className="text-2xl">{o.icon}</span>
                    <span className="text-sm font-medium">{tr(lang, `obj_${o.id}`)}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="card mt-5 p-6">
              <h2 className="text-lg font-medium">{tr(lang, "q2title")}</h2>
              <p className="mt-1 text-sm text-ink-soft">{tr(lang, "q2sub")}</p>
              <div className="mt-4 space-y-2">
                {CANDO_THETA.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setCanDo(i)}
                    className={`block w-full rounded-xl border p-3 text-start text-sm transition ${
                      canDo === i ? "border-brand bg-brand/5 text-brand" : "border-[var(--color-line)] hover:border-ink"
                    }`}
                  >
                    {tr(lang, `cd${i}`)}
                  </button>
                ))}
              </div>
            </div>

            <div className="card mt-5 p-6">
              <h2 className="text-lg font-medium">
                {tr(lang, "q3title")} <span className="text-ink-soft">{tr(lang, "optional")}</span>
              </h2>
              <div className="mt-4 flex flex-wrap gap-2">
                {L1S.map((x) => (
                  <button
                    key={x.id}
                    onClick={() => setL1(l1 === x.id ? "" : x.id)}
                    className={`chip cursor-pointer ${l1 === x.id ? "!border-brand text-brand" : "hover:border-ink"}`}
                  >
                    {tr(lang, `l1_${x.id}`)}
                  </button>
                ))}
              </div>
            </div>

            {!user && (
              <div className="card mt-5 p-6">
                <h2 className="text-lg font-medium">{t("test.identify")}</h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {([
                    ["name", t("test.field.name"), "text", true],
                    ["lastName", t("test.field.lastName"), "text", false],
                    ["email", t("test.field.email"), "email", true],
                    ["phone", t("test.field.phone"), "tel", false],
                    ["country", t("test.field.country"), "text", false],
                    ["birthDate", t("test.field.birthDate"), "date", false],
                  ] as const).map(([k, label, type, req]) => (
                    <label key={k} className="text-sm">
                      <span className="mb-1 block text-ink-soft">{req ? `${label} (${t("form.required")})` : label}</span>
                      <input
                        type={type}
                        value={person[k]}
                        onChange={(e) => setPerson((p) => ({ ...p, [k]: e.target.value }))}
                        className="w-full rounded-xl border border-[var(--color-line)] bg-white px-3 py-2 outline-none focus:border-brand"
                      />
                    </label>
                  ))}
                </div>
                <label className="mt-4 flex items-start gap-2.5 text-sm text-ink-soft">
                  <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 accent-[var(--color-brand)]" />
                  <span>
                    {t("auth.consent")}{" "}
                    <Link href="/privacidad" target="_blank" className="text-brand underline underline-offset-2">{t("auth.privacy")}</Link>
                  </span>
                </label>
              </div>
            )}

            <button onClick={start} disabled={!objective || canDo == null || !anonOk} className="btn btn-primary mt-7 w-full text-base disabled:opacity-40">
              {tr(lang, "start")} →
            </button>
          </div>
        )}

        {phase === "run" && current && state && (
          <div>
            <div className="mb-6">
              <div className="flex items-center justify-between text-xs text-ink-soft">
                <span>
                  {SKILL_ICON[current.skill]} {tr(lang, `skill_${current.skill}`)}
                </span>
                <span>{tr(lang, "qWord", { n: state.asked.length + 1 })}</span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-line)]">
                <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${progressPct}%` }} />
              </div>
            </div>

            <div className="card p-6 md:p-8">
              <ItemView item={current} onSpeak={speak} lang={lang} />

              <div className="mt-6 space-y-2">
                {optionsOf(current).map((opt, i) => (
                  <button
                    key={i}
                    onClick={() => setChosen(i)}
                    className={`block w-full rounded-xl border p-3.5 text-start transition ${
                      chosen === i ? "border-brand bg-brand/5 text-brand" : "border-[var(--color-line)] hover:border-ink"
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <button onClick={submit} disabled={chosen == null} className="btn btn-primary mt-6 w-full text-base disabled:opacity-40">
              {tr(lang, "next")} →
            </button>
            <p className="mt-3 text-center text-xs text-ink-soft">{tr(lang, "runHint")}</p>
          </div>
        )}

        {phase === "result" && profile && (
          <div>
            <span className="eyebrow text-brand">{tr(lang, "resultEyebrow")}</span>
            <div className="mt-4 flex items-end gap-4">
              <div>
                <div className="text-sm text-ink-soft">{tr(lang, "globalLabel")}</div>
                <div className="font-display text-6xl leading-none text-brand">{profile.global}</div>
                {/* Subnivel (A2.1/A2.2…) como en los planes del Instituto Cervantes */}
                <div className="mt-1 text-sm text-ink-soft">{profile.sublevel}</div>
              </div>
              <p className="pb-1 text-sm text-ink-soft">{tr(lang, "resultLead")}</p>
            </div>
            <p className="mt-3 text-xs text-ink-soft">{tr(lang, "disclaimer")}</p>

            <div className="card mt-6 divide-y divide-[var(--color-line)]">
              {profile.perSkill.map((s) => (
                <div key={s.skill} className="p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">
                      {SKILL_ICON[s.skill]} {tr(lang, `skill_${s.skill}`)}
                    </span>
                    <span className="chip !border-brand text-brand">{s.level}</span>
                  </div>
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[var(--color-line)]">
                    <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${s.pct}%` }} />
                  </div>
                  <div className="mt-1 text-xs text-ink-soft">{tr(lang, "hits", { c: s.correct, n: s.count })}</div>
                </div>
              ))}
            </div>

            <Feedback profile={profile} lang={lang} />

            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              {/* Fase 2: expresión escrita y oral al nivel medido (no recalcula el nivel). */}
              <button onClick={() => router.push("/evaluacion?fase=produccion")} className="btn btn-primary flex-1 text-base">
                ✍️ {tr(lang, "ctaProduccion")}
              </button>
              <button onClick={goReco} className="btn btn-ghost flex-1 text-base">
                🎯 {tr(lang, "ctaReco")}
              </button>
              <button
                onClick={() => {
                  setPhase("perfil");
                  setState(null);
                  setCurrent(null);
                  setProfile(null);
                  setChosen(null);
                }}
                className="btn btn-ghost flex-1"
              >
                {tr(lang, "retry")}
              </button>
            </div>
          </div>
        )}
      </div>
      <SiteFooter />
    </div>
  );
}

function optionsOf(item: AdaptiveItem): string[] {
  return (item.q as MCQuestion | ImageQuestion | ListenQuestion | VideoQuestion | ReadingQuestion).options;
}

function ItemView({ item, onSpeak, lang }: { item: AdaptiveItem; onSpeak: (t: string) => void; lang: string }) {
  if (item.kind === "mc") {
    const q = item.q as MCQuestion;
    return (
      <div>
        {q.context && <p className="mb-2 text-sm text-ink-soft">{q.context}</p>}
        <p className="text-xl font-medium">{q.prompt || tr(lang, "mcFallback")}</p>
      </div>
    );
  }
  if (item.kind === "read") {
    const q = item.q as ReadingQuestion;
    return (
      <div>
        <blockquote className="mb-4 rounded-2xl border border-[var(--color-line)] bg-[var(--color-bone)] p-4 text-[15px] leading-relaxed">{q.text}</blockquote>
        <p className="text-lg font-medium">{q.prompt}</p>
      </div>
    );
  }
  if (item.kind === "img") {
    const q = item.q as ImageQuestion;
    return (
      <div className="text-center">
        <div className="text-7xl">{q.image}</div>
        <p className="mt-3 text-sm text-ink-soft">{tr(lang, "imgHint")}</p>
      </div>
    );
  }
  if (item.kind === "listen") {
    const q = item.q as ListenQuestion;
    return (
      <div className="text-center">
        <button onClick={() => onSpeak(q.audio)} className="btn btn-dark">
          🔊 {tr(lang, "listenBtn")}
        </button>
        <p className="mt-3 text-sm text-ink-soft">{tr(lang, "listenHint")}</p>
      </div>
    );
  }
  const q = item.q as VideoQuestion;
  return (
    <div>
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <video src={q.video} controls className="w-full rounded-xl border border-[var(--color-line)]" />
      <p className="mt-4 text-lg font-medium">{q.prompt}</p>
    </div>
  );
}

function Feedback({ profile, lang }: { profile: ReturnType<typeof buildProfile>; lang: string }) {
  const measured = profile.perSkill.filter((s) => s.count > 0);
  if (measured.length < 2) return null;
  const strong = [...measured].sort((a, b) => b.theta - a.theta)[0];
  const weak = [...measured].sort((a, b) => a.theta - b.theta)[0];
  if (strong.skill === weak.skill) return null;
  return (
    <div className="card mt-5 bg-brand/5 p-6">
      <p className="text-sm">
        {tr(lang, "fb", {
          strong: tr(lang, `skill_${strong.skill}`),
          lvlS: strong.level,
          weak: tr(lang, `skill_${weak.skill}`),
          lvlW: weak.level,
        })}
      </p>
    </div>
  );
}
