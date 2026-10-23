"use client";

// Botón de soporte técnico (informe del 23/10, 2.4.B): las incidencias van a sistemas por /api/soporte,
// no al profesorado. Sistemas las lee en /api/v1/soporte y en /admin.
import { useState } from "react";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/useAuth";

export function Soporte() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [estado, setEstado] = useState<"" | "enviando" | "ok" | "error">("");

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!mensaje.trim()) return;
    setEstado("enviando");
    const r = await fetch("/api/soporte", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: user?.email || email, mensaje, pagina: window.location.pathname, idZoho: localStorage.getItem("cve_zoho_id") }),
    }).catch(() => null);
    setEstado(r?.ok ? "ok" : "error");
    if (r?.ok) setMensaje("");
  }

  return (
    <>
      <button
        type="button"
        onClick={() => { setOpen(true); setEstado(""); }}
        className="fixed bottom-4 start-4 z-40 rounded-full border border-[var(--color-line)] bg-white px-4 py-2 text-sm shadow-sm hover:border-ink print:hidden"
      >
        🛠️ {t("soporte.btn")}
      </button>
      {open && (
        <div role="dialog" aria-modal="true" aria-labelledby="soporte-titulo" className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-4 sm:items-center" onClick={() => setOpen(false)}>
          <form onSubmit={enviar} onClick={(e) => e.stopPropagation()} className="card w-full max-w-md p-6">
            <h2 id="soporte-titulo" className="text-lg font-medium">{t("soporte.btn")}</h2>
            <p className="mt-1 text-sm text-ink-soft">{t("soporte.lead")}</p>
            {estado === "ok" ? (
              <p className="mt-4 rounded-xl bg-brand/5 p-3 text-sm text-brand">{t("soporte.ok")}</p>
            ) : (
              <>
                {!user && (
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t("soporte.email")}
                    aria-label={t("soporte.email")}
                    className="mt-4 w-full rounded-xl border border-[var(--color-line)] bg-white px-3 py-2 outline-none focus:border-brand"
                  />
                )}
                <textarea
                  required
                  value={mensaje}
                  onChange={(e) => setMensaje(e.target.value)}
                  rows={4}
                  placeholder={t("soporte.msg")}
                  aria-label={t("soporte.msg")}
                  className="mt-3 w-full resize-none rounded-xl border border-[var(--color-line)] bg-white p-3 outline-none focus:border-brand"
                />
                {estado === "error" && <p className="mt-2 text-sm text-brand">{t("auth.errGeneric")}</p>}
              </>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost">{t("soporte.close")}</button>
              {estado !== "ok" && (
                <button type="submit" disabled={estado === "enviando" || !mensaje.trim()} className="btn btn-primary disabled:opacity-40">{t("soporte.send")}</button>
              )}
            </div>
          </form>
        </div>
      )}
    </>
  );
}
