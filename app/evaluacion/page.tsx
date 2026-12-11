"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { Mic, Listen, SelectorVoz } from "@/components/test/VoiceControls";
import { CertificadoCTA } from "@/components/CertificadoCTA";
import { useI18n } from "@/lib/i18n";
import { BCP47, scorePronunciation, parseSpokenChoice, useTTS } from "@/lib/speech";
import {
  EXPRESSIONS,
  WRITTEN_PROMPTS,
  PRON_SENTENCES,
  MCQuestion,
  Expression,
  ImageQuestion,
  ListenQuestion,
  VideoQuestion,
  type Cefr,
} from "@/lib/questions";
import { scoreMC, levelDescription } from "@/lib/cefr";
import { adaptiveQuestions, adaptiveImages, adaptiveListen, adaptiveVideo, DEPTH_PLAN, type Depth } from "@/lib/adaptive";
import { nivelFinal, CRITERIOS, type Rubrica } from "@/lib/nivelFinal";
import { useAuth } from "@/lib/useAuth";
import { fraseInstrucciones, fraseMC, INSTRUCCIONES_FASE2, INSTRUCCIONES_TEST } from "@/lib/vozFrases";
import { useProctor } from "@/lib/proctor";
import { preloadFaceModels, describeDataUrl, distance, similarityPct, MATCH_THRESHOLD } from "@/lib/faceMatch";

type Step =
  | { kind: "mc"; q: MCQuestion }
  | { kind: "img"; q: ImageQuestion }
  | { kind: "listen"; q: ListenQuestion }
  | { kind: "video"; q: VideoQuestion }
  | { kind: "pron" }
  | { kind: "expr"; e: Expression }
  | { kind: "written" };

type ML = { es: string; en: string; ar: string; zh: string; sv: string; fr: string; pt: string; de: string; it: string; ru: string; ja: string; hi: string; ko: string };
const L = (lang: string, m: ML) => (m as Record<string, string>)[lang] ?? m.es;

type Person = { name: string; lastName: string; email: string; phone: string; country: string; birthDate: string };

export default function EvaluacionPage() {
  const { t, lang, dir } = useI18n();
  const { user } = useAuth();
  const sp = BCP47[lang];

  // Tipo de evaluación: adaptativa (según objetivo) o certificación (examen completo)
  const [testType, setTestType] = useState<"adaptive" | "cert" | null>(null);

  // Profundidad: certificación → "cert"; adaptativa → perfil > prospección > estándar
  const adaptiveDepth: Depth =
    (user?.profile?.depth as Depth) ||
    (typeof window !== "undefined" ? (localStorage.getItem("cve_depth") as Depth) : null) ||
    "standard";
  const depth: Depth = testType === "cert" ? "cert" : adaptiveDepth;
  const plan = DEPTH_PLAN[depth] ?? DEPTH_PLAN.standard;
  const mcQuestions = useMemo(() => adaptiveQuestions(depth), [depth]);
  const imgQuestions = useMemo(() => adaptiveImages(plan.img), [plan.img]);
  const listenQuestions = useMemo(() => adaptiveListen(plan.listen), [plan.listen]);
  const videoQuestions = useMemo(() => adaptiveVideo(plan.video), [plan.video]);
  const scoredQuestions = useMemo(
    () => [...mcQuestions, ...imgQuestions, ...listenQuestions, ...videoQuestions],
    [mcQuestions, imgQuestions, listenQuestions, videoQuestions]
  );

  const [phase, setPhase] = useState<"mode" | "verify" | "intro" | "run" | "result">("mode");
  const [idx, setIdx] = useState(0);

  const [mode, setMode] = useState<"write" | "voice">("write");

  const [mcAnswers, setMcAnswers] = useState<Record<number, number>>({});
  const [exprAnswers, setExprAnswers] = useState<Record<number, string>>({});
  const [pronScores, setPronScores] = useState<number[]>([]);
  const [written, setWritten] = useState<{ id: string; text: string }>({ id: "", text: "" });

  // lastName/country/birthDate: los pide Zoho para crear el Lead (solo sin sesión; con sesión salen del perfil).
  const [person, setPerson] = useState<Person>({ name: "", lastName: "", email: "", phone: "", country: "", birthDate: "" });

  // Fase 2 del test adaptativo (/evaluacion?fase=produccion): solo pronunciación, expresiones y
  // redacción, con el nivel ya medido por el adaptativo (no se recalcula ni se sobrescribe).
  const [nivelFijo, setNivelFijo] = useState<string | null>(null);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("fase") !== "produccion") return;
    // Desde el 23/10 la fase 2 es /produccion (tareas y rúbricas de Carlos V, grabación oral, validación docente).
    window.location.replace("/produccion");
    return;
    queueMicrotask(() => {
      const nivel = localStorage.getItem("cve_level") || user?.result?.level || "B1";
      setNivelFijo(nivel);
      // Redacción preseleccionada según el nivel medido (el alumno puede cambiarla).
      setWritten({ id: ({ A1: "3.1", A2: "3.1", B1: "3.2", B2: "3.3" } as Record<string, string>)[nivel] ?? "3.4", text: "" });
      // Sin sesión, los datos dados en el adaptativo: el nivel final se guarda con ellos.
      try {
        const p = JSON.parse(localStorage.getItem("cve_person") || "null");
        if (p?.email) setPerson((x) => ({ ...x, ...p }));
      } catch {}
      setTestType("adaptive");
      setPhase("intro");
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Prefill con el usuario logueado → no volver a pedir datos ni registrarse (al cambiar el usuario, durante el render).
  const [usuarioRellenado, setUsuarioRellenado] = useState<typeof user | undefined>(undefined);
  if (user !== usuarioRellenado) {
    setUsuarioRellenado(user);
    if (user) setPerson((p) => ({ ...p, name: p.name || user.name || "", email: p.email || user.email || "", phone: p.phone || user.phone || "" }));
  }

  // ---- Verificación de identidad (proctoring + cotejo facial) — solo CERTIFICACIÓN ----
  const isCert = testType === "cert";
  const proctor = useProctor();
  const { start: proctorStart, attach: proctorAttach, capture: proctorCapture, stop: proctorStop, status: proctorStatus } = proctor;
  const [idPhoto, setIdPhoto] = useState<string | null>(null); // foto de identidad de referencia (selfie)
  const [docPhoto, setDocPhoto] = useState<string | null>(null); // foto del documento de identidad
  const [verifyStep, setVerifyStep] = useState<"doc" | "face">("doc"); // sub-paso: documento → rostro
  const [checks, setChecks] = useState(0); // controles de presencia realizados durante el examen
  const [verifying, setVerifying] = useState(false); // calculando el descriptor facial en la verificación
  const [faceError, setFaceError] = useState<string | null>(null); // no se detectó rostro en la foto de referencia
  const [faceMode, setFaceMode] = useState<"biometric" | "presence" | null>(null); // cotejo facial o presencia (degradado)
  const [liveMatch, setLiveMatch] = useState<"ok" | "warn" | null>(null); // estado del cotejo en vivo (insignia)
  const [matchStats, setMatchStats] = useState({ matches: 0, mismatches: 0, noFace: 0, simSum: 0, simCount: 0 });
  const refDescRef = useRef<Float32Array | null>(null); // descriptor facial de referencia (solo en memoria, nunca se persiste)
  const faceAttemptsRef = useRef(0); // intentos de detección facial (para no bloquear el examen)
  const firstName = (user?.name || person.name || "").split(" ")[0] || (user?.email || person.email || "").split("@")[0] || "";

  // Precargar los modelos de reconocimiento facial al entrar en la verificación
  useEffect(() => {
    if (phase === "verify" && isCert && user) preloadFaceModels();
  }, [phase, isCert, user]);

  // Controles periódicos durante la certificación: presencia + cotejo facial en vivo
  useEffect(() => {
    if (phase !== "run" || !isCert) return;
    const id = setInterval(async () => {
      const shot = proctorCapture();
      if (!shot) return;
      setChecks((c) => c + 1);
      const ref = refDescRef.current;
      if (!ref) return; // modo presencia (sin cotejo biométrico)
      try {
        const desc = await describeDataUrl(shot);
        if (!desc) {
          setMatchStats((s) => ({ ...s, noFace: s.noFace + 1 }));
          setLiveMatch("warn");
          return;
        }
        const d = distance(ref, desc);
        const sim = similarityPct(d);
        setLiveMatch(d <= MATCH_THRESHOLD ? "ok" : "warn");
        setMatchStats((s) => ({
          ...s,
          matches: s.matches + (d <= MATCH_THRESHOLD ? 1 : 0),
          mismatches: s.mismatches + (d <= MATCH_THRESHOLD ? 0 : 1),
          simSum: s.simSum + sim,
          simCount: s.simCount + 1,
        }));
      } catch {
        /* modelos no disponibles puntualmente: se omite este control */
      }
    }, 45_000);
    return () => clearInterval(id);
  }, [phase, isCert, proctorCapture]);

  // Liberar la cámara al terminar el examen y al desmontar
  useEffect(() => {
    if (phase === "result") proctorStop();
  }, [phase, proctorStop]);
  useEffect(() => () => proctorStop(), [proctorStop]);

  const steps: Step[] = useMemo(() => {
    if (nivelFijo) return [{ kind: "pron" } as Step, ...EXPRESSIONS.map((e) => ({ kind: "expr", e }) as Step), { kind: "written" } as Step];
    const s: Step[] = [
      ...mcQuestions.map((q) => ({ kind: "mc", q }) as Step),
      ...imgQuestions.map((q) => ({ kind: "img", q }) as Step),
      ...listenQuestions.map((q) => ({ kind: "listen", q }) as Step),
      ...videoQuestions.map((q) => ({ kind: "video", q }) as Step),
      { kind: "pron" } as Step,
    ];
    if (plan.expressions) s.push(...EXPRESSIONS.map((e) => ({ kind: "expr", e }) as Step));
    if (plan.written) s.push({ kind: "written" } as Step);
    return s;
  }, [mcQuestions, imgQuestions, listenQuestions, videoQuestions, plan.expressions, plan.written, nivelFijo]);

  const step = steps[idx];
  const pct = Math.round((idx / steps.length) * 100);

  // No avanzar sin respuesta (nota del board): las preguntas con opción o texto
  // exigen respuesta; pronunciación y producción escrita se dejan pasar.
  const answered =
    !step ? true
      : step.kind === "mc" || step.kind === "img" || step.kind === "listen" || step.kind === "video"
        ? mcAnswers[step.q.id] !== undefined
        : step.kind === "expr"
          ? !!exprAnswers[step.e.id]?.trim()
          : true;

  const next = () => {
    if (idx < steps.length - 1) setIdx((i) => i + 1);
    else setPhase("result");
  };
  const prev = () => setIdx((i) => Math.max(0, i - 1));

  const setMc = (qid: number, opt: number, auto = false) => {
    setMcAnswers((a) => ({ ...a, [qid]: opt }));
    if (auto && mode === "write") setTimeout(next, 320);
  };

  // ---------------- SELECCIÓN DE MODO ----------------
  if (phase === "mode") {
    return (
      <div dir={dir}>
        <SiteHeader />
        <div className="container-cve max-w-3xl py-10 md:py-14">
          <span className="eyebrow text-brand">{t("test.kicker")}</span>
          <h1 className="display-lg mt-2">{t("test.chooseTitle")}</h1>
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            <button
              onClick={() => {
                setTestType("adaptive");
                setPhase("intro");
              }}
              className="card p-7 text-start transition hover:-translate-y-1 hover:border-brand"
            >
              <span className="text-3xl">🧭</span>
              <h3 className="mt-4 text-xl font-medium">{t("test.adaptiveTitle")}</h3>
              <p className="mt-2 text-sm text-ink-soft">{t("test.adaptiveDesc")}</p>
              <p className="mt-4 text-[11px] font-semibold uppercase tracking-wide text-brand">{t("test.recommendedFor")}</p>
              <ul className="mt-1.5 space-y-1 text-xs text-ink-soft">
                {[t("test.adaptiveUse1"), t("test.adaptiveUse2"), t("test.adaptiveUse3")].map((u, i) => (
                  <li key={i} className="flex gap-1.5"><span className="text-brand">›</span>{u}</li>
                ))}
              </ul>
            </button>
            <button
              onClick={() => {
                setTestType("cert");
                setVerifyStep("doc");
                setDocPhoto(null);
                faceAttemptsRef.current = 0;
                setPhase("verify");
              }}
              className="card border-brand p-7 text-start transition hover:-translate-y-1"
            >
              <span className="text-3xl">🎓</span>
              <div className="mt-4 flex items-center gap-2">
                <h3 className="text-xl font-medium">{t("test.certTitle")}</h3>
                <span className="chip !border-brand !py-0.5 !text-[10px] text-brand">MCER</span>
              </div>
              <p className="mt-2 text-sm text-ink-soft">{t("test.certDesc")}</p>
              <p className="mt-3 text-lg">📝 🖼️ 🎧 🎬 🎙️</p>
              <p className="mt-4 text-[11px] font-semibold uppercase tracking-wide text-brand">{t("test.recommendedFor")}</p>
              <ul className="mt-1.5 space-y-1 text-xs text-ink-soft">
                {[t("test.certUse1"), t("test.certUse2"), t("test.certUse3")].map((u, i) => (
                  <li key={i} className="flex gap-1.5"><span className="text-brand">›</span>{u}</li>
                ))}
              </ul>
              <p className="mt-3 flex items-center gap-1.5 text-xs text-ink-soft">
                <span>🔒</span> {t("proctor.certNote")}
              </p>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ---------------- VERIFICACIÓN DE IDENTIDAD (solo certificación) ----------------
  if (phase === "verify") {
    return (
      <div dir={dir}>
        <SiteHeader />
        <div className="container-cve max-w-2xl py-10 md:py-14">
          <span className="eyebrow text-brand">{t("test.certTitle")}</span>
          <h1 className="display-lg mt-2">{t("proctor.title")}</h1>
          <p className="mt-3 text-ink-soft">{t("proctor.notice")}</p>

          {!user ? (
            // La identidad se acredita contra la cuenta → exige sesión iniciada
            <div className="card mt-7 p-6">
              <div className="flex items-start gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--color-brand-50)] text-2xl">🔐</span>
                <div>
                  <h2 className="text-lg font-medium">{t("proctor.loginTitle")}</h2>
                  <p className="mt-1 text-sm text-ink-soft">{t("proctor.loginBody")}</p>
                </div>
              </div>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link href="/acceder" className="btn btn-primary">{t("auth.access")} →</Link>
                <button onClick={() => setPhase("mode")} className="btn btn-ghost">{t("proctor.back")}</button>
              </div>
            </div>
          ) : (
            <div className="card mt-7 p-6">
              <div className="mb-4 flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand text-lg text-white">🪪</span>
                <p className="font-medium">{t("proctor.iAm").replace("{name}", user.name || user.email)}</p>
              </div>

              {/* Indicador de pasos: documento → rostro */}
              <div className="mb-4 flex items-center gap-2 text-xs">
                <span className={`chip ${verifyStep === "doc" ? "!border-brand text-brand" : docPhoto ? "!border-emerald-300 text-emerald-600" : ""}`}>
                  {docPhoto && verifyStep !== "doc" ? "✓ " : "1 · "}{t("proctor.stepDoc")}
                </span>
                <span className="text-ink-soft">→</span>
                <span className={`chip ${verifyStep === "face" ? "!border-brand text-brand" : ""}`}>2 · {t("proctor.stepFace")}</span>
              </div>

              {/* Vista de cámara / documento capturado */}
              <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-[var(--color-line)] bg-black">
                {verifyStep === "doc" && docPhoto ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={docPhoto} alt="" className="h-full w-full object-contain" />
                ) : (
                  <>
                    <video
                      ref={proctorAttach}
                      autoPlay
                      playsInline
                      muted
                      className={`h-full w-full ${verifyStep === "face" ? "scale-x-[-1] object-cover" : "object-contain"}`}
                    />
                    {proctorStatus !== "live" && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/70 p-6 text-center text-white">
                        <span className="text-3xl">📷</span>
                        {proctorStatus === "denied" || proctorStatus === "unsupported" ? (
                          <>
                            <p className="max-w-sm text-sm text-white/80">{t("proctor.denied")}</p>
                            <button onClick={() => setPhase("mode")} className="btn btn-ghost !border-white/40 !text-white">{t("proctor.back")}</button>
                          </>
                        ) : (
                          <button onClick={proctorStart} disabled={proctorStatus === "requesting"} className="btn btn-primary">
                            {proctorStatus === "requesting" ? `${t("proctor.enable")}…` : t("proctor.enable")}
                          </button>
                        )}
                      </div>
                    )}
                    {proctorStatus === "live" && (
                      <span className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white">
                        <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" /> {t("proctor.active")}
                      </span>
                    )}
                  </>
                )}
              </div>

              {/* PASO 1 · Documento de identidad */}
              {verifyStep === "doc" &&
                (!docPhoto ? (
                  <>
                    <p className="mt-4 text-sm text-ink-soft">{t("proctor.docInstr")}</p>
                    <button
                      onClick={() => {
                        const shot = proctorCapture(720); // mayor resolución para que el documento sea legible
                        if (shot) setDocPhoto(shot);
                      }}
                      disabled={proctorStatus !== "live"}
                      className="btn btn-primary mt-4 w-full text-base disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      📄 {t("proctor.docCapture")}
                    </button>
                  </>
                ) : (
                  <div className="mt-4 flex flex-wrap gap-3">
                    <button onClick={() => setDocPhoto(null)} className="btn btn-ghost">↺ {t("proctor.docRetake")}</button>
                    <button onClick={() => setVerifyStep("face")} className="btn btn-primary flex-1">{t("proctor.docContinue")} →</button>
                  </div>
                ))}

              {/* PASO 2 · Verificación facial */}
              {verifyStep === "face" && (
                <>
                  <p className="mt-4 text-sm text-ink-soft">{t("proctor.faceInstr")}</p>
                  <button
                    onClick={async () => {
                      if (proctorStatus !== "live" || verifying) return;
                      setFaceError(null);
                      setVerifying(true);
                      const photo = proctorCapture();
                      if (!photo) {
                        setVerifying(false);
                        setFaceError(t("proctor.noFace"));
                        return;
                      }
                      // Cotejo biométrico: intenta obtener el descriptor del rostro.
                      let desc: Float32Array | null = null;
                      try {
                        desc = await describeDataUrl(photo);
                      } catch {
                        // Modelos no disponibles → se continúa en modo presencia.
                      }
                      if (desc) {
                        refDescRef.current = desc;
                        setFaceMode("biometric");
                      } else {
                        // Sin rostro detectado: se da UN reintento; si vuelve a fallar,
                        // NO se bloquea el examen — se continúa en modo presencia.
                        faceAttemptsRef.current += 1;
                        if (faceAttemptsRef.current < 2) {
                          setVerifying(false);
                          setFaceError(t("proctor.noFace"));
                          return;
                        }
                        setFaceMode("presence");
                      }
                      setIdPhoto(photo);
                      setChecks(1);
                      // Persistir la verificación de identidad (DNI + selfie) de inmediato,
                      // para que quede en el panel aunque no se complete el examen.
                      fetch("/api/profile", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          profile: { idVerification: { doc: docPhoto, photo, name: user.name || user.email, at: new Date().toISOString() } },
                        }),
                      }).catch(() => {});
                      setVerifying(false);
                      setPhase("intro");
                    }}
                    disabled={proctorStatus !== "live" || verifying}
                    className="btn btn-primary mt-4 w-full text-base disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {verifying ? `${t("proctor.faceChecking")}…` : `${t("proctor.verifyBtn")} →`}
                  </button>
                  {faceError && (
                    <p className="mt-3 rounded-xl border border-brand/30 bg-[var(--color-brand-50)] px-3 py-2 text-sm text-brand">
                      {faceError}
                    </p>
                  )}
                </>
              )}

              <p className="mt-3 flex items-start gap-2 text-xs text-ink-soft">
                <span>🔒</span>
                <span>
                  {t("proctor.consent")}{" "}
                  <Link href="/privacidad" target="_blank" className="text-brand underline underline-offset-2">{t("auth.privacy")}</Link>
                </span>
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Insignia de autovista en vivo — presente durante toda la certificación.
  // Estado: cámara apagada · cotejo OK (verde) · aviso (ámbar) · activa (rojo).
  const badgeState: "off" | "ok" | "warn" | "active" =
    proctorStatus !== "live" ? "off" : liveMatch === "ok" ? "ok" : liveMatch === "warn" ? "warn" : "active";
  const badgeBorder = { off: "border-amber-400", warn: "border-amber-400", ok: "border-emerald-500", active: "border-brand" }[badgeState];
  const badgeDot = { off: "bg-amber-400", warn: "bg-amber-400", ok: "bg-emerald-500", active: "bg-red-500 animate-pulse" }[badgeState];
  const badgeLabel = { off: t("proctor.camOff"), warn: t("proctor.matchWarn"), ok: t("proctor.matchOk"), active: t("proctor.active") }[badgeState];
  const proctorBadge = isCert ? (
    <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-1.5">
      <div className={`relative h-24 w-32 overflow-hidden rounded-xl border-2 bg-black shadow-lg ${badgeBorder}`}>
        <video ref={proctorAttach} autoPlay playsInline muted className="h-full w-full scale-x-[-1] object-cover" />
        <span className="absolute left-1 top-1 flex items-center gap-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-medium text-white">
          <span className={`h-1.5 w-1.5 rounded-full ${badgeDot}`} />
          {badgeLabel}
        </span>
      </div>
    </div>
  ) : null;

  // ---------------- INTRO ----------------
  if (phase === "intro") {
    const instr = (nivelFijo ? INSTRUCCIONES_FASE2 : INSTRUCCIONES_TEST).map((k) => t(k));
    return (
      <div dir={dir}>
        <SiteHeader />
        <div className="container-cve max-w-3xl py-10 md:py-14">
          <span className="eyebrow text-brand">{t("test.kicker")}</span>
          <h1 className="display-lg mt-2">{nivelFijo ? t("fase2.title") : t("test.intro.title")}</h1>
          <p className="mt-3 text-lg text-ink-soft">{nivelFijo ? t("fase2.lead").replace("{level}", nivelFijo) : t("test.intro.lead")}</p>

          <div className="card mt-7 p-6">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-medium">{t("test.instructions")}</h2>
              <SelectorVoz className="ms-auto me-2" />
              <Listen
                text={fraseInstrucciones(instr)}
                bcp47={sp}
                label={t("nav.assess")}
              />
            </div>
            <ul className="space-y-3 text-sm text-ink-soft">
              {instr.map((s, i) => (
                <li key={i} className="flex gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-xs text-white">
                    {i + 1}
                  </span>
                  <span>{s}</span>
                </li>
              ))}
            </ul>
          </div>

          {user ? (
            <div className="card mt-5 flex items-center gap-4 p-6">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand text-xl text-white">👋</span>
              <p className="font-medium">{t("test.hello").replace("{name}", user.name?.split(" ")[0] || user.email.split("@")[0])}</p>
            </div>
          ) : nivelFijo ? null : ( // en la fase 2 los datos ya se dieron en el adaptativo
            <div className="card mt-5 p-6">
              <h2 className="mb-4 text-lg font-medium">{t("test.identify")}</h2>
              <div className="grid gap-3 sm:grid-cols-3">
                {([
                  ["name", t("test.field.name"), "text"],
                  ["lastName", t("test.field.lastName"), "text"],
                  ["email", t("test.field.email"), "email"],
                  ["phone", t("test.field.phone"), "tel"],
                  ["country", t("test.field.country"), "text"],
                  ["birthDate", t("test.field.birthDate"), "date"],
                ] as const).map(([k, label, type]) => (
                  <label key={k} className="text-sm">
                    <span className="mb-1 block text-ink-soft">{label}</span>
                    <input
                      type={type}
                      value={person[k]}
                      onChange={(e) => setPerson((p) => ({ ...p, [k]: e.target.value }))}
                      className="w-full rounded-xl border border-[var(--color-line)] bg-white px-3 py-2 outline-none focus:border-brand"
                    />
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button onClick={() => setPhase("mode")} className="btn btn-ghost">← {t("test.changeMode")}</button>
            <button
              onClick={() => {
                if (person.email || person.phone || person.name) {
                  fetch("/api/leads", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ ...person, lang, stage: "start" }),
                  }).catch(() => {});
                }
                setPhase("run");
              }}
              className="btn btn-primary text-base"
            >
              {t("test.begin")} →
            </button>
          </div>
        </div>
        {proctorBadge}
      </div>
    );
  }

  // ---------------- RESULT ----------------
  if (phase === "result") {
    return (
      <Resultado
        mcAnswers={mcAnswers}
        scoredQuestions={scoredQuestions}
        pronScores={pronScores}
        exprAnswers={exprAnswers}
        written={written}
        person={person}
        loggedIn={!!user}
        testType={testType}
        nivelFijo={nivelFijo}
        proctorInfo={
          isCert
            ? {
                name: user?.name || person.name || firstName,
                photo: idPhoto,
                doc: docPhoto,
                checks,
                biometric: faceMode === "biometric",
                matches: matchStats.matches,
                mismatches: matchStats.mismatches,
                similarity: matchStats.simCount ? Math.round(matchStats.simSum / matchStats.simCount) : null,
              }
            : null
        }
      />
    );
  }

  // ---------------- RUN ----------------
  const modeToggle = (
    <div className="inline-flex rounded-full border border-[var(--color-line)] bg-white p-1 text-sm">
      {(["write", "voice"] as const).map((m) => (
        <button
          key={m}
          onClick={() => setMode(m)}
          className={`rounded-full px-3.5 py-1.5 transition ${mode === m ? "bg-ink text-white" : "text-ink-soft"}`}
        >
          {m === "write" ? `✍️ ${t("mode.write")}` : `🎙️ ${t("mode.voice")}`}
        </button>
      ))}
    </div>
  );

  return (
    <div dir={dir}>
      <SiteHeader />

      {/* Barra de progreso */}
      <div className="sticky top-16 z-30 border-b border-[var(--color-line)] bg-white/90 backdrop-blur">
        <div className="container-cve max-w-3xl py-3">
          <div className="mb-2 flex items-center justify-between text-xs text-ink-soft">
            <span>
              {step.kind === "mc" && `${t("test.section")} 1 · ${t("test.question")} ${idx + 1}/${mcQuestions.length}`}
              {step.kind === "img" && `📷 ${t("test.imgSection")}`}
              {step.kind === "listen" && `🎧 ${t("test.listenSection")}`}
              {step.kind === "video" && `🎬 ${t("test.videoSection")}`}
              {step.kind === "pron" && `${t("test.section")} · ${t("pron.title")}`}
              {step.kind === "expr" && `${t("test.section")} 2 · ${step.e.id - 75}/5`}
              {step.kind === "written" && `${t("test.section")} 3`}
            </span>
            <span>{pct}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-[var(--color-bone-2)]">
            <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>

      <div className="container-cve max-w-3xl py-8 md:py-12">
        {/* ---- MC ---- */}
        {step.kind === "mc" && (
          <div key={step.q.id} className="rise">
            <div className="mb-4 flex items-center justify-between gap-3">
              <span className="chip">{step.q.level}</span>
              <div className="flex items-center gap-2">
                <Listen
                  text={fraseMC(step.q)}
                  bcp47="es-ES"
                />
                {modeToggle}
              </div>
            </div>

            {step.q.context && step.q.prompt && <p className="mb-1 text-ink-soft">{step.q.context}</p>}
            <h2 className="display-lg mb-6 leading-tight">
              {(step.q.prompt || step.q.context || "").split(/(_+)/).map((part, i) =>
                /_+/.test(part) ? (
                  <span key={i} className="mx-1 inline-block min-w-16 border-b-4 border-brand align-middle" />
                ) : (
                  <span key={i}>{part}</span>
                )
              )}
            </h2>

            <div className="grid gap-2.5">
              {step.q.options.map((opt, i) => {
                const selected = mcAnswers[step.q.id] === i;
                return (
                  <button
                    key={i}
                    onClick={() => setMc(step.q.id, i, true)}
                    className={`flex items-center gap-3 rounded-2xl border px-4 py-3.5 text-start transition ${
                      selected ? "border-brand bg-[var(--color-brand-50)] text-brand" : "border-[var(--color-line)] hover:border-ink"
                    }`}
                  >
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm ${selected ? "bg-brand text-white" : "bg-[var(--color-bone)]"}`}>
                      {String.fromCharCode(97 + i)}
                    </span>
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>

            {mode === "voice" && (
              <div className="mt-5 rounded-2xl border border-[var(--color-line)] bg-[var(--color-bone)] p-4">
                <Mic
                  bcp47="es-ES"
                  onText={(txt) => {
                    const choice = parseSpokenChoice(txt, step.q.options);
                    if (choice !== null) setMc(step.q.id, choice);
                  }}
                />
              </div>
            )}
          </div>
        )}

        {/* ---- VÍDEO (comprensión audiovisual) ---- */}
        {step.kind === "video" && (
          <div key={step.q.id} className="rise">
            <div className="mb-4 flex items-center gap-2">
              <span className="chip">{step.q.level} · 🎬 {t("test.videoSection")}</span>
            </div>
            <video
              src={step.q.video}
              controls
              playsInline
              className="mb-5 aspect-video w-full rounded-2xl border border-[var(--color-line)] bg-black"
            />
            <h2 className="display-lg mb-6 leading-tight">{step.q.prompt}</h2>
            <div className="grid gap-2.5">
              {step.q.options.map((opt, i) => {
                const selected = mcAnswers[step.q.id] === i;
                return (
                  <button
                    key={i}
                    onClick={() => setMc(step.q.id, i, true)}
                    className={`flex items-center gap-3 rounded-2xl border px-4 py-3.5 text-start transition ${
                      selected ? "border-brand bg-[var(--color-brand-50)] text-brand" : "border-[var(--color-line)] hover:border-ink"
                    }`}
                  >
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm ${selected ? "bg-brand text-white" : "bg-[var(--color-bone)]"}`}>
                      {String.fromCharCode(97 + i)}
                    </span>
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ---- IMAGEN (vocabulario visual) ---- */}
        {step.kind === "img" && (
          <div key={step.q.id} className="rise text-center">
            <div className="mb-4 flex justify-center">
              <span className="chip">{step.q.level} · 📷 {t("test.imgSection")}</span>
            </div>
            <div className="mb-5 select-none text-[7rem] leading-none">{step.q.image}</div>
            <h2 className="display-lg mb-6">{t("test.imgQ")}</h2>
            <div className="mx-auto grid max-w-md gap-2.5">
              {step.q.options.map((opt, i) => {
                const selected = mcAnswers[step.q.id] === i;
                return (
                  <button
                    key={i}
                    onClick={() => setMc(step.q.id, i, true)}
                    className={`flex items-center gap-3 rounded-2xl border px-4 py-3.5 text-start transition ${
                      selected ? "border-brand bg-[var(--color-brand-50)] text-brand" : "border-[var(--color-line)] hover:border-ink"
                    }`}
                  >
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm ${selected ? "bg-brand text-white" : "bg-[var(--color-bone)]"}`}>
                      {String.fromCharCode(97 + i)}
                    </span>
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ---- AUDIO (comprensión auditiva) ---- */}
        {step.kind === "listen" && (
          <ListenView key={step.q.id} q={step.q} selected={mcAnswers[step.q.id]} onSelect={(i) => setMc(step.q.id, i, true)} />
        )}

        {/* ---- PRONUNCIACIÓN ---- */}
        {step.kind === "pron" && <Pronunciation onScores={setPronScores} count={plan.pron} />}

        {/* ---- EXPRESIONES ---- */}
        {step.kind === "expr" && (
          <div key={step.e.id} className="rise">
            <div className="mb-4 flex items-center justify-between">
              <span className="chip">{step.e.level} · {t("test.section")} 2</span>
              {modeToggle}
            </div>
            <p className="text-ink-soft">{t("test.define")}</p>
            <h2 className="display-lg my-3 text-brand">“{step.e.phrase}”</h2>
            <p className="mb-2 text-xs text-ink-soft">💡 {t("test.exprExample")}</p>
            <textarea
              value={exprAnswers[step.e.id] ?? ""}
              onChange={(e) => setExprAnswers((a) => ({ ...a, [step.e.id]: e.target.value }))}
              placeholder={t("test.writeHere")}
              rows={3}
              className="w-full resize-none rounded-2xl border border-[var(--color-line)] bg-white p-4 outline-none focus:border-brand"
            />
            {mode === "voice" && (
              <div className="mt-3 rounded-2xl border border-[var(--color-line)] bg-[var(--color-bone)] p-4">
                <Mic bcp47="es-ES" onText={(txt) => setExprAnswers((a) => ({ ...a, [step.e.id]: txt }))} />
              </div>
            )}
          </div>
        )}

        {/* ---- ESCRITO ---- */}
        {step.kind === "written" && (
          <div className="rise">
            <div className="mb-4 flex items-center justify-between">
              <span className="chip">{t("test.section")} 3</span>
              {modeToggle}
            </div>
            <p className="text-ink-soft">{t("test.chooseLevel")}</p>
            <div className="my-3 flex flex-wrap gap-2">
              {WRITTEN_PROMPTS.map((w) => (
                <button
                  key={w.id}
                  onClick={() => setWritten({ id: w.id, text: written.text })}
                  className={`chip cursor-pointer ${written.id === w.id ? "!border-brand text-brand" : "hover:border-ink"}`}
                >
                  {w.band}
                </button>
              ))}
            </div>
            {(() => {
              const w = WRITTEN_PROMPTS.find((x) => x.id === written.id) ?? WRITTEN_PROMPTS[0];
              return (
                <>
                  <div className="mb-3 flex items-start gap-2">
                    <h2 className="text-xl font-medium">{w.prompt}</h2>
                    <Listen text={w.prompt} bcp47="es-ES" />
                  </div>
                  <p className="mb-2 text-xs text-ink-soft">{w.tip}</p>
                  <textarea
                    value={written.text}
                    onChange={(e) => setWritten((s) => ({ id: s.id || w.id, text: e.target.value }))}
                    placeholder={t("test.writeHere")}
                    rows={6}
                    className="w-full resize-none rounded-2xl border border-[var(--color-line)] bg-white p-4 outline-none focus:border-brand"
                  />
                  {mode === "voice" && (
                    <div className="mt-3 rounded-2xl border border-[var(--color-line)] bg-[var(--color-bone)] p-4">
                      <Mic bcp47="es-ES" onText={(txt) => setWritten((s) => ({ id: s.id || w.id, text: txt }))} />
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        )}

        {/* Navegación */}
        <div className="mt-8">
          <div className="flex items-center justify-between">
            <button onClick={prev} disabled={idx === 0} className="btn btn-ghost">
              ← {t("nav.prev")}
            </button>
            <button
              onClick={next}
              disabled={!answered}
              className="btn btn-primary disabled:cursor-not-allowed disabled:opacity-40"
            >
              {idx === steps.length - 1 ? `${t("nav.finish")} →` : `${t("nav.next")} →`}
            </button>
          </div>
          {!answered && <p className="mt-2 text-end text-xs text-ink-soft">{t("test.answerFirst")}</p>}
        </div>
      </div>
      {proctorBadge}
    </div>
  );
}

// ============================================================
// Sub-flujo de pronunciación
// ============================================================
// Comprensión auditiva: reproduce el audio (voz de Cristina, o la del navegador si no hay) y ofrece opciones.
function ListenView({ q, selected, onSelect }: { q: ListenQuestion; selected: number | undefined; onSelect: (i: number) => void }) {
  const { t } = useI18n();
  const { speak, speaking, stop, pause, resume } = useTTS();
  // Al terminar el audio deja de estar en pausa (pausado solo cuenta mientras suena).
  const [pausado, setPaused] = useState(false);
  const paused = pausado && speaking;

  useEffect(() => {
    const id = setTimeout(() => {
      setPaused(false);
      speak(q.audio, "es-ES");
    }, 350);
    return () => clearTimeout(id);
  }, [q.audio, speak]);

  const playPause = () => {
    if (typeof window === "undefined") return;
    if (!speaking) {
      setPaused(false);
      speak(q.audio, "es-ES");
    } else if (paused) {
      resume();
      setPaused(false);
    } else {
      pause();
      setPaused(true);
    }
  };
  const repeat = () => {
    stop();
    setPaused(false);
    speak(q.audio, "es-ES");
  };
  const isPlaying = speaking && !paused;

  return (
    <div className="rise">
      <div className="mb-4 flex items-center justify-between">
        <span className="chip">{q.level} · 🎧 {t("test.listenSection")}</span>
        <SelectorVoz />
      </div>
      <div className="mb-6 flex flex-col items-center gap-3 py-4">
        <button
          onClick={playPause}
          className="flex h-24 w-24 items-center justify-center rounded-full bg-brand text-4xl text-white transition hover:bg-brand-700"
          aria-label={isPlaying ? t("test.pauseAudio") : t("test.playAudio")}
        >
          {isPlaying ? "⏸️" : paused ? "▶️" : "🔊"}
        </button>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-ink-soft">{isPlaying ? t("test.pauseAudio") : paused ? t("test.resumeAudio") : t("test.playAudio")}</span>
          <button onClick={repeat} className="inline-flex items-center gap-1 rounded-full border border-[var(--color-line)] px-3 py-1 text-ink-soft transition hover:border-brand hover:text-brand">
            🔁 {t("test.repeatAudio")}
          </button>
        </div>
      </div>
      <h2 className="mb-5 text-center text-xl font-medium">{t("test.listenQ")}</h2>
      <div className="mx-auto grid max-w-md gap-2.5">
        {q.options.map((opt, i) => {
          const sel = selected === i;
          return (
            <button
              key={i}
              onClick={() => onSelect(i)}
              className={`flex items-center gap-3 rounded-2xl border px-4 py-3.5 text-start transition ${
                sel ? "border-brand bg-[var(--color-brand-50)] text-brand" : "border-[var(--color-line)] hover:border-ink"
              }`}
            >
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm ${sel ? "bg-brand text-white" : "bg-[var(--color-bone)]"}`}>
                {String.fromCharCode(97 + i)}
              </span>
              <span>{opt}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Pronunciation({ onScores, count = 3 }: { onScores: (s: number[]) => void; count?: number }) {
  const { t } = useI18n();
  const [i, setI] = useState(0);
  const [result, setResult] = useState<ReturnType<typeof scorePronunciation> | null>(null);
  const [scores, setScores] = useState<number[]>([]);
  const sentences = PRON_SENTENCES.slice(0, Math.max(1, count));
  const sentence = sentences[i];

  const handle = (txt: string, conf: number) => {
    if (!txt) return;
    setResult(scorePronunciation(sentence, txt, conf));
  };

  const lockIn = () => {
    if (!result) return;
    const ns = [...scores, result.score];
    setScores(ns);
    onScores(ns);
    setResult(null);
    if (i < sentences.length - 1) setI(i + 1);
  };

  return (
    <div className="rise">
      <div className="mb-4 flex items-center justify-between">
        <span className="chip">🎙️ {t("pron.title")} · {i + 1}/{sentences.length}</span>
        <Listen text={sentence} bcp47="es-ES" />
      </div>
      <p className="text-ink-soft">{t("pron.instr")}</p>
      <h2 className="display-lg my-4">“{sentence}”</h2>

      <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-bone)] p-4">
        <Mic bcp47="es-ES" onText={handle} />
      </div>

      {result && (
        <div className="card mt-4 p-5 rise">
          <div className="flex items-center justify-between">
            <span className="text-sm text-ink-soft">{t("pron.score")}</span>
            <span className="font-display text-4xl text-brand">{result.score}%</span>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {result.words.map((w, k) => (
              <span
                key={k}
                className={`rounded-md px-2 py-1 text-sm ${w.ok ? "bg-[var(--color-brand-50)] text-brand" : "bg-[var(--color-bone-2)] text-ink-soft line-through"}`}
              >
                {w.word}
              </span>
            ))}
          </div>
          <button onClick={lockIn} className="btn btn-dark mt-4">
            {i < sentences.length - 1 ? `${t("nav.next")} →` : `✓ ${t("pron.score")}`}
          </button>
        </div>
      )}
    </div>
  );
}

// ============================================================
// Pantalla de resultados (con corrección de respuestas abiertas
// y captura de lead)
// ============================================================
type OpenEval = {
  source: "heuristic" | "claude";
  expressions: { id: number; ok: boolean; feedback: string | null }[];
  written: { band: string; wordCount: number; feedback: string | null; objetivo?: string; rubrica?: Rubrica } | null;
  openLevel: string | null;
};

function Resultado({
  mcAnswers,
  scoredQuestions,
  pronScores,
  exprAnswers,
  written,
  person,
  loggedIn,
  testType,
  proctorInfo,
  nivelFijo,
}: {
  mcAnswers: Record<number, number>;
  scoredQuestions: (MCQuestion | ImageQuestion | ListenQuestion | VideoQuestion)[];
  pronScores: number[];
  exprAnswers: Record<number, string>;
  written: { id: string; text: string };
  person: Person;
  loggedIn: boolean;
  testType: "adaptive" | "cert" | null;
  nivelFijo: string | null;
  proctorInfo: {
    name: string;
    photo: string | null;
    doc: string | null;
    checks: number;
    biometric: boolean;
    matches: number;
    mismatches: number;
    similarity: number | null;
  } | null;
}) {
  const { t, lang, dir } = useI18n();
  const r0 = useMemo(() => scoreMC(mcAnswers, scoredQuestions), [mcAnswers, scoredQuestions]);
  // En la fase 2 el nivel es el del adaptativo: sin preguntas de opción múltiple el cálculo daría A1.
  const r = nivelFijo ? { ...r0, estimated: nivelFijo as typeof r0.estimated } : r0;
  const pron = pronScores.length ? Math.round(pronScores.reduce((a, b) => a + b, 0) / pronScores.length) : null;

  const exprPayload = useMemo(
    () => Object.entries(exprAnswers).filter(([, v]) => v && v.trim()).map(([id, text]) => ({ id: Number(id), text })),
    [exprAnswers]
  );
  const hasOpen = exprPayload.length > 0 || !!written.text?.trim();
  const hasLead = !!(person.email || person.phone || person.name);

  const [open, setOpen] = useState<OpenEval | null>(null);
  const [loadingOpen, setLoadingOpen] = useState(hasOpen);

  // Fase 2: nivel final = comprensión (θ del adaptativo, peso doble) + redacción (rúbrica). lib/nivelFinal.ts
  const final = useMemo(() => {
    if (!nivelFijo || loadingOpen) return null;
    let theta: number | null = null;
    try {
      theta = JSON.parse(localStorage.getItem("cve_adaptive_result") || "null")?.avgTheta ?? null;
    } catch {}
    return nivelFinal({ thetaComprension: theta, nivelComprension: nivelFijo as Cefr, rubrica: open?.written?.rubrica ?? null });
  }, [nivelFijo, loadingOpen, open]);
  const guardadoFinal = useRef(false);
  useEffect(() => {
    if (!final || guardadoFinal.current) return;
    guardadoFinal.current = true;
    localStorage.setItem("cve_level", final.nivel);
    const detalle = {
      comprension: final.comprension,
      expresion: final.expresion,
      subnivel: final.subnivel,
      media_bandas: final.mediaBandas,
      revisar: final.revisar,
      rubrica: open?.written?.rubrica ?? null,
      corrector: open?.source ?? null,
      pronunciacion: pron, // orientativa: no entra en el nivel
    };
    if (loggedIn) {
      fetch("/api/profile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ result: { level: final.nivel, type: "final", final: detalle } }) }).catch(() => {});
    } else {
      let idZoho: string | null = null;
      try {
        idZoho = localStorage.getItem("cve_zoho_id");
      } catch {}
      const body = idZoho
        ? { idZoho, lang, stage: "result", level: final.nivel, tipo: "final", detalle } // entrada A: sin datos personales
        : person.email
          ? { ...person, lang, stage: "result", level: final.nivel, tipo: "final", detalle }
          : null;
      if (body) fetch("/api/leads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => {});
    }
  }, [final]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!nivelFijo && typeof window !== "undefined") localStorage.setItem("cve_level", r.estimated);
    if (hasLead && !nivelFijo) {
      fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...person, level: r.estimated, grammarPercent: r.percent, pronunciation: pron, lang, stage: "result" }),
      }).catch(() => {});
    }
    // Si hay sesión, persiste el resultado en el perfil del usuario (no en la fase 2: el nivel ya está guardado)
    if (loggedIn && !nivelFijo) {
      fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          result: {
            level: r.estimated,
            grammarPercent: r.percent,
            pronunciation: pron,
            type: testType ?? undefined,
            ...(proctorInfo
              ? {
                  proctor: {
                    verified: true,
                    name: proctorInfo.name,
                    photo: proctorInfo.photo,
                    doc: proctorInfo.doc,
                    checks: proctorInfo.checks,
                    biometric: proctorInfo.biometric,
                    matches: proctorInfo.matches,
                    mismatches: proctorInfo.mismatches,
                    similarity: proctorInfo.similarity,
                  },
                }
              : {}),
          },
        }),
      }).catch(() => {});
    }
    if (hasOpen) {
      const band = WRITTEN_PROMPTS.find((w) => w.id === written.id)?.band;
      fetch("/api/evaluar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expressions: exprPayload,
          written: written.text?.trim() ? { band, text: written.text } : undefined,
          objetivo: nivelFijo ?? undefined, // la rúbrica se aplica respecto al nivel medido en comprensión
          lang,
        }),
      })
        .then((res) => res.json())
        .then(setOpen)
        .catch(() => {})
        .finally(() => setLoadingOpen(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tipo =
    r.estimated === "A1" || r.estimated === "A2"
      ? L(lang, {
          es: "Construye una base sólida con un curso intensivo y prepárate para el DELE A2.",
          en: "Build a solid base with an intensive course and prepare for DELE A2.",
          ar: "ابنِ أساسًا متينًا بدورة مكثّفة واستعدّ لاختبار DELE A2.",
          zh: "通过强化课程打好坚实基础，并备考 DELE A2。",
          sv: "Bygg en stabil grund med en intensivkurs och förbered dig för DELE A2.",
          fr: "Bâtissez une base solide avec un cours intensif et préparez le DELE A2.",
          pt: "Construa uma base sólida com um curso intensivo e prepare o DELE A2.",
          de: "Bauen Sie mit einem Intensivkurs eine solide Basis auf und bereiten Sie sich auf das DELE A2 vor.",
          it: "Costruisci una base solida con un corso intensivo e preparati al DELE A2.",
          ru: "Заложите прочную базу на интенсивном курсе и подготовьтесь к DELE A2.",
          ja: "集中コースで確かな基礎を築き、DELE A2 に備えましょう。", hi: "सघन कोर्स से मज़बूत आधार बनाएँ और DELE A2 की तैयारी करें।", ko: "집중 코스로 탄탄한 기초를 쌓고 DELE A2를 준비하세요.",
        })
      : r.estimated === "B1" || r.estimated === "B2"
      ? L(lang, {
          es: "Tu nivel ya abre puertas: combina español profesional con certificación oficial.",
          en: "Your level already opens doors: combine professional Spanish with official certification.",
          ar: "مستواك يفتح لك الأبواب: اجمع بين الإسبانية المهنية والشهادة الرسمية.",
          zh: "你的水平已能打开机会：将职业西班牙语与官方认证结合。",
          sv: "Din nivå öppnar redan dörrar: kombinera yrkesspanska med officiell certifiering.",
          fr: "Votre niveau ouvre déjà des portes : associez l'espagnol professionnel à une certification officielle.",
          pt: "O seu nível já abre portas: combine espanhol profissional com certificação oficial.",
          de: "Ihr Niveau öffnet bereits Türen: Verbinden Sie Berufsspanisch mit offizieller Zertifizierung.",
          it: "Il tuo livello apre già porte: unisci lo spagnolo professionale a una certificazione ufficiale.",
          ru: "Ваш уровень уже открывает двери: сочетайте профессиональный испанский с официальным сертификатом.",
          ja: "あなたのレベルはすでに道を開きます。専門スペイン語と公式認定を組み合わせましょう。", hi: "आपका स्तर पहले से अवसर खोलता है: पेशेवर स्पेनिश को आधिकारिक प्रमाणन के साथ जोड़ें।", ko: "당신의 레벨은 이미 기회를 엽니다: 전문 스페인어와 공식 인증을 결합하세요.",
        })
      : L(lang, {
          es: "Pulir matices C1/C2 te hará competitivo en entornos académicos y profesionales exigentes.",
          en: "Polishing C1/C2 nuance will make you competitive in demanding academic and professional settings.",
          ar: "صقل تفاصيل C1/C2 سيجعلك تنافسيًا في البيئات الأكاديمية والمهنية الصعبة.",
          zh: "打磨 C1/C2 的细微之处，会让你在要求严苛的学术与职业环境中更具竞争力。",
          sv: "Att finslipa C1/C2-nyanser gör dig konkurrenskraftig i krävande akademiska och professionella miljöer.",
          fr: "Peaufiner les nuances C1/C2 vous rendra compétitif dans des contextes universitaires et professionnels exigeants.",
          pt: "Aperfeiçoar as nuances C1/C2 tornará você competitivo em ambientes académicos e profissionais exigentes.",
          de: "Das Verfeinern der C1/C2-Nuancen macht Sie in anspruchsvollen akademischen und beruflichen Umfeldern wettbewerbsfähig.",
          it: "Affinare le sfumature C1/C2 ti renderà competitivo in contesti accademici e professionali esigenti.",
          ru: "Отточив нюансы C1/C2, вы станете конкурентоспособны в требовательной академической и профессиональной среде.",
          ja: "C1/C2 のニュアンスを磨けば、要求の高い学術・職業環境で競争力を持てます。", hi: "C1/C2 की बारीकियाँ निखारने से आप कठिन शैक्षणिक और पेशेवर माहौल में प्रतिस्पर्धी बनेंगे।", ko: "C1/C2 뉘앙스를 다듬으면 까다로운 학술·직업 환경에서 경쟁력을 갖게 됩니다.",
        });

  return (
    <div dir={dir}>
      <SiteHeader />
      <div className="container-cve max-w-3xl py-10 md:py-14">
        <span className="eyebrow text-brand">{t("res.title")}</span>

        <div className="card mt-3 overflow-hidden">
          <div className="flex flex-col items-center gap-2 bg-[var(--color-bone)] p-8 text-center">
            <span className="text-sm text-ink-soft">{final ? t("final.title") : t("res.level")}</span>
            <div className="display-xl text-brand">{final?.nivel ?? r.estimated}</div>
            {final && <div className="text-sm text-ink-soft">{final.subnivel}</div>}
            <p className="max-w-md text-sm text-ink-soft">{levelDescription(final?.nivel ?? r.estimated, lang)}</p>
            {final && (
              <div className="mt-2 flex flex-wrap justify-center gap-2 text-sm">
                <span className="chip">{t("final.comp")}: {final.comprension}</span>
                {final.expresion && <span className="chip">{t("final.expr")}: {final.expresion}</span>}
              </div>
            )}
            {final && <p className="mt-1 max-w-md text-xs text-ink-soft">{t("final.how")}</p>}
            {final?.revisar && <p className="mt-2 max-w-md rounded-xl bg-white px-3 py-2 text-sm">🧑‍🏫 {t("final.revisar")}</p>}
          </div>

          <div className="grid gap-4 p-6 sm:grid-cols-2">
            {!nivelFijo && <div className="rounded-2xl border border-[var(--color-line)] p-4">
              <div className="text-sm text-ink-soft">{t("res.grammar")}</div>
              <div className="mt-1 font-display text-3xl">{r.correct}/{r.total}</div>
              <div className="text-xs text-ink-soft">{r.percent}% {t("res.correct")}</div>
            </div>}
            <div className="rounded-2xl border border-[var(--color-line)] p-4">
              <div className="text-sm text-ink-soft">{t("res.pronunciation")}</div>
              <div className="mt-1 font-display text-3xl">{pron !== null ? `${pron}%` : "—"}</div>
              <div className="text-xs text-ink-soft">{pronScores.length} {L(lang, { es: "frases", en: "sentences", ar: "جمل", zh: "句", sv: "meningar", fr: "phrases", pt: "frases", de: "Sätze", it: "frasi", ru: "предложений", ja: "文", hi: "वाक्य", ko: "문장" })}</div>
            </div>
          </div>

          <div className="space-y-2 px-6 pb-6">
            {!nivelFijo && r.byLevel.map((b) => (
              <div key={b.level} className="flex items-center gap-3">
                <span className="w-8 text-sm font-medium">{b.level}</span>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[var(--color-bone-2)]">
                  <div className="h-full rounded-full bg-brand" style={{ width: `${Math.round(b.acc * 100)}%` }} />
                </div>
                <span className="w-12 text-end text-xs text-ink-soft">{b.correct}/{b.total}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Identidad verificada (certificación con proctoring + cotejo facial) */}
        {proctorInfo && (
          <div className="card mt-5 flex items-start gap-4 p-6">
            <div className="flex shrink-0 gap-2">
              {proctorInfo.photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={proctorInfo.photo} alt="" className="h-16 w-16 rounded-xl object-cover" title={t("proctor.verified")} />
              ) : (
                <span className="flex h-16 w-16 items-center justify-center rounded-xl bg-[var(--color-brand-50)] text-2xl">🪪</span>
              )}
              {proctorInfo.doc && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={proctorInfo.doc} alt="" className="h-16 w-24 rounded-xl border border-[var(--color-line)] object-cover" title={t("proctor.docCaptured")} />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="chip !border-brand text-brand">✓ {t("proctor.verified")}</span>
                {proctorInfo.doc && (
                  <span className="chip !border-emerald-300 text-emerald-600">📄 {t("proctor.docCaptured")}</span>
                )}
                {proctorInfo.biometric && (
                  <span className="chip !border-emerald-300 text-emerald-600">🔬 {t("proctor.biometric")}</span>
                )}
              </div>
              <p className="mt-1.5 text-sm text-ink-soft">
                {t("proctor.resultNote").replace("{name}", proctorInfo.name).replace("{n}", String(proctorInfo.checks))}
              </p>
              {proctorInfo.biometric && (
                <p className="mt-1 text-sm text-ink-soft">
                  {t("proctor.resultMatch")
                    .replace("{m}", String(proctorInfo.matches))
                    .replace("{n}", String(proctorInfo.matches + proctorInfo.mismatches))
                    .replace("{s}", proctorInfo.similarity != null ? String(proctorInfo.similarity) : "—")}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Producción escrita y oral */}
        {hasOpen && (
          <div className="card mt-5 p-6">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-medium">{t("res.production")}</h2>
              {open?.source === "claude" && <span className="chip !border-brand text-brand">✨ {t("res.aiGraded")}</span>}
            </div>
            {loadingOpen ? (
              <p className="text-sm text-ink-soft">⏳ {t("res.evaluating")}</p>
            ) : open ? (
              <div className="space-y-2.5">
                {open.expressions?.map((e) => {
                  const meta = EXPRESSIONS.find((x) => x.id === e.id);
                  return (
                    <div key={e.id} className="flex items-start gap-3 rounded-xl border border-[var(--color-line)] p-3">
                      <span className={`chip shrink-0 ${e.ok ? "!border-brand text-brand" : "text-ink-soft"}`}>
                        {e.ok ? `✓ ${t("res.exprOk")}` : t("res.exprNo")}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium">“{meta?.phrase}”</p>
                        {e.feedback && <p className="mt-0.5 text-xs text-ink-soft">{e.feedback}</p>}
                      </div>
                    </div>
                  );
                })}
                {open.written && (
                  <div className="rounded-xl border border-[var(--color-line)] p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="chip !border-brand text-brand">{t("res.textLevel")}: {open.written.band}</span>
                      <span className="text-xs text-ink-soft">{open.written.wordCount} {t("res.words")}</span>
                    </div>
                    {open.written.feedback && <p className="mt-2 text-sm text-ink-soft">{open.written.feedback}</p>}
                    {nivelFijo && open.written.rubrica && (
                      <div className="mt-3 space-y-2">
                        {CRITERIOS.map((c) => (
                          <div key={c}>
                            <div className="flex items-center gap-3">
                              <span className="w-28 shrink-0 text-xs font-medium">{t(`rub.${c}`)}</span>
                              <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--color-bone-2)]">
                                <div className="h-full rounded-full bg-brand" style={{ width: `${(open.written!.rubrica![c].banda / 3) * 100}%` }} />
                              </div>
                              <span className="w-8 text-end text-xs text-ink-soft">{open.written!.rubrica![c].banda}/3</span>
                            </div>
                            {open.source === "claude" && open.written!.rubrica![c].evidencia && (
                              <p className="ms-28 mt-0.5 ps-3 text-xs italic text-ink-soft">“{open.written!.rubrica![c].evidencia}”</p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : null}
          </div>
        )}

        <div className="mt-5">
          <CertificadoCTA email={person.email} name={person.name} />
        </div>

        <div className="card mt-5 p-6">
          <h2 className="text-lg font-medium">{t("res.next")}</h2>
          <p className="mt-2 text-sm text-ink-soft">{tipo}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link href="/recomendacion" className="btn btn-primary">🎯 {t("res.seeCourse")}</Link>
            <Link href="/orientacion" className="btn btn-ghost">{t("res.seeRoutes")}</Link>
            {loggedIn && <Link href="/panel" className="btn btn-ghost">{t("auth.myPanel")} →</Link>}
          </div>
          {hasLead && <p className="mt-3 text-xs text-ink-soft">✓ {t("res.savedHint")}</p>}
        </div>

        <p className="mt-4 text-xs text-ink-soft">⚠️ {t("res.disclaimer")}</p>
      </div>
    </div>
  );
}
