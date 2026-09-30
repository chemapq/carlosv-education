"use client";

import { useState, useRef, useEffect } from "react";
import { LANGS, useI18n } from "@/lib/i18n";

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { lang, setLang } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = LANGS.find((l) => l.code === lang)!;

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-full border border-[var(--color-line)] bg-white px-3 py-1.5 text-sm hover:border-ink transition"
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="text-base leading-none">{current.flag}</span>
        {!compact && <span className="font-[var(--font-body)]">{current.native}</span>}
        <svg width="11" height="11" viewBox="0 0 12 12" className="opacity-50">
          <path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        </svg>
      </button>
      {open && (
        <ul
          className="absolute end-0 mt-2 w-44 overflow-hidden rounded-2xl border border-[var(--color-line)] bg-white py-1 shadow-[0_18px_40px_-20px_rgba(21,17,15,.35)] z-50"
          role="listbox"
        >
          {LANGS.map((l) => (
            <li key={l.code}>
              <button
                onClick={() => {
                  setLang(l.code);
                  setOpen(false);
                }}
                role="option"
                aria-selected={l.code === lang}
                className={`flex w-full items-center gap-3 px-4 py-2.5 text-sm hover:bg-[var(--color-bone)] transition ${
                  l.code === lang ? "text-brand" : "text-ink"
                }`}
              >
                <span className="text-base">{l.flag}</span>
                <span>{l.native}</span>
                {l.dir === "rtl" && <span className="ms-auto text-[10px] uppercase tracking-wider opacity-40">RTL</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
