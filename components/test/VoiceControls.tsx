"use client";

import { useEffect, useRef, useState } from "react";
import { elegirVoz, useSTT, useTTS, useVoz } from "@/lib/speech";
import { useI18n } from "@/lib/i18n";

/** Botón de micrófono. Llama onText con la transcripción (parcial/final). */
export function Mic({
  bcp47 = "es-ES",
  onText,
}: {
  bcp47?: string;
  onText: (text: string, confidence: number) => void;
}) {
  const { t } = useI18n();
  const { supported, listening, transcript, final, confidence, start, stop } = useSTT();
  // Lo que ha dicho el propio alumno se repite con la voz del navegador: no se manda a ElevenLabs.
  const tts = useTTS({ soloNavegador: true });
  const cb = useRef(onText);
  const confRef = useRef(confidence);
  useEffect(() => {
    cb.current = onText;
    confRef.current = confidence;
  });

  // Confirmación persistente de que el micro captó: el último texto confirmado (se actualiza durante el render).
  const [lastRecorded, setLastRecorded] = useState("");
  const [finalVisto, setFinalVisto] = useState(final);
  if (final !== finalVisto) {
    setFinalVisto(final);
    if (final) setLastRecorded(final);
  }

  // Emite SOLO el texto confirmado, una vez por enunciado. Antes emitía en cada
  // resultado parcial de la Web Speech API → con consumidores que acumulan, el
  // texto salía duplicado/triplicado.
  useEffect(() => {
    if (final) cb.current(final, confRef.current);
  }, [final]);

  if (!supported) {
    return (
      <p className="rounded-xl border border-[var(--color-line)] bg-[var(--color-bone)] px-3 py-2 text-xs text-ink-soft">
        ⚠️ {t("voice.unsupported")}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => (listening ? stop() : start(bcp47))}
          className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-xl transition ${
            listening ? "bg-brand text-white rec-pulse" : "bg-ink text-white hover:bg-black"
          }`}
          aria-label={t("voice.tap")}
        >
          🎙️
        </button>
        {listening ? (
          <div className="flex h-8 items-end gap-1">
            {[0.4, 0.9, 0.5, 1, 0.6, 0.85, 0.4].map((h, i) => (
              <span key={i} className="eq-bar w-1 rounded-full bg-brand" style={{ height: `${h * 100}%`, animationDelay: `${i * 0.07}s` }} />
            ))}
          </div>
        ) : (
          <span className="text-sm text-ink-soft">{lastRecorded ? t("voice.tapAgain") : t("voice.tap")}</span>
        )}
        {listening && transcript && (
          <span className="ms-1 truncate text-sm text-ink">
            <span className="text-ink-soft">{t("voice.heard")} </span>“{transcript}”
          </span>
        )}
      </div>

      {/* Confirmación de grabación: qué se ha captado + escuchar / re-grabar */}
      {!listening && lastRecorded && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-bone)] px-3 py-2 text-sm">
          <span className="font-medium text-emerald-600">✓ {t("voice.recorded")}</span>
          <span className="min-w-0 flex-1 truncate text-ink">“{lastRecorded}”</span>
          <button
            type="button"
            onClick={() => alternarLectura(tts, () => tts.speak(lastRecorded, bcp47))}
            className="inline-flex items-center gap-1 rounded-full border border-[var(--color-line)] bg-white px-2.5 py-1 text-xs transition hover:border-ink"
          >
            {tts.speaking && !tts.paused ? `⏸️ ${t("test.pauseAudio")}` : tts.paused ? `▶️ ${t("test.resumeAudio")}` : `🔊 ${t("voice.playback")}`}
          </button>
          <button
            type="button"
            onClick={() => start(bcp47)}
            className="inline-flex items-center gap-1 rounded-full border border-[var(--color-line)] bg-white px-2.5 py-1 text-xs transition hover:border-brand hover:text-brand"
          >
            🔁 {t("voice.reRecord")}
          </button>
        </div>
      )}
    </div>
  );
}

type TTS = ReturnType<typeof useTTS>;

/** Pulsar mientras suena: pausa; en pausa: sigue; si no suena nada: empieza. */
export function alternarLectura(tts: TTS, empezar: () => void) {
  if (!tts.speaking) empezar();
  else if (tts.paused) tts.resume();
  else tts.pause();
}

/** Botón para escuchar un texto fijo de la web (voz elegida; si no hay, la del navegador). Mientras suena, pausa y sigue. */
export function Listen({ text, bcp47 = "es-ES", label }: { text: string; bcp47?: string; label?: string }) {
  const { t } = useI18n();
  const tts = useTTS();
  if (!tts.supported) return null;
  const sonando = tts.speaking && !tts.paused;
  return (
    <button
      type="button"
      onClick={() => alternarLectura(tts, () => tts.speak(text, bcp47))}
      aria-label={sonando ? t("test.pauseAudio") : tts.paused ? t("test.resumeAudio") : (label ?? t("mode.listen"))}
      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-line)] bg-white px-3 py-1.5 text-sm hover:border-ink transition"
    >
      <span>{sonando ? "⏸️" : tts.paused ? "▶️" : "🔊"}</span>
      {sonando ? t("test.pauseAudio") : tts.paused ? t("test.resumeAudio") : (label ?? t("mode.listen"))}
    </button>
  );
}

/** Elegir la voz de la web: mujer (Cristina) u hombre (Fer). Vale para toda la web y se recuerda en el navegador. */
export function SelectorVoz({ className = "" }: { className?: string }) {
  const { t } = useI18n();
  const voz = useVoz();
  return (
    <div role="radiogroup" aria-label={t("voice.choose")} className={`inline-flex items-center gap-1 text-sm ${className}`}>
      <span className="me-1 text-ink-soft">{t("voice.choose")}:</span>
      {(["f", "m"] as const).map((v) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={voz === v}
          onClick={() => elegirVoz(v)}
          className={`rounded-full border px-3 py-1 transition ${voz === v ? "border-brand bg-brand/5 text-brand" : "border-[var(--color-line)] bg-white hover:border-ink"}`}
        >
          {t(v === "f" ? "voice.female" : "voice.male")}
        </button>
      ))}
    </div>
  );
}
