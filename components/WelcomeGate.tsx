"use client";

import { useState, useRef, useEffect } from "react";
import { useI18n, LANGS, type Lang } from "@/lib/i18n";
import { Logo } from "./Logo";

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
  const [show, setShow] = useState(false);
  const [step, setStep] = useState<"lang" | "video">("lang");
  const [muted, setMuted] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && !localStorage.getItem("cve_welcomed")) setShow(true);
  }, []);

  // Al entrar al paso de vídeo intentamos reproducir con sonido; si el navegador
  // lo bloquea, silenciamos y reintentamos (autoplay silenciado siempre permitido).
  useEffect(() => {
    if (step !== "video") return;
    const v = videoRef.current;
    if (!v) return;
    v.muted = false;
    setMuted(false);
    v.play().catch(() => {
      v.muted = true;
      setMuted(true);
      v.play().catch(() => {});
    });
  }, [step]);

  const pick = (l: Lang) => {
    setLang(l);
    setStep("video");
  };
  // Detiene la reproducción y entra al sitio. Se dispara con el botón inferior
  // o tocando/clicando en cualquier parte de la pantalla del vídeo.
  const finish = () => {
    try {
      videoRef.current?.pause();
    } catch {
      /* el elemento ya no existe */
    }
    if (typeof window !== "undefined") localStorage.setItem("cve_welcomed", "1");
    setShow(false);
  };
  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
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
        // Tocar/clicar en cualquier parte detiene el vídeo y entra al sitio.
        <div onClick={finish} className="relative flex-1 cursor-pointer bg-black">
          <video
            ref={videoRef}
            src={`/brand/video/welcome-${videoLang}.mp4`}
            autoPlay
            loop
            playsInline
            className="h-full w-full object-contain"
          />
          {/* El botón de sonido NO debe avanzar → detiene la propagación */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              toggleMute();
            }}
            aria-label="sound"
            className="absolute end-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-black/50 text-lg text-white backdrop-blur transition hover:bg-black/70"
          >
            {muted ? "🔇" : "🔊"}
          </button>
          <div className="absolute inset-x-0 bottom-0 flex justify-center bg-gradient-to-t from-black/70 to-transparent p-6 pb-9">
            <button
              onClick={(e) => {
                e.stopPropagation();
                finish();
              }}
              className="btn btn-primary text-base shadow-xl"
            >
              {t("welcome.skip")} →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
