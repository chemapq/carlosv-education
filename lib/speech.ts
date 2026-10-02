"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Lang } from "./i18n";
import { normalize } from "./text";

export { normalize };

// ---------- Mapas de idioma BCP-47 ----------
export const BCP47: Record<Lang, string> = {
  es: "es-ES",
  en: "en-GB",
  ar: "ar-SA",
  zh: "zh-CN",
  sv: "sv-SE",
  fr: "fr-FR",
  pt: "pt-PT",
  de: "de-DE",
  it: "it-IT",
  ru: "ru-RU",
  ja: "ja-JP",
  hi: "hi-IN",
  ko: "ko-KR",
};

// ============================================================
// Tipos mínimos para Web Speech API (no incluidos en lib.dom)
// ============================================================
type SRType = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: any) => void) | null;
  onerror: ((e: any) => void) | null;
  onend: (() => void) | null;
};

function getSR(): (new () => SRType) | null {
  if (typeof window === "undefined") return null;
  return (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition || null;
}

// ============================================================
// Síntesis de voz (TTS) — lee instrucciones y preguntas
// ============================================================
export function useTTS() {
  const [supported, setSupported] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    setSupported(typeof window !== "undefined" && "speechSynthesis" in window);
  }, []);

  const speak = useCallback((text: string, bcp47 = "es-ES", rate = 0.95, onEnd?: () => void) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = bcp47;
    u.rate = rate;
    const voices = window.speechSynthesis.getVoices();
    const match = voices.find((v) => v.lang === bcp47) || voices.find((v) => v.lang.startsWith(bcp47.split("-")[0]));
    if (match) u.voice = match;
    u.onstart = () => setSpeaking(true);
    u.onend = () => {
      setSpeaking(false);
      onEnd?.();
    };
    u.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(u);
  }, []);

  const stop = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
    }
  }, []);

  return { supported, speaking, speak, stop };
}

// ============================================================
// Reconocimiento de voz (STT)
// ============================================================
export function useSTT() {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState(""); // en vivo (confirmado + parcial) para mostrar
  const [final, setFinal] = useState(""); // texto confirmado; se emite una sola vez por enunciado
  const [confidence, setConfidence] = useState(0);
  const recRef = useRef<SRType | null>(null);
  const finalAccum = useRef("");
  // Escucha abierta: el navegador corta tras un silencio; se reengancha hasta que la persona pulse parar.
  const keepOpen = useRef(false);

  useEffect(() => {
    setSupported(!!getSR());
  }, []);

  const start = useCallback((bcp47 = "es-ES", abierta = false) => {
    const SR = getSR();
    if (!SR) return;
    try {
      recRef.current?.abort();
    } catch {}
    const rec = new SR();
    rec.lang = bcp47;
    keepOpen.current = abierta;
    rec.continuous = abierta;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    finalAccum.current = "";
    setTranscript("");
    setFinal("");
    setConfidence(0);

    rec.onresult = (e: any) => {
      let finalText = "";
      let interim = "";
      let conf = 0;
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) {
          finalText += res[0].transcript;
          conf = res[0].confidence || conf;
        } else {
          interim += res[0].transcript;
        }
      }
      // Acumula solo lo CONFIRMADO (isFinal) y lo emite como `final`.
      if (finalText.trim()) {
        finalAccum.current = (finalAccum.current ? finalAccum.current + " " : "") + finalText.trim();
        setFinal(finalAccum.current);
      }
      // Transcript en vivo = confirmado + parcial actual (solo para mostrar).
      const live = (finalAccum.current ? finalAccum.current + (interim ? " " + interim : "") : interim).trim();
      setTranscript(live);
      if (conf) setConfidence(conf);
    };
    rec.onerror = (e: { error?: string }) => {
      if (e?.error === "not-allowed" || e?.error === "service-not-allowed") keepOpen.current = false;
    };
    rec.onend = () => {
      if (keepOpen.current && recRef.current === rec) {
        try {
          rec.start();
          return;
        } catch {}
      }
      setListening(false);
    };

    recRef.current = rec;
    rec.start();
    setListening(true);
  }, []);

  const stop = useCallback(() => {
    keepOpen.current = false;
    try {
      recRef.current?.stop();
    } catch {}
    setListening(false);
  }, []);

  const reset = useCallback(() => {
    finalAccum.current = "";
    setTranscript("");
    setFinal("");
    setConfidence(0);
  }, []);

  return { supported, listening, transcript, final, confidence, start, stop, reset };
}

// ============================================================
// Scoring de pronunciación (normalize se importa de ./text)
// ============================================================

export type PronResult = {
  score: number; // 0–100
  words: { word: string; ok: boolean }[];
  coverage: number;
};

/**
 * Puntuación de pronunciación (proxy): combina la cobertura de palabras
 * reconocidas con la confianza del reconocedor. Para producción se puede
 * sustituir por Azure Pronunciation Assessment (fonema a fonema) detrás de
 * esta misma firma.
 */
export function scorePronunciation(target: string, heard: string, confidence = 0): PronResult {
  const targetWords = normalize(target).split(" ").filter(Boolean);
  const heardSet = new Set(normalize(heard).split(" ").filter(Boolean));
  const words = targetWords.map((w) => ({ word: w, ok: heardSet.has(w) }));
  const matched = words.filter((w) => w.ok).length;
  const coverage = targetWords.length ? matched / targetWords.length : 0;
  const confPart = confidence > 0 ? confidence : coverage; // si no hay confianza, usa cobertura
  const score = Math.round(100 * (0.7 * coverage + 0.3 * confPart));
  return { score, words, coverage };
}

/**
 * Interpreta una respuesta hablada de opción múltiple.
 * Acepta letras (a/be/ce/de), ordinales, números y el propio texto de la opción.
 */
export function parseSpokenChoice(heard: string, options: string[]): number | null {
  const h = normalize(heard);
  if (!h) return null;

  const letterMap: Record<string, number> = {
    a: 0, "ah": 0,
    b: 1, be: 1, "bay": 1,
    c: 2, ce: 2, se: 2, "say": 2,
    d: 3, de: 3, "day": 3,
  };
  const ordinal: Record<string, number> = {
    primera: 0, primero: 0, uno: 0, una: 0, one: 0,
    segunda: 1, segundo: 1, dos: 1, two: 1,
    tercera: 2, tercero: 2, tres: 2, three: 2,
    cuarta: 3, cuarto: 3, cuatro: 3, four: 3,
  };

  const tokens = h.split(" ");
  // "opción a", "letra b", "la c"…
  for (let i = 0; i < tokens.length; i++) {
    const tk = tokens[i];
    if (tk in letterMap && letterMap[tk] < options.length) {
      // evita falsos positivos: "a" suele ser preposición; exige contexto o token corto aislado
      if (tokens.length <= 3 || ["opcion", "opción", "letra", "la", "el", "respuesta", "option", "letter"].includes(tokens[i - 1] ?? "")) {
        return letterMap[tk];
      }
    }
    if (tk in ordinal && ordinal[tk] < options.length) return ordinal[tk];
  }

  // Coincidencia con el texto de la opción
  let best: { idx: number; overlap: number } | null = null;
  options.forEach((opt, idx) => {
    const ow = normalize(opt).split(" ").filter(Boolean);
    const overlap = ow.filter((w) => tokens.includes(w)).length / Math.max(ow.length, 1);
    if (overlap > 0.5 && (!best || overlap > best.overlap)) best = { idx, overlap };
  });
  if (best) return (best as { idx: number }).idx;

  // Letra suelta al final ("...la be")
  const last = tokens[tokens.length - 1];
  if (last in letterMap && letterMap[last] < options.length) return letterMap[last];

  return null;
}
