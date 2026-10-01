"use client";

import { useState, useRef, useEffect, type ReactNode } from "react";
import Link from "next/link";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/useAuth";
import { Route } from "@/lib/routes";
import { Cefr } from "@/lib/questions";
import { BCP47 } from "@/lib/speech";
import { Mic } from "@/components/test/VoiceControls";

type Msg = { role: "user" | "assistant"; content: string; route?: Route | null };

export function Orientacion({ embedded = false }: { embedded?: boolean }) {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const firstName = user?.name?.split(" ")[0] || (user?.email ? user.email.split("@")[0] : "");
  const greeting = firstName ? t("or.greetingUser").replace("{name}", firstName) : t("or.greeting");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  const send = async () => {
    const content = input.trim();
    if (!content || busy) return;
    const next: Msg[] = [...messages, { role: "user", content }];
    setMessages(next);
    setInput("");
    setBusy(true);
    const level = ((user?.result?.level as Cefr | undefined) || (typeof window !== "undefined" ? (localStorage.getItem("cve_level") as Cefr | null) : null)) ?? undefined;
    try {
      const r = await fetch("/api/orientacion-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.map(({ role, content }) => ({ role, content })), lang, level }),
      });
      const data = await r.json();
      const route: Route | null = data.route ?? null;
      const reply = data.reply || (route ? t("or.readyReply") : t("or.errorReply"));
      setMessages((m) => [...m, { role: "assistant", content: reply, route }]);
    } catch {
      setMessages((m) => [...m, { role: "assistant", content: t("or.errorReply") }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={embedded ? "" : "card p-6 sm:p-9"}>
      <div className="mb-4">
        <p className="eyebrow text-brand">{t("or.kicker")}</p>
        <h3 className="display-lg mt-1">{t("or.title")}</h3>
        <p className="mt-2 max-w-xl text-ink-soft">{t("or.lead")}</p>
      </div>

      {/* Conversación */}
      <div
        ref={scrollRef}
        className="max-h-[28rem] space-y-3 overflow-y-auto rounded-2xl border border-[var(--color-line)] bg-[var(--color-bone)] p-4"
      >
        <Bubble role="assistant">{greeting}</Bubble>
        {messages.map((m, i) => (
          <div key={i} className="space-y-3">
            <Bubble role={m.role}>{m.content}</Bubble>
            {m.route && <RouteCard route={m.route} t={t} />}
          </div>
        ))}
        {busy && (
          <Bubble role="assistant">
            <span className="opacity-60">{t("prospect.thinking")}</span>
          </Bubble>
        )}
      </div>

      {/* Entrada */}
      <div className="mt-3 flex items-end gap-2">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          rows={2}
          placeholder={t("prospect.placeholder")}
          disabled={busy}
          className="w-full resize-none rounded-2xl border border-[var(--color-line)] bg-white p-3 outline-none focus:border-brand disabled:opacity-60"
        />
        <button onClick={send} disabled={busy || !input.trim()} className="btn btn-primary !px-4 shrink-0">
          {t("prospect.send")}
        </button>
      </div>
      <div className="mt-2 rounded-2xl border border-[var(--color-line)] bg-white p-3">
        <Mic bcp47={BCP47[lang]} onText={(txt) => setInput((v) => (v ? v + " " : "") + txt)} />
      </div>
    </div>
  );
}

function RouteCard({ route, t }: { route: Route; t: (k: string) => string }) {
  return (
    <div className="rise rounded-2xl border border-[var(--color-line)] bg-white p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <span className="chip !border-brand text-brand">{t("or.result")}</span>
        {route.sectorLabel && <span className="text-sm text-ink-soft">{route.sectorLabel}</span>}
      </div>
      {route.headline && <h4 className="mb-4 text-xl font-medium">{route.headline}</h4>}
      <ol className="space-y-2.5">
        {route.steps.map((s, i) => (
          <li key={i} className="flex items-start gap-3 rounded-xl bg-[var(--color-bone)] p-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-lg">{s.icon}</div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-brand">
                  {t("or.step")} {i + 1}
                </span>
                {s.tag && <span className="chip !py-0.5 !text-[10px]">{s.tag}</span>}
              </div>
              <p className="mt-0.5 font-medium text-ink">{s.title}</p>
              <p className="mt-0.5 text-sm text-ink-soft">{s.desc}</p>
            </div>
          </li>
        ))}
      </ol>
      {route.note && <p className="mt-3 text-xs text-ink-soft">{route.note}</p>}
      <div className="mt-4 flex flex-wrap gap-3">
        <Link href="/test-adaptativo" className="btn btn-primary">
          {t("nav.start")}
        </Link>
        <a href="https://www.carlosveducation.es/" target="_blank" rel="noopener" className="btn btn-ghost">
          {t("res.book")}
        </a>
      </div>
    </div>
  );
}

function Bubble({ role, children }: { role: "user" | "assistant"; children: ReactNode }) {
  const isUser = role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
          isUser ? "bg-[var(--color-brand)] text-white" : "border border-[var(--color-line)] bg-white text-ink"
        }`}
      >
        {children}
      </div>
    </div>
  );
}
