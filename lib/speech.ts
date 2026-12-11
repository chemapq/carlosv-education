"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Lang } from "./i18n";
import { normalize } from "./text";
import { idVoz, vozValida, type Voz } from "./vozFrases";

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
/** Lo que llega en cada resultado de la Web Speech API (solo lo que se usa). */
type SRResultEvent = {
  resultIndex: number;
  results: ArrayLike<{ isFinal: boolean; 0: { transcript: string; confidence: number } }>;
};

type SRType = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: SRResultEvent) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
};

// Para leer con useSyncExternalStore valores del navegador que no cambian: en el servidor y al hidratar, el de servidor.
const sinCambios = () => () => {};

function getSR(): (new () => SRType) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => SRType; webkitSpeechRecognition?: new () => SRType };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

// ============================================================
// Síntesis de voz (TTS) — lee instrucciones y preguntas con la voz elegida (Cristina o Fer)
// ============================================================
// El navegador pide el MP3 a /api/voz/<huella de la frase> (lib/vozFrases.ts): el texto no sale del navegador y el
// servidor solo locuta frases fijas de la web. Si la frase no es de las fijas, no hay clave de ElevenLabs o el servidor
// falla, habla la voz del navegador (Web Speech) como antes. Tras un fallo del servidor, 5 minutos con la del navegador.
// Un solo elemento <audio> para toda la página: lo que empieza a sonar para lo anterior, y Safari solo deja reproducir
// sin pulsar si ese elemento ya sonó una vez tras un toque (se desbloquea con un silencio en el primer toque).

const RATE_BASE = 0.95; // la velocidad normal de la voz del navegador equivale a la grabación tal cual
const ESPERA_TRAS_FALLO = 5 * 60_000;

type Sonando = { dueño: object; parar: () => void; audio?: HTMLAudioElement; navegador?: boolean; pausado?: boolean };
let sonando: Sonando | null = null;
let elemento: HTMLAudioElement | null = null;
let cristinaFallaHasta = 0;
const urls = new Map<string, string>(); // huella → URL del MP3 ya descargado (mientras dure la página)

class FalloVoz extends Error {
  constructor(public delServidor: boolean) {
    super(delServidor ? "servidor" : "frase");
  }
}

// WAV de un instante de silencio, para desbloquear el elemento en el primer toque (Safari, iOS).
function silencio(): string {
  const b = new DataView(new ArrayBuffer(46));
  const txt = (o: number, s: string) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  txt(0, "RIFF"); b.setUint32(4, 38, true); txt(8, "WAVE"); txt(12, "fmt ");
  b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 8000, true);
  b.setUint32(28, 16000, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); txt(36, "data"); b.setUint32(40, 2, true);
  return "data:audio/wav;base64," + btoa(String.fromCharCode(...new Uint8Array(b.buffer)));
}

function audioDeLaPagina(): HTMLAudioElement {
  if (!elemento) {
    elemento = new Audio();
    elemento.preload = "auto";
    const desbloquear = () => {
      if (sonando?.audio) return;
      elemento!.src = silencio();
      elemento!.play().catch(() => {});
    };
    document.addEventListener("pointerdown", desbloquear, { once: true, capture: true });
  }
  return elemento;
}

function pararTodo() {
  const s = sonando;
  sonando = null;
  s?.parar();
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}

async function urlDeVoz(texto: string, voz: Voz, señal: AbortSignal): Promise<string> {
  if (!globalThis.crypto?.subtle) throw new FalloVoz(false); // sin contexto seguro no hay huella
  const id = await idVoz(texto, voz);
  const ya = urls.get(id);
  if (ya) return ya;
  const r = await fetch(`/api/voz/${id}`, { signal: señal });
  if (!r.ok) throw new FalloVoz(r.status !== 404);
  const url = URL.createObjectURL(await r.blob());
  if (urls.size < 200) urls.set(id, url);
  return url;
}

// ---------- Voz elegida (Cristina o Fer), la misma en toda la web y guardada en el navegador ----------
const CLAVE_VOZ = "cve_voz";
let vozActual: Voz = "f";
let vozLeida = false;
const oyentesVoz = new Set<() => void>();
function vozGuardada(): Voz {
  if (!vozLeida && typeof window !== "undefined") {
    vozLeida = true;
    try {
      const v = localStorage.getItem(CLAVE_VOZ);
      if (vozValida(v)) vozActual = v;
    } catch {}
  }
  return vozActual;
}
/** Cambia la voz de toda la web: calla lo que suena y la siguiente frase sale con la voz nueva. */
export function elegirVoz(v: Voz) {
  vozActual = v;
  vozLeida = true;
  try {
    localStorage.setItem(CLAVE_VOZ, v);
  } catch {}
  pararTodo();
  oyentesVoz.forEach((f) => f());
}
const suscribirVoz = (f: () => void) => {
  oyentesVoz.add(f);
  return () => void oyentesVoz.delete(f);
};
/** La voz elegida: "f" (Cristina) o "m" (Fer). */
export const useVoz = () => useSyncExternalStore(suscribirVoz, vozGuardada, (): Voz => "f");

/**
 * Voz de la web. `soloNavegador`: siempre la voz del navegador (la que repite lo que ha dicho el propio alumno, que no
 * se manda a ElevenLabs). `paused`: lo que suena está en pausa (pause/resume).
 */
export function useTTS({ soloNavegador = false }: { soloNavegador?: boolean } = {}) {
  const supported = useSyncExternalStore(
    sinCambios,
    () => typeof Audio !== "undefined" || "speechSynthesis" in window,
    () => false,
  );
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [yo] = useState(() => ({})); // identifica a este componente como dueño de lo que suena

  useEffect(() => {
    if (!soloNavegador && typeof Audio !== "undefined") audioDeLaPagina();
    // Al desmontar, calla lo que estaba diciendo este componente.
    return () => {
      if (sonando?.dueño === yo) pararTodo();
    };
  }, [soloNavegador, yo]);

  const acabado = useCallback(() => {
    setSpeaking(false);
    setPaused(false);
  }, []);

  const navegador = useCallback(
    (text: string, bcp47: string, rate: number, onEnd?: () => void) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return acabado();
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = bcp47;
      u.rate = rate;
      const voices = window.speechSynthesis.getVoices();
      const match = voices.find((v) => v.lang === bcp47) || voices.find((v) => v.lang.startsWith(bcp47.split("-")[0]));
      if (match) u.voice = match;
      const mio: Sonando = { dueño: yo, parar: acabado, navegador: true };
      sonando = mio;
      u.onstart = () => setSpeaking(true);
      u.onend = () => {
        if (sonando === mio) sonando = null;
        acabado();
        onEnd?.();
      };
      u.onerror = acabado;
      window.speechSynthesis.speak(u);
    },
    [yo, acabado],
  );

  const speak = useCallback(
    (text: string, bcp47 = "es-ES", rate = RATE_BASE, onEnd?: () => void) => {
      if (typeof window === "undefined") return;
      pararTodo();
      setPaused(false);
      if (soloNavegador || typeof Audio === "undefined" || Date.now() < cristinaFallaHasta) return navegador(text, bcp47, rate, onEnd);
      const ctrl = new AbortController();
      const audio = audioDeLaPagina();
      const mio: Sonando = {
        dueño: yo,
        parar: () => {
          ctrl.abort();
          audio.pause();
          acabado();
        },
      };
      sonando = mio;
      setSpeaking(true);
      (async () => {
        try {
          const url = await urlDeVoz(text, vozGuardada(), ctrl.signal);
          if (sonando !== mio) return;
          audio.onended = () => {
            if (sonando === mio) sonando = null;
            acabado();
            onEnd?.();
          };
          audio.src = url;
          audio.defaultPlaybackRate = audio.playbackRate = rate / RATE_BASE;
          mio.audio = audio;
          if (!mio.pausado) await audio.play(); // si pausaron mientras se descargaba, espera a «seguir»
        } catch (e) {
          if (ctrl.signal.aborted || sonando !== mio) return;
          sonando = null;
          // Reproducción bloqueada por el navegador (sin toque previo): no suena nada y el botón de escuchar lo arranca.
          if ((e as Error)?.name === "NotAllowedError") return acabado();
          if (!(e instanceof FalloVoz) || e.delServidor) cristinaFallaHasta = Date.now() + ESPERA_TRAS_FALLO;
          navegador(text, bcp47, rate, onEnd);
        }
      })();
    },
    [navegador, soloNavegador, yo, acabado],
  );

  const stop = useCallback(() => {
    pararTodo();
    acabado();
  }, [acabado]);

  // Pausa y sigue lo que está sonando (la grabación de ElevenLabs o la voz del navegador).
  const pause = useCallback(() => {
    const s = sonando;
    if (!s) return;
    s.pausado = true;
    if (s.audio) s.audio.pause();
    else if (s.navegador) window.speechSynthesis.pause();
    setPaused(true);
  }, []);
  const resume = useCallback(() => {
    const s = sonando;
    if (!s) return;
    s.pausado = false;
    if (s.audio) s.audio.play().catch(() => {});
    else if (s.navegador) window.speechSynthesis.resume();
    setPaused(false);
  }, []);

  return { supported, speaking, paused, speak, stop, pause, resume };
}

// ============================================================
// Reconocimiento de voz (STT)
// ============================================================
export function useSTT() {
  const supported = useSyncExternalStore(sinCambios, () => !!getSR(), () => false);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState(""); // en vivo (confirmado + parcial) para mostrar
  const [final, setFinal] = useState(""); // texto confirmado; se emite una sola vez por enunciado
  const [confidence, setConfidence] = useState(0);
  const recRef = useRef<SRType | null>(null);
  const finalAccum = useRef("");
  // Escucha abierta: el navegador corta tras un silencio; se reengancha hasta que la persona pulse parar.
  const keepOpen = useRef(false);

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

    rec.onresult = (e) => {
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
