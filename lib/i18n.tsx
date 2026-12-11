"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { tDe } from "./i18nTextos";
import { useDelNavegador } from "./navegador";

export type Lang = "es" | "en" | "ar" | "zh" | "sv" | "fr" | "pt" | "de" | "it" | "ru" | "ja" | "hi" | "ko";

export const LANGS: { code: Lang; label: string; native: string; flag: string; dir: "ltr" | "rtl" }[] = [
  { code: "es", label: "Español", native: "Español", flag: "🇪🇸", dir: "ltr" },
  { code: "en", label: "English", native: "English", flag: "🇬🇧", dir: "ltr" },
  { code: "fr", label: "French", native: "Français", flag: "🇫🇷", dir: "ltr" },
  { code: "pt", label: "Portuguese", native: "Português", flag: "🇵🇹", dir: "ltr" },
  { code: "de", label: "German", native: "Deutsch", flag: "🇩🇪", dir: "ltr" },
  { code: "it", label: "Italian", native: "Italiano", flag: "🇮🇹", dir: "ltr" },
  { code: "zh", label: "Chinese", native: "中文", flag: "🇨🇳", dir: "ltr" },
  { code: "ja", label: "Japanese", native: "日本語", flag: "🇯🇵", dir: "ltr" },
  { code: "hi", label: "Hindi", native: "हिन्दी", flag: "🇮🇳", dir: "ltr" },
  { code: "ko", label: "Korean", native: "한국어", flag: "🇰🇷", dir: "ltr" },
  { code: "ru", label: "Russian", native: "Русский", flag: "🇷🇺", dir: "ltr" },
  { code: "ar", label: "Arabic", native: "العربية", flag: "🇸🇦", dir: "rtl" },
  { code: "sv", label: "Swedish", native: "Svenska", flag: "🇸🇪", dir: "ltr" },
];

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (key: string) => string; dir: "ltr" | "rtl" };
const I18nCtx = createContext<Ctx | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  // El idioma guardado se lee del navegador (en el servidor y al hidratar, español); el que se elige aquí manda.
  const guardado = useDelNavegador(() => localStorage.getItem("cve_lang"), null);
  const [elegido, setElegido] = useState<Lang | null>(null);
  const lang: Lang = elegido ?? (LANGS.some((l) => l.code === guardado) ? (guardado as Lang) : "es");

  const dir = LANGS.find((l) => l.code === lang)?.dir ?? "ltr";

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = lang;
      document.documentElement.dir = dir;
    }
  }, [lang, dir]);

  const setLang = (l: Lang) => {
    setElegido(l);
    if (typeof window !== "undefined") localStorage.setItem("cve_lang", l);
  };

  const t = (key: string) => tDe(lang, key);

  return <I18nCtx.Provider value={{ lang, setLang, t, dir }}>{children}</I18nCtx.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nCtx);
  if (!ctx) throw new Error("useI18n must be used within I18nProvider");
  return ctx;
}
