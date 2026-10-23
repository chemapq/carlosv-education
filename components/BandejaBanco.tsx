"use client";

// Bandeja de revisión del banco asistido por IA (/docente → Banco de preguntas). Solo lo aprobado entra en el test.
import { useCallback, useEffect, useState } from "react";

type Item = { instr: string; prompt: string; context?: string; text?: string; guion?: string; ok?: string; mal?: string[]; accept?: string[]; pcic: string };
type Propuesta = { id: number; nivel: string; destreza: string; item: Item; estado: string; creado_por: string | null; created_at: string };

export function BandejaBanco() {
  const [estado, setEstado] = useState<"pendiente" | "aprobada" | "descartada">("pendiente");
  const [lista, setLista] = useState<Propuesta[] | null>(null);
  const [form, setForm] = useState({ nivel: "B1", destreza: "gramatica", formato: "cerrada", cantidad: 5, tema: "" });
  const [msg, setMsg] = useState("");
  const [generando, setGenerando] = useState(false);

  const cargar = useCallback(() => {
    fetch(`/api/docente/banco?estado=${estado}`).then((r) => r.json()).then((d) => setLista(d.propuestas ?? [])).catch(() => setLista([]));
  }, [estado]);
  useEffect(() => {
    cargar();
  }, [cargar]);

  async function generar(e: React.FormEvent) {
    e.preventDefault();
    setGenerando(true);
    setMsg("");
    const r = await fetch("/api/docente/banco", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) }).catch(() => null);
    const d = r ? await r.json().catch(() => ({})) : {};
    setGenerando(false);
    setMsg(r?.ok ? `${d.generadas} preguntas nuevas en la bandeja.` : d.error === "sin_ia" ? "La IA no está configurada en este entorno." : "No se han podido generar. Inténtalo de nuevo.");
    if (estado === "pendiente") cargar();
    else setEstado("pendiente");
  }

  async function revisar(id: number, nuevo: string) {
    await fetch(`/api/docente/banco/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ estado: nuevo }) });
    cargar();
  }

  return (
    <div className="space-y-6">
      <form onSubmit={generar} className="card p-6">
        <h2 className="font-medium">Generar preguntas con IA</h2>
        <p className="mt-1 text-sm text-ink-soft">Claude las redacta según el MCER y el PCIC. Quedan aquí pendientes: solo entran en el test las que apruebes.</p>
        <div className="mt-4 flex flex-wrap gap-2 text-sm">
          <select value={form.nivel} onChange={(e) => setForm({ ...form, nivel: e.target.value })} aria-label="Nivel" className="rounded-xl border border-[var(--color-line)] bg-white px-3 py-2">
            {["A1", "A2", "B1", "B2", "C1", "C2"].map((n) => <option key={n}>{n}</option>)}
          </select>
          <select value={form.destreza} onChange={(e) => setForm({ ...form, destreza: e.target.value })} aria-label="Destreza" className="rounded-xl border border-[var(--color-line)] bg-white px-3 py-2">
            <option value="gramatica">Gramática y uso</option>
            <option value="lectora">Comprensión lectora</option>
            <option value="auditiva">Comprensión auditiva (voz del navegador)</option>
          </select>
          <select value={form.formato} onChange={(e) => setForm({ ...form, formato: e.target.value })} aria-label="Formato" className="rounded-xl border border-[var(--color-line)] bg-white px-3 py-2">
            <option value="cerrada">Opción múltiple</option>
            <option value="abierta">Respuesta abierta</option>
          </select>
          <input type="number" min={1} max={10} value={form.cantidad} onChange={(e) => setForm({ ...form, cantidad: Number(e.target.value) })} aria-label="Cantidad" className="w-20 rounded-xl border border-[var(--color-line)] bg-white px-3 py-2" />
          <input value={form.tema} onChange={(e) => setForm({ ...form, tema: e.target.value })} placeholder="Contenido o tema (opcional): p. ej. pretérito imperfecto" className="min-w-56 flex-1 rounded-xl border border-[var(--color-line)] bg-white px-3 py-2" />
          <button disabled={generando} className="btn btn-primary disabled:opacity-40">{generando ? "Generando…" : "Generar"}</button>
        </div>
        {msg && <p className="mt-3 text-sm text-ink-soft">{msg}</p>}
      </form>

      <div className="inline-flex rounded-full border border-[var(--color-line)] bg-white p-1 text-sm">
        {(["pendiente", "aprobada", "descartada"] as const).map((k) => (
          <button key={k} onClick={() => setEstado(k)} className={`rounded-full px-4 py-1.5 transition ${estado === k ? "bg-ink text-white" : "text-ink-soft"}`}>
            {k === "pendiente" ? "Pendientes" : k === "aprobada" ? "Aprobadas (en el test)" : "Descartadas"}
          </button>
        ))}
      </div>

      {!lista ? (
        <p className="text-sm text-ink-soft">Cargando…</p>
      ) : !lista.length ? (
        <p className="card p-6 text-sm text-ink-soft">No hay preguntas en esta bandeja.</p>
      ) : (
        lista.map((p) => (
          <div key={p.id} className="card p-5 text-sm">
            <div className="flex flex-wrap justify-between gap-2 text-xs text-ink-soft">
              <span>{p.nivel} · {p.destreza} · {p.item.pcic}</span>
              <span>#{p.id} · {p.creado_por}</span>
            </div>
            <p className="mt-2 text-ink-soft">{p.item.instr}</p>
            {p.item.text && <blockquote className="mt-2 rounded-xl bg-[var(--color-bone)] p-3">{p.item.text}</blockquote>}
            {p.item.guion && <blockquote className="mt-2 rounded-xl bg-[var(--color-bone)] p-3">🔊 {p.item.guion}</blockquote>}
            {p.item.context && <p className="mt-2">{p.item.context}</p>}
            <p className="mt-1 font-medium">{p.item.prompt}</p>
            {p.item.ok ? (
              <ul className="mt-2 space-y-0.5">
                <li className="text-brand">✓ {p.item.ok}</li>
                {p.item.mal?.map((m) => <li key={m} className="text-ink-soft">✗ {m}</li>)}
              </ul>
            ) : (
              <p className="mt-2 text-brand">✓ {p.item.accept?.join(" · ")}</p>
            )}
            <div className="mt-4 flex gap-2">
              {p.estado !== "aprobada" && <button onClick={() => revisar(p.id, "aprobada")} className="btn btn-primary !py-1.5 text-sm">Aprobar</button>}
              {p.estado !== "descartada" && <button onClick={() => revisar(p.id, "descartada")} className="btn btn-ghost !py-1.5 text-sm">Descartar</button>}
              {p.estado !== "pendiente" && <button onClick={() => revisar(p.id, "pendiente")} className="btn btn-ghost !py-1.5 text-sm">Volver a pendientes</button>}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
