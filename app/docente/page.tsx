"use client";

// Panel docente (Desarrollo Académico de Carlos V, en español): valida la pre-corrección de la fase 2
// (normativa europea de IA: la nota la pone una persona) y revisa el banco de preguntas generado por IA.
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { useAuth } from "@/lib/useAuth";
import { BandejaBanco } from "@/components/BandejaBanco";

const NIVELES = ["A1", "A2", "B1", "B2", "C1", "C2"];
type Corr = { fuente: string; nivel: string | null; feedback: string | null; rubrica: Record<string, { banda: number; evidencia: string }> | null };
type Ev = {
  id: string;
  email: string | null;
  id_zoho: string | null;
  nivel: string;
  created_at: string;
  detalle: {
    comprension: string;
    nivel_ia: string;
    revisar?: boolean;
    escritas: { tarea: string; titulo: string; nivel_tarea: string; texto: string; palabras: number; correccion: Corr }[];
    oral: { tarea: string; titulo: string; nivel_tarea: string; transcripcion: string; audio_id: string | null; duracion: number | null; correccion: Corr | null } | null;
    validacion?: { estado: string; nivel?: string; comentario?: string; docente?: string; fecha?: string };
  };
};

export default function DocentePage() {
  const { user, loading } = useAuth();
  const [tab, setTab] = useState<"pendiente" | "validada" | "banco">("pendiente");
  const permitido = !!user && ["docente", "admin", "superadmin"].includes(user.role);

  if (loading) return null;
  return (
    <div>
      <SiteHeader />
      <div className="container-cve max-w-4xl py-8">
        <p className="eyebrow text-brand">Desarrollo Académico</p>
        <h1 className="display-lg mt-1">Panel docente</h1>
        {!permitido ? (
          <div className="card mt-6 p-6 text-sm">
            <p>Esta página es para el profesorado de Carlos V. Entra con una cuenta de docente.</p>
            <Link href="/acceder" className="btn btn-primary mt-4 inline-flex">Entrar</Link>
          </div>
        ) : (
          <>
            <div className="my-6 inline-flex rounded-full border border-[var(--color-line)] bg-white p-1 text-sm">
              {(["pendiente", "validada", "banco"] as const).map((k) => (
                <button key={k} onClick={() => setTab(k)} className={`rounded-full px-4 py-1.5 transition ${tab === k ? "bg-ink text-white" : "text-ink-soft"}`}>
                  {k === "pendiente" ? "Por validar" : k === "validada" ? "Validadas" : "Banco de preguntas"}
                </button>
              ))}
            </div>
            {tab === "banco" ? <BandejaBanco /> : <Lista key={tab} estado={tab} />}
          </>
        )}
      </div>
    </div>
  );
}

function Lista({ estado }: { estado: "pendiente" | "validada" }) {
  const [evs, setEvs] = useState<Ev[] | null>(null);
  const cargar = useCallback(() => {
    fetch(`/api/docente/evaluaciones?estado=${estado}`).then((r) => r.json()).then((d) => setEvs(d.evaluaciones ?? [])).catch(() => setEvs([]));
  }, [estado]);
  useEffect(() => {
    cargar();
  }, [cargar]);
  if (!evs) return <p className="text-sm text-ink-soft">Cargando…</p>;
  if (!evs.length) return <p className="card p-6 text-sm text-ink-soft">{estado === "pendiente" ? "No hay expresiones pendientes de validar." : "Aún no hay validadas."}</p>;
  return <div className="space-y-6">{evs.map((e) => <Tarjeta key={e.id} ev={e} onHecho={cargar} />)}</div>;
}

function Rubrica({ c }: { c: Corr | null }) {
  if (!c) return null;
  if (!c.rubrica) return <p className="mt-2 text-xs text-ink-soft">Sin pre-corrección automática: valora tú la grabación.</p>;
  return (
    <div className="mt-3 rounded-xl bg-[var(--color-bone)] p-3 text-xs">
      <p className="mb-1 font-medium">Propuesta de la IA ({c.fuente === "claude" ? "Claude" : "heurística"}): {c.nivel ?? "—"}</p>
      <ul className="space-y-1">
        {Object.entries(c.rubrica).map(([k, v]) => (
          <li key={k}><span className="font-medium">{k}</span> · banda {Math.round(v.banda * 10) / 10}/3{v.evidencia ? ` · «${v.evidencia}»` : ""}</li>
        ))}
      </ul>
      {c.feedback && <p className="mt-2 text-ink-soft">{c.feedback}</p>}
    </div>
  );
}

function Tarjeta({ ev, onHecho }: { ev: Ev; onHecho: () => void }) {
  const d = ev.detalle;
  const [nivel, setNivel] = useState(d.validacion?.nivel ?? ev.nivel);
  const [comentario, setComentario] = useState(d.validacion?.comentario ?? "");
  const [msg, setMsg] = useState("");
  async function validar() {
    setMsg("");
    const r = await fetch(`/api/docente/evaluaciones/${ev.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nivel, comentario }) });
    if (r.ok) onHecho();
    else setMsg("No se ha podido guardar.");
  }
  return (
    <div className="card p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <span className="font-medium">{ev.id_zoho ? `ID Zoho ${ev.id_zoho}` : ev.email ?? "—"}</span>
        <span className="text-ink-soft">{new Date(ev.created_at).toLocaleString("es-ES")} · comprensión {d.comprension} · IA {d.nivel_ia}{d.revisar ? " · ⚠️ revisar" : ""}</span>
      </div>
      {d.escritas.map((e) => (
        <div key={e.tarea} className="mt-5">
          <p className="text-sm font-medium">✍️ {e.titulo} ({e.nivel_tarea}) · {e.palabras} palabras</p>
          <p className="mt-2 whitespace-pre-wrap rounded-xl border border-[var(--color-line)] p-3 text-sm">{e.texto}</p>
          <Rubrica c={e.correccion} />
        </div>
      ))}
      {d.oral && (
        <div className="mt-5">
          <p className="text-sm font-medium">🎙️ {d.oral.titulo} ({d.oral.nivel_tarea}){d.oral.duracion ? ` · ${d.oral.duracion} s` : ""}</p>
          {d.oral.audio_id && <audio src={`/api/docente/audios/${d.oral.audio_id}`} controls preload="none" className="mt-2 w-full" />}
          <p className="mt-1 text-xs text-ink-soft">Si el audio no carga, Zoho ya se lo ha llevado (se borra al descargarlo y como mucho a los 7 días).</p>
          {d.oral.transcripcion && <p className="mt-2 rounded-xl border border-[var(--color-line)] p-3 text-sm italic">“{d.oral.transcripcion}”</p>}
          <Rubrica c={d.oral.correccion} />
        </div>
      )}
      <div className="mt-6 flex flex-wrap items-end gap-3 border-t border-[var(--color-line)] pt-5">
        <label className="text-sm">
          <span className="mb-1 block text-ink-soft">Nivel validado</span>
          <select value={nivel} onChange={(e) => setNivel(e.target.value)} className="rounded-xl border border-[var(--color-line)] bg-white px-3 py-2">
            {NIVELES.map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
        <label className="min-w-48 flex-1 text-sm">
          <span className="mb-1 block text-ink-soft">Comentario (opcional)</span>
          <input value={comentario} onChange={(e) => setComentario(e.target.value)} className="w-full rounded-xl border border-[var(--color-line)] bg-white px-3 py-2" />
        </label>
        <button onClick={validar} className="btn btn-primary">{d.validacion?.estado === "validada" ? "Guardar cambios" : "Validar"}</button>
      </div>
      {d.validacion?.estado === "validada" && <p className="mt-2 text-xs text-ink-soft">Validada por {d.validacion.docente} el {new Date(d.validacion.fecha ?? "").toLocaleString("es-ES")}.</p>}
      {msg && <p className="mt-2 text-sm text-brand">{msg}</p>}
    </div>
  );
}
