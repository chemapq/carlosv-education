"use client";

import { useState, useRef, useEffect } from "react";
import { useI18n, LANGS, type Lang } from "@/lib/i18n";
import { Logo } from "./Logo";
import { useDelNavegador } from "@/lib/navegador";

// Idiomas del portal de entrada (los que tienen vídeo de bienvenida)
const GATE_LANGS: Lang[] = ["es", "en", "fr", "it", "zh", "ar", "ru"];
const VIDEO_LANGS = new Set<Lang>(GATE_LANGS);

/**
 * Portal de entrada: elige idioma → vídeo de bienvenida en bucle (con botón
 * para saltar y entrar) → landing del producto. Se muestra una sola vez
 * (localStorage cve_welcomed); el idioma elegido queda fijado para todo el sitio.
 */
export function WelcomeGate() {
  const { t, setLang, lang } = useI18n();
  // Se muestra una vez: en el servidor y al hidratar cuenta como ya visto, así no aparece y desaparece.
  const yaVisto = useDelNavegador(() => !!localStorage.getItem("cve_welcomed"), true);
  const [cerrado, setCerrado] = useState(false);
  const show = !yaVisto && !cerrado;
  const [step, setStep] = useState<"lang" | "video">("lang");
  const videoRef = useRef<HTMLVideoElement>(null);

  // Al entrar al paso de vídeo intentamos reproducir con sonido; si el navegador
  // lo bloquea, silenciamos y reintentamos (autoplay silenciado siempre permitido).
  useEffect(() => {
    if (step !== "video") return;
    const v = videoRef.current;
    if (!v) return;
    v.muted = false;
    v.play().catch(() => {
      v.muted = true;
      v.play().catch(() => {});
    });
  }, [step]);

  const pick = (l: Lang) => {
    setLang(l);
    setStep("video");
  };
  // Detiene la reproducción y entra al sitio (X o botón de debajo del vídeo).
  const finish = () => {
    try {
      videoRef.current?.pause();
    } catch {
      /* el elemento ya no existe */
    }
    if (typeof window !== "undefined") localStorage.setItem("cve_welcomed", "1");
    setCerrado(true);
  };
  if (!show) return null;

  const videoLang: Lang = VIDEO_LANGS.has(lang) ? lang : "es";

  return (
    <div className="fixed inset-0 z-[100] flex flex-col">
      {step === "lang" ? (
        <div className="flex min-h-full flex-col items-center justify-center gap-8 bg-[var(--color-bone)] px-6 py-12">
          <Logo height={46} />
          <div className="text-center">
            <h1 className="font-display text-3xl tracking-wide sm:text-4xl">Elige tu idioma</h1>
            <p className="mt-1.5 text-sm text-ink-soft">Choose your language · 选择语言 · اختر لغتك · Выберите язык</p>
          </div>
          <div className="grid w-full max-w-xl grid-cols-2 gap-3 sm:grid-cols-3">
            {GATE_LANGS.map((code) => {
              const L = LANGS.find((x) => x.code === code)!;
              return (
                <button
                  key={code}
                  onClick={() => pick(code)}
                  className="flex items-center gap-3 rounded-2xl border border-[var(--color-line)] bg-white px-4 py-3.5 text-start transition hover:-translate-y-0.5 hover:border-brand hover:shadow-[0_16px_32px_-20px_rgba(184,27,25,.55)]"
                >
                  <span className="text-2xl">{L.flag}</span>
                  <span className="font-medium">{L.native}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        // Ventana centrada (no pantalla completa) para que los subtítulos y el texto se lean enteros.
        // Controles nativos: pausa, volver al principio, volumen. Se sale con la X o con el botón de debajo.
        <div className="flex flex-1 flex-col items-center justify-center gap-5 bg-black/85 p-4 sm:p-8">
          <div className="relative w-full max-w-4xl">
            <video
              ref={videoRef}
              src={`/brand/video/welcome-${videoLang}.mp4`}
              autoPlay
              playsInline
              controls
              className="max-h-[72vh] w-full rounded-2xl bg-black object-contain shadow-2xl"
            />
            <button
              onClick={finish}
              aria-label={t("welcome.skip")}
              className="absolute -top-3 -end-3 flex h-10 w-10 items-center justify-center rounded-full bg-white text-xl text-ink shadow-lg transition hover:scale-105"
            >
              ×
            </button>
          </div>
          <button onClick={finish} className="btn btn-primary text-base shadow-xl">
            {t("welcome.skip")} →
          </button>
        </div>
      )}
    </div>
  );
}
