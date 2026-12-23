"use client";

// ============================================================
// Fase 2 del evaluador: expresión escrita y oral con las tareas del test de Carlos V (lib/bancoCV),
// al nivel provisional del test (correo de Carlos V, 26/10): UNA tarea escrita y UNA oral de ese nivel
// (si hay dos, una al azar). La grabación dura lo que marque la tarea (de 1-3 a 3-4 minutos), se guarda
// hasta que Zoho la descarga y el navegador la transcribe para la pre-corrección. La valida un profesor en /docente.
// ============================================================

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { CertificadoCTA } from "@/components/CertificadoCTA";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/useAuth";
import { tr } from "@/lib/adaptiveI18n";
import { useSTT } from "@/lib/speech";
import { TAREAS_ESCRITAS, TAREAS_ORALES, type TareaEscrita, type TareaOral } from "@/lib/bancoCV";
import type { Cefr } from "@/lib/questions";

type Paso = "intro" | "escrita" | "oral" | "enviando" | "resultado";
type Resultado = {
  nivel: string;
  subnivel: string;
  comprension: string;
  escritas: { tarea: string; titulo: string; nivel: string | null; feedback: string | null }[];
  oral: { titulo: string; nivel: string | null; feedback: string | null; fuente?: string } | null;
};

const azar = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
const palabras = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;

export default function ProduccionPage() {
  const { lang, dir, t } = useI18n();
  const { user } = useAuth();
  const [nivel, setNivel] = useState<string | null>(null);
  const [theta, setTheta] = useState<number | null>(null);
  const [idZoho, setIdZoho] = useState<string | null>(null);
  const [person, setPerson] = useState<{ name?: string; email?: string }>({});
  const [consentVoz, setConsentVoz] = useState(false);
  const [escritas, setEscritas] = useState<TareaEscrita[]>([]);
  const [oral, setOral] = useState<TareaOral | null>(null);
  const [textos, setTextos] = useState<Record<string, string>>({});
  const [i, setI] = useState(0);
  const [paso, setPaso] = useState<Paso>("intro");
  const [audio, setAudio] = useState<{ blob: Blob; url: string; segundos: number } | null>(null);
  const [res, setRes] = useState<Resultado | null>(null);
  const [error, setError] = useState(false);
  const stt = useSTT();

  function preparar(n: string) {
    setNivel(n);
    if (!(n in TAREAS_ESCRITAS)) return;
    setEscritas([azar(TAREAS_ESCRITAS[n as Cefr])]);
    setOral(azar(TAREAS_ORALES[n as Cefr]));
  }

  // Datos del test adaptativo (localStorage) y tareas al azar: solo en el navegador, tras montar.
  useEffect(() => {
    queueMicrotask(() => {
      try {
        // Un menor que hizo el test sin datos no hace aquí la fase 2 (no se graba su voz).
        const n = localStorage.getItem("cve_menor") ? null : localStorage.getItem("cve_level");
        if (n) preparar(n);
        const r = JSON.parse(localStorage.getItem("cve_adaptive_result") || "null");
        if (typeof r?.avgTheta === "number") setTheta(r.avgTheta);
        setIdZoho(localStorage.getItem("cve_zoho_id"));
        setPerson(JSON.parse(localStorage.getItem("cve_person") || "{}") ?? {});
        setConsentVoz(!!localStorage.getItem("cve_consent_voz"));
      } catch {}
    });
  }, []);

  // Desde «Mi panel» en otro navegador no está el test guardado: vale el nivel de su cuenta (23/12/2026).
  const nivelCuenta = user?.result?.level;
  useEffect(() => {
    if (!nivel && nivelCuenta) queueMicrotask(() => preparar(nivelCuenta));
  }, [nivel, nivelCuenta]);

  async function enviar() {
    setPaso("enviando");
    setError(false);
    let audioId: string | null = null;
    if (audio && oral) {
      const fd = new FormData();
      fd.append("audio", audio.blob, "oral");
      fd.append("tarea", oral.id);
      fd.append("duracion", String(audio.segundos));
      if (idZoho) fd.append("idZoho", idZoho);
      audioId = await fetch("/api/audio", { method: "POST", body: fd })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => d?.id ?? null)
        .catch(() => null);
    }
    const r = await fetch("/api/produccion", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nivel,
        theta,
        lang,
        idZoho: user ? undefined : idZoho,
        email: user ? undefined : person.email,
        escritas: escritas.map((e) => ({ tarea: e.id, texto: textos[e.id] ?? "" })),
        oral: oral ? { tarea: oral.id, transcripcion: stt.final || stt.transcript, audioId, duracion: audio?.segundos } : null,
      }),
    }).catch(() => null);
    const d = r?.ok ? await r.json() : null;
    if (!d) {
      setError(true);
      setPaso("oral");
      return;
    }
    setRes(d);
    try {
      localStorage.setItem("cve_level_final", d.nivel);
    } catch {}
    setPaso("resultado");
  }

  const tarea = escritas[i];
  return (
    <div dir={dir}>
      <SiteHeader />
      <div className="container-cve max-w-3xl py-8 md:py-12">
        {!nivel && paso === "intro" && (
          <div className="card p-6 text-center">
            <p>{tr(lang, "p2_noLevel")}</p>
            <Link href="/test-adaptativo" className="btn btn-primary mt-4 inline-flex">{tr(lang, "p2_goTest")}</Link>
          </div>
        )}

        {nivel && paso === "intro" && (
          <div>
            <span className="eyebrow text-brand">{tr(lang, "p2_eyebrow")}</span>
            <h1 className="display-lg mt-2">{tr(lang, "p2_title")}</h1>
            <p className="mt-3 text-ink-soft">{tr(lang, "p2_lead", { level: nivel })}</p>
            {!consentVoz && (
              <label className="card mt-5 flex items-start gap-2.5 p-5 text-sm text-ink-soft">
                <input type="checkbox" checked={consentVoz} onChange={(e) => setConsentVoz(e.target.checked)} className="mt-1 accent-[var(--color-brand)]" />
                <span>
                  {`${t("consent.voz")} (${t("form.required")})`}{" "}
                  <Link href="/privacidad" target="_blank" className="text-brand underline underline-offset-2">{t("auth.privacy")}</Link>
                </span>
              </label>
            )}
            <button onClick={() => setPaso(escritas.length ? "escrita" : "oral")} disabled={!consentVoz || !oral} className="btn btn-primary mt-7 w-full text-base disabled:opacity-40">
              {tr(lang, "p2_start")} →
            </button>
          </div>
        )}

        {paso === "escrita" && tarea && (
          <div>
            <p className="text-xs text-ink-soft">✍️ {tr(lang, "p2_writeTask")} {i + 1}/{escritas.length}</p>
            <div className="card mt-3 p-6 md:p-8">
              <span className="chip !border-brand text-brand">{tr(lang, "nivelPregunta", { level: tarea.level })}</span>
              <h2 className="mt-4 text-xl font-medium">{tarea.titulo}</h2>
              <p className="mt-2 text-ink-soft">{tarea.consigna}</p>
              <textarea
                value={textos[tarea.id] ?? ""}
                onChange={(e) => setTextos((x) => ({ ...x, [tarea.id]: e.target.value }))}
                rows={10}
                aria-label={tarea.titulo}
                placeholder={t("test.writeHere")}
                className="mt-5 w-full resize-y rounded-2xl border border-[var(--color-line)] bg-white p-4 outline-none focus:border-brand"
              />
              <p className="mt-2 text-end text-xs text-ink-soft">
                {tr(lang, "p2_words", { n: palabras(textos[tarea.id] ?? ""), min: tarea.palabras[0], max: tarea.palabras[1] })}
              </p>
            </div>
            <button
              onClick={() => (i < escritas.length - 1 ? setI(i + 1) : setPaso("oral"))}
              disabled={palabras(textos[tarea.id] ?? "") < Math.ceil(tarea.palabras[0] / 2)}
              className="btn btn-primary mt-6 w-full text-base disabled:opacity-40"
            >
              {tr(lang, "next")} →
            </button>
          </div>
        )}

        {paso === "oral" && oral && (
          <div>
            <p className="text-xs text-ink-soft">🎙️ {tr(lang, "p2_oralTask")}</p>
            <div className="card mt-3 p-6 md:p-8">
              <span className="chip !border-brand text-brand">{tr(lang, "nivelPregunta", { level: oral.level })}</span>
              <h2 className="mt-4 text-xl font-medium">{oral.titulo}</h2>
              <p className="mt-2 text-ink-soft">{oral.consigna}</p>
              {oral.imagenes && (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {oral.imagenes.map((im) => (
                    <figure key={im.src}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- ilustración SVG estática */}
                      <img src={im.src} alt={im.alt} className="w-full rounded-xl border border-[var(--color-line)]" />
                      <figcaption className="mt-1 text-center text-xs text-ink-soft">{im.nombre}</figcaption>
                    </figure>
                  ))}
                </div>
              )}
              {oral.puntos && (
                <ul className="mt-3 list-disc space-y-1 ps-5 text-ink-soft">
                  {oral.puntos.map((p) => <li key={p}>{p}</li>)}
                </ul>
              )}
              <p className="mt-4 text-sm text-ink-soft">{tr(lang, "p2_oralHint", { min: oral.segundos[0] / 60, max: oral.segundos[1] / 60 })}</p>
              <Grabadora lang={lang} stt={stt} audio={audio} setAudio={setAudio} minS={oral.segundos[0]} maxS={oral.segundos[1]} />
              {!stt.supported && <p className="mt-3 text-xs text-ink-soft">{tr(lang, "p2_noTranscript")}</p>}
            </div>
            {error && <p className="mt-3 text-sm text-brand">{tr(lang, "p2_error")}</p>}
            <button onClick={enviar} disabled={!audio || audio.segundos < oral.segundos[0]} className="btn btn-primary mt-6 w-full text-base disabled:opacity-40">
              {tr(lang, "p2_send")} →
            </button>
          </div>
        )}

        {paso === "enviando" && <p className="card p-8 text-center text-ink-soft">{tr(lang, "p2_sending")}</p>}

        {paso === "resultado" && res && (
          <div>
            <span className="eyebrow text-brand">{tr(lang, "p2_resultTitle")}</span>
            <div className="mt-4 flex flex-wrap items-center gap-5">
              <div role="img" aria-label={`${tr(lang, "p2_final")}: ${res.nivel}`} className="flex h-36 w-36 shrink-0 flex-col items-center justify-center rounded-full border-4 border-double border-brand bg-brand/5 text-center">
                <div className="px-4 text-[9px] uppercase leading-tight tracking-wider text-ink-soft">Carlos V<br />Education</div>
                <div className="font-display text-5xl leading-none text-brand">{res.nivel}</div>
                <div className="mt-1 text-xs text-ink-soft">{res.subnivel} · MCER</div>
              </div>
              <p className="min-w-0 flex-1 text-sm text-ink-soft">{tr(lang, "p2_final")}</p>
            </div>
            <div role="note" className="mt-5 rounded-2xl border-2 border-brand bg-brand/5 p-4 text-sm font-medium">
              ⚠️ {tr(lang, "p2_pending")} {tr(lang, "avisoLegal")}
            </div>
            <div className="card mt-6 divide-y divide-[var(--color-line)]">
              {[...res.escritas, ...(res.oral ? [res.oral] : [])].map((x) => (
                <div key={x.titulo} className="p-5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium">{x.titulo}</span>
                    {x.nivel && <span className="chip !border-brand text-brand">{x.nivel}</span>}
                  </div>
                  {x.feedback && <p className="mt-2 text-sm text-ink-soft">{x.feedback}</p>}
                </div>
              ))}
            </div>
            <div className="mt-6">
              <CertificadoCTA email={user?.email || person.email} name={user?.name || person.name} />
            </div>
            <Link href="/recomendacion" className="btn btn-ghost mt-4 w-full text-base">🎯 {tr(lang, "ctaReco")}</Link>
          </div>
        )}
      </div>
      <SiteFooter />
    </div>
  );
}

// Grabación con MediaRecorder (1–3 min) y transcripción en vivo del navegador (si la tiene).
function Grabadora({ lang, stt, audio, setAudio, minS, maxS }: {
  lang: string;
  minS: number;
  maxS: number;
  stt: ReturnType<typeof useSTT>;
  audio: { blob: Blob; url: string; segundos: number } | null;
  setAudio: (a: { blob: Blob; url: string; segundos: number } | null) => void;
}) {
  const [grabando, setGrabando] = useState(false);
  const [seg, setSeg] = useState(0);
  const [fallo, setFallo] = useState(false);
  const rec = useRef<MediaRecorder | null>(null);
  const reloj = useRef<ReturnType<typeof setInterval> | null>(null);
  const inicio = useRef(0);

  useEffect(() => () => {
    if (reloj.current) clearInterval(reloj.current);
    rec.current?.stream.getTracks().forEach((t) => t.stop());
  }, []);

  async function empezar() {
    setFallo(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const tipo = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"].find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
      const r = new MediaRecorder(stream, tipo ? { mimeType: tipo, audioBitsPerSecond: 64000 } : undefined);
      const trozos: Blob[] = [];
      r.ondataavailable = (e) => e.data.size && trozos.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(trozos, { type: (r.mimeType || "audio/webm").split(";")[0] });
        setAudio({ blob, url: URL.createObjectURL(blob), segundos: Math.round((Date.now() - inicio.current) / 1000) });
      };
      if (audio) URL.revokeObjectURL(audio.url);
      setAudio(null);
      stt.reset();
      if (stt.supported) stt.start("es-ES", true);
      inicio.current = Date.now();
      setSeg(0);
      r.start(1000);
      rec.current = r;
      setGrabando(true);
      reloj.current = setInterval(() => {
        const s = Math.round((Date.now() - inicio.current) / 1000);
        setSeg(s);
        if (s >= maxS) parar();
      }, 500);
    } catch {
      setFallo(true);
    }
  }

  function parar() {
    if (reloj.current) clearInterval(reloj.current);
    reloj.current = null;
    if (rec.current?.state === "recording") rec.current.stop();
    stt.stop();
    setGrabando(false);
  }

  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  return (
    <div className="mt-5 rounded-2xl border border-[var(--color-line)] bg-[var(--color-bone)] p-5 text-center">
      <div className="font-display text-3xl tabular-nums" aria-live="polite">{mmss(grabando ? seg : audio?.segundos ?? 0)} / {mmss(maxS)}</div>
      {grabando ? (
        <button onClick={parar} disabled={seg < minS} className="btn btn-primary mt-4 disabled:opacity-40">⏹ {tr(lang, "p2_stop")}</button>
      ) : (
        <button onClick={empezar} className="btn btn-dark mt-4">🎙️ {audio ? tr(lang, "p2_again") : tr(lang, "p2_rec")}</button>
      )}
      {grabando && seg < minS && <p className="mt-2 text-xs text-ink-soft">{tr(lang, "p2_minTime", { min: minS / 60, s: minS - seg })}</p>}
      {audio && !grabando && <audio src={audio.url} controls className="mt-4 w-full" />}
      {stt.transcript && <p className="mt-4 text-start text-sm text-ink-soft">“{stt.transcript}”</p>}
      {fallo && <p className="mt-3 text-sm text-brand">{tr(lang, "p2_micError")}</p>}
    </div>
  );
}
