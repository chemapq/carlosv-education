"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/useAuth";
import { et } from "@/lib/entrevista";
import { OCUPACIONES, ocupacion } from "@/lib/ocupaciones";

type Resumen = { cobertura: number | null; tiene: string[]; faltan: string[]; habilidades: string[] };
type Estado = { id: string; ocupacion: string; estado: string; resumen: Resumen | null };
const CLAVE = "cve_diagnostico";

/**
 * Diagnóstico profesional opcional con MAP Habilidades: CV → habilidades ESCO → brecha
 * frente a la ocupación de destino. Solo aparece si el servidor lo tiene encendido.
 */
export function DiagnosticoProfesional({ lang }: { lang: string }) {
  const { user } = useAuth();
  const [activo, setActivo] = useState(false);
  const [occ, setOcc] = useState(OCUPACIONES[0].key);
  const [cv, setCv] = useState<File | null>(null);
  const [email, setEmail] = useState("");
  const [ok, setOk] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [d, setD] = useState<Estado | null>(null);

  useEffect(() => {
    fetch("/api/map/diagnostico")
      .then((r) => r.json())
      .then((j) => setActivo(!!j.activo))
      .catch(() => {});
    void Promise.resolve().then(() => {
      try {
        const p = JSON.parse(localStorage.getItem("cve_person") || "{}");
        if (p.email) setEmail(p.email);
        const guardado = JSON.parse(localStorage.getItem(CLAVE) || "null");
        if (guardado?.id) setD(guardado);
      } catch {}
    });
  }, []);

  // Mientras MAP extrae (2–6 min) se consulta cada 10 s; el resultado queda en el navegador.
  useEffect(() => {
    if (!d || d.estado === "completed" || d.estado === "failed") return;
    const t = setInterval(async () => {
      const j = await fetch(`/api/map/diagnostico/${d.id}`)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);
      if (!j) return;
      const nd = { ...d, estado: j.estado, resumen: j.resumen };
      setD(nd);
      try {
        localStorage.setItem(CLAVE, JSON.stringify(nd));
      } catch {}
    }, 10_000);
    return () => clearInterval(t);
  }, [d]);

  if (!activo) return null;

  async function enviar() {
    if (!cv || !ok) return;
    setEnviando(true);
    setError("");
    const f = new FormData();
    f.append("cv", cv);
    f.append("ocupacion", occ);
    f.append("consentimiento", "si");
    if (!user) f.append("email", email);
    const r = await fetch("/api/map/diagnostico", { method: "POST", body: f }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setEnviando(false);
    if (!r?.ok || !j.id) return setError(j.error === "limite" ? "dp_limit" : "dp_error");
    const nd = { id: j.id, ocupacion: occ, estado: "pending", resumen: null };
    setD(nd);
    try {
      localStorage.setItem(CLAVE, JSON.stringify(nd));
    } catch {}
  }

  async function borrar() {
    if (!d) return;
    const r = await fetch(`/api/map/diagnostico/${d.id}`, { method: "DELETE" })
      .then((x) => x.json())
      .catch(() => null);
    try {
      localStorage.removeItem(CLAVE);
    } catch {}
    setD(null);
    setCv(null);
    setOk(false);
    setError(r?.pendiente === false ? "dp_deleted" : "dp_deleted_pending");
  }

  const nombreOcc = (k: string) => ocupacion(k)?.label[lang as "es"] ?? ocupacion(k)?.label.es ?? k;

  return (
    <section className="mt-6 rounded-2xl border border-[var(--color-line)] bg-white p-5">
      <h4 className="text-lg font-medium">{et(lang, "dp_title")}</h4>
      <p className="mt-1 text-sm text-ink-soft">{et(lang, "dp_lead")}</p>

      {!d && (
        <div className="mt-4 space-y-3">
          <label className="block text-sm">
            <span className="font-medium">{et(lang, "dp_occ")}</span>
            <select value={occ} onChange={(e) => setOcc(e.target.value)} className="mt-1 w-full rounded-xl border border-[var(--color-line)] bg-white p-2.5">
              {OCUPACIONES.map((o) => (
                <option key={o.key} value={o.key}>
                  {nombreOcc(o.key)}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="font-medium">{et(lang, "dp_cv")}</span>
            <input type="file" accept=".pdf,.doc,.docx,.txt" onChange={(e) => setCv(e.target.files?.[0] ?? null)} className="mt-1 block w-full text-sm" />
          </label>
          {!user && (
            <label className="block text-sm">
              <span className="font-medium">{et(lang, "dp_email")}</span>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded-xl border border-[var(--color-line)] bg-white p-2.5" />
            </label>
          )}
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} className="mt-1" />
            <span>{et(lang, "dp_consent")}</span>
          </label>
          <button className="btn btn-primary" disabled={!cv || !ok || enviando || (!user && !email)} onClick={enviar}>
            {enviando ? "…" : et(lang, "dp_send")}
          </button>
        </div>
      )}

      {d && d.estado !== "completed" && d.estado !== "failed" && <p className="mt-4 rounded-xl bg-[var(--color-bone)] p-3 text-sm">⏳ {et(lang, "dp_wait")}</p>}
      {d?.estado === "failed" && <p className="mt-4 rounded-xl bg-[var(--color-bone)] p-3 text-sm">{et(lang, "dp_failed")}</p>}

      {d?.estado === "completed" && d.resumen && (
        <div className="mt-4">
          {d.resumen.cobertura != null && <p className="font-medium">{et(lang, "dp_cover", { pct: Math.round(d.resumen.cobertura), occ: nombreOcc(d.ocupacion) })}</p>}
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <Lista titulo={et(lang, "dp_have")} items={d.resumen.tiene.length ? d.resumen.tiene : d.resumen.habilidades} />
            <Lista titulo={et(lang, "dp_missing")} items={d.resumen.faltan} />
          </div>
          <p className="mt-3 text-xs text-ink-soft">{et(lang, "dp_es_note")}</p>
        </div>
      )}

      {d && (
        <button className="mt-4 text-sm text-ink-soft underline" onClick={borrar}>
          {et(lang, "dp_delete")}
        </button>
      )}
      {error && <p className="mt-3 text-sm text-brand">{et(lang, error)}</p>}
    </section>
  );
}

function Lista({ titulo, items }: { titulo: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-soft">{titulo}</p>
      <ul className="mt-1.5 space-y-1 text-sm" lang="es">
        {items.map((x) => (
          <li key={x}>• {x}</li>
        ))}
      </ul>
    </div>
  );
}
