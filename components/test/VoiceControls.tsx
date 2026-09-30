"use client";

import { useEffect, useRef, useState } from "react";
import { useSTT, useTTS } from "@/lib/speech";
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
  const tts = useTTS();
  const [lastRecorded, setLastRecorded] = useState("");
  const cb = useRef(onText);
  cb.current = onText;
  const confRef = useRef(confidence);
  confRef.current = confidence;

  // Emite SOLO el texto confirmado, una vez por enunciado. Antes emitía en cada
  // resultado parcial de la Web Speech API → con consumidores que acumulan, el
  // texto salía duplicado/triplicado.
  useEffect(() => {
    if (final) {
      cb.current(final, confRef.current);
      setLastRecorded(final); // confirmación persistente de que el micro captó
    }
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
            onClick={() => tts.speak(lastRecorded, bcp47)}
            className="inline-flex items-center gap-1 rounded-full border border-[var(--color-line)] bg-white px-2.5 py-1 text-xs transition hover:border-ink"
          >
            🔊 {t("voice.playback")}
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

/** Botón para escuchar un texto (TTS). */
export function Listen({ text, bcp47 = "es-ES", label }: { text: string; bcp47?: string; label?: string }) {
  const { t } = useI18n();
  const { supported, speaking, speak, stop } = useTTS();
  if (!supported) return null;
  return (
    <button
      type="button"
      onClick={() => (speaking ? stop() : speak(text, bcp47))}
      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-line)] bg-white px-3 py-1.5 text-sm hover:border-ink transition"
    >
      <span>{speaking ? "⏸️" : "🔊"}</span>
      {label ?? t("mode.listen")}
    </button>
  );
}
