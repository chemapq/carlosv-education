"use client";

import { useState, useRef, useEffect, type ReactNode } from "react";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/useAuth";
import { OBJECTIVES, depthFor, type Depth } from "@/lib/adaptive";
import { BCP47 } from "@/lib/speech";
import { Mic } from "@/components/test/VoiceControls";

type Msg = { role: "user" | "assistant"; content: string };

export function Prospeccion({ onDone }: { onDone: (p: { objective: string; depth: Depth; text: string }) => void }) {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const firstName = user?.name?.split(" ")[0] || (user?.email ? user.email.split("@")[0] : "");
  const greeting = firstName ? t("prospect.greetingUser").replace("{name}", firstName) : t("prospect.greeting");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [chatObjective, setChatObjective] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  const finish = (objective: string) => {
    const depth = depthFor(objective);
    const text = messages.filter((m) => m.role === "user").map((m) => m.content).join(" · ");
    onDone({ objective, depth, text });
  };

  const send = async () => {
    const content = input.trim();
    if (!content || busy || chatObjective) return;
    const next: Msg[] = [...messages, { role: "user", content }];
    setMessages(next);
    setInput("");
    setBusy(true);
    try {
      const r = await fetch("/api/prospeccion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next, lang }),
      });
      const data = await r.json();
      if (data.source === "claude" && data.reply) {
        setMessages((m) => [...m, { role: "assistant", content: data.reply }]);
        if (data.done && data.objective) setChatObjective(data.objective);
      } else {
        // Sin Claude (o respuesta inválida) → invitamos a usar los chips
        setMessages((m) => [...m, { role: "assistant", content: t("prospect.pickBelow") }]);
      }
    } catch {
      setMessages((m) => [...m, { role: "assistant", content: t("prospect.pickBelow") }]);
    } finally {
      setBusy(false);
    }
  };

  const depth = chatObjective ? depthFor(chatObjective) : null;

  return (
    <div className="card p-6 sm:p-9">
      <p className="eyebrow text-brand">{t("nav.orientation")}</p>
      <h1 className="display-lg mt-1">{t("prospect.title")}</h1>
      <p className="mt-2 max-w-xl text-ink-soft">{t("prospect.lead")}</p>

      {/* Conversación */}
      <div
        ref={scrollRef}
        className="mt-6 max-h-80 space-y-3 overflow-y-auto rounded-2xl border border-[var(--color-line)] bg-[var(--color-bone)] p-4"
      >
        <Bubble role="assistant">{greeting}</Bubble>
        {messages.map((m, i) => (
          <Bubble key={i} role={m.role}>
            {m.content}
          </Bubble>
        ))}
        {busy && (
          <Bubble role="assistant">
            <span className="opacity-60">{t("prospect.thinking")}</span>
          </Bubble>
        )}
      </div>

      {/* Entrada (se oculta cuando el chat ya concluyó) */}
      {!chatObjective && (
        <>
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
        </>
      )}

      {/* Chips: vía directa siempre disponible (y fallback si no hay IA) */}
      <div className="mt-6">
        <p className="mb-2 text-sm text-ink-soft">{t("prospect.orPick")}</p>
        <div className="flex flex-wrap gap-2.5">
          {OBJECTIVES.map((o) => (
            <button
              key={o.key}
              onClick={() => finish(o.key)}
              className="chip cursor-pointer !text-sm !normal-case !tracking-normal transition hover:border-brand hover:text-brand"
              style={{ letterSpacing: "normal", textTransform: "none" }}
            >
              <span className="text-base">{o.icon}</span> {t(o.i18n)}
            </button>
          ))}
        </div>
      </div>

      {/* CTA cuando el chat determinó el objetivo */}
      {chatObjective && depth && (
        <div className="mt-6">
          <p className="rounded-xl bg-[var(--color-bone)] p-3 text-sm text-ink-soft">
            {t("prospect.depthNote")} <span className="font-medium text-brand">{t(`prospect.${depth}`)}</span>
          </p>
          <button onClick={() => finish(chatObjective)} className="btn btn-primary mt-4">
            {t("prospect.startTest")} →
          </button>
        </div>
      )}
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
