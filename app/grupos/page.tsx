"use client";

// Gestor de grupos — panel de quien entra con su cuenta o su enlace personal (profesor, directivo, participante o familia).
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { useI18n } from "@/lib/i18n";
import { tg, fechaCorta, type ClaveGrupo } from "@/lib/grupos/textos";
import { Enlaces } from "@/components/grupos/Enlaces";
import { Lion } from "@/components/Logo";

type Estado = {
  id: string;
  nombre: string;
  email: string | null;
  menor: boolean;
  docs: { obligatorios: number; validados: number; subidos: number; rechazados: number; vencidos: number };
  pagos: { total: number; pagado: number; vencido: number };
  salud: { completa: boolean; consentimiento: boolean };
  semaforo: "verde" | "ambar" | "rojo";
  pendientes: string[];
};
type Requisito = { id: number; nombre: string; descripcion: string | null; obligatorio: boolean; fecha_limite: string | null };
type Plazo = { id: number; concepto: string; importe: string; vence: string | null; pagado?: number };
type Doc = { id: string; requisito_id: number; estado: string; nota: string | null; nombre_original: string; created_at: string };
type Datos = {
  persona: { id: string; rol: "profesor" | "directivo" | "participante" | "familia"; nombre: string } | null;
  con_cuenta?: boolean;
  cuentas?: { id: string; rol: string; nombre: string; programa: string }[];
  programa?: {
    nombre: string; colegio: string; destino: string; fecha_inicio: string | null; fecha_fin: string | null;
    descripcion: string | null; recomendaciones: string | null; alojamiento: string | null; altas_abiertas: boolean; cierre_altas: string | null;
  };
  agenda?: { id: number; fecha: string; hora: string | null; titulo: string; detalle: string | null }[];
  avisos?: { id: number; autor: string; texto: string; created_at: string }[];
  participantes?: Estado[];
  salud?: Record<string, string | null> | { id: string; nombre: string; alergias: string | null; medicacion: string | null; dieta: string | null }[] | null;
  requisitos?: Requisito[];
  plazos?: Plazo[];
  puede_editar?: boolean;
  participante?: { id: string; nombre: string; menor: boolean };
  estado?: Estado;
  documentos?: Doc[];
  salud_editable?: boolean;
  pago_online?: boolean;
};

const COLOR = { verde: "bg-emerald-100 text-emerald-900", ambar: "bg-amber-100 text-amber-900", rojo: "bg-red-100 text-red-900" };

export default function GruposPage() {
  const { lang } = useI18n();
  const t = useCallback((k: ClaveGrupo, v?: Record<string, string | number>) => tg(lang, k, v), [lang]);
  const [d, setD] = useState<Datos | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [noDisponible, setNoDisponible] = useState(false);

  const cargar = useCallback(async () => {
    const r = await fetch("/api/grupos/yo", { cache: "no-store" });
    if (r.status === 404) return setNoDisponible(true);
    setD(await r.json());
  }, []);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const msg = q.get("enlace") === "no_valido" ? "enlace_no_valido" : q.get("pago") === "ok" ? "pago_ok" : q.get("pago") === "error" ? "pago_error" : q.get("pago") === "cancelado" ? "pago_cancelado" : null;
    void Promise.resolve().then(() => {
      setAviso(msg);
      void cargar();
    });
  }, [cargar]);

  async function salir() {
    await fetch("/api/grupos/salir", { method: "POST" });
    setD({ persona: null });
  }

  return (
    <div>
      <SiteHeader />
      <div className="container-cve max-w-5xl py-8">
        {noDisponible ? (
          <div className="card p-6 text-sm">No disponible.</div>
        ) : !d ? null : !d.persona ? (
          <div className="card mx-auto max-w-lg p-7 text-center">
            <h1 className="display-lg">{t("titulo")}</h1>
            <p className="mt-3 text-ink-soft">{aviso === "enlace_no_valido" ? t("enlace_no_valido") : t("sin_enlace")}</p>
            <div className="mt-6 flex justify-center gap-3">
              <Link href="/acceder" className="btn btn-primary">{t("entrar")}</Link>
              <Link href="/grupos/registro" className="btn btn-ghost">{t("registrarme")}</Link>
            </div>
          </div>
        ) : (
          <>
            <div className="panel-oscuro rounded-[1.6rem] p-6 sm:p-8">
              <Lion size={320} className="pointer-events-none absolute -bottom-20 -right-16 opacity-10 brightness-0 invert" />
              <div className="relative flex flex-wrap items-start justify-between gap-3 text-sm">
                <p className="eyebrow text-white/80">{t(`rol_${d.persona.rol}` as ClaveGrupo)} · {d.programa?.colegio}</p>
                <p>
                  {t("hola", { nombre: d.persona.nombre })} ·{" "}
                  <button onClick={salir} className="text-white/80 underline">{t("salir")}</button>
                </p>
              </div>
              <div className="relative mt-4 flex flex-wrap items-end justify-between gap-6">
                <div className="min-w-0">
                  <h1 className="display-xl">{d.programa?.destino}</h1>
                  <span className="trazo !my-2" aria-hidden />
                  <p className="text-white/85">
                    {d.programa?.nombre}
                    {d.programa?.fecha_inicio ? ` · ${fechaCorta(lang, d.programa.fecha_inicio)} – ${fechaCorta(lang, d.programa.fecha_fin)}` : ""}
                  </p>
                </div>
                <CuentaAtras inicio={d.programa?.fecha_inicio} t={t} />
              </div>
            </div>
            {(d.cuentas?.length ?? 0) > 1 && (
              <label className="mt-4 flex flex-wrap items-center gap-2 text-sm">
                {t("viendo")}
                <select
                  value={d.persona.id}
                  onChange={async (e) => {
                    await fetch("/api/grupos/yo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ persona: e.target.value }) });
                    await cargar();
                  }}
                  className="rounded-xl border border-[var(--color-line)] bg-white p-2"
                >
                  {d.cuentas!.map((c) => (
                    <option key={c.id} value={c.id}>{c.programa} · {t(`rol_${c.rol}` as ClaveGrupo)} · {c.nombre}</option>
                  ))}
                </select>
              </label>
            )}
            {aviso && aviso !== "enlace_no_valido" && <p className="mt-4 rounded-xl bg-[var(--color-bone)] p-3 text-sm">{t(aviso as ClaveGrupo)}</p>}

            {d.persona.rol === "profesor" || d.persona.rol === "directivo" ? (
              <PanelProfesor d={d} t={t} lang={lang} recargar={cargar} />
            ) : (
              <PanelParticipante d={d} t={t} lang={lang} recargar={cargar} />
            )}

            <div className="mt-8 grid gap-6 md:grid-cols-2">
              <Agenda d={d} t={t} lang={lang} />
              <Avisos d={d} t={t} lang={lang} />
            </div>
            <InfoPrograma d={d} t={t} />
            {d.con_cuenta && (
              <div className="mt-6 flex flex-wrap gap-4 text-sm">
                {d.persona.rol === "familia" && <Link href="/grupos/registro" className="underline">{t("reg_otro_hijo")}</Link>}
                <CambiarClave t={t} />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

type P = { d: Datos; t: (k: ClaveGrupo, v?: Record<string, string | number>) => string; lang: string; recargar?: () => Promise<void> };

function CambiarClave({ t }: { t: P["t"] }) {
  const [abierto, setAbierto] = useState(false);
  const [f, setF] = useState({ actual: "", nueva: "" });
  const [msg, setMsg] = useState("");
  if (!abierto) return <button onClick={() => setAbierto(true)} className="underline">{t("cambiar_clave")}</button>;
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        const r = await fetch("/api/grupos/clave", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
        const j = await r.json().catch(() => ({}));
        setMsg(r.ok ? t("clave_cambiada") : t(`err_${j.error}` as ClaveGrupo) || t("err_generico"));
        if (r.ok) setF({ actual: "", nueva: "" });
      }}
    >
      <input type="password" required autoComplete="current-password" placeholder={t("clave_actual")} value={f.actual} onChange={(e) => setF({ ...f, actual: e.target.value })} className="rounded-xl border border-[var(--color-line)] bg-white p-2" />
      <input type="password" required minLength={10} autoComplete="new-password" placeholder={t("clave_nueva")} value={f.nueva} onChange={(e) => setF({ ...f, nueva: e.target.value })} className="rounded-xl border border-[var(--color-line)] bg-white p-2" />
      <button className="btn btn-primary text-sm">{t("guardar_clave")}</button>
      {msg && <span className="text-ink-soft" role="status">{msg}</span>}
    </form>
  );
}

function Seccion({ titulo, children, extra }: { titulo: string; children: ReactNode; extra?: ReactNode }) {
  return (
    <section className="card mt-6 p-5 sm:p-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-2xl tracking-wide">{titulo}</h2>
        {extra}
      </div>
      {children}
    </section>
  );
}

// ---------------- Profesor y directivo ----------------

function PanelProfesor({ d, t, lang, recargar }: P) {
  const [filtro, setFiltro] = useState<"todos" | "pendientes" | "vencidos">("todos");
  const [buscar, setBuscar] = useState("");
  const parts = useMemo(() => d.participantes ?? [], [d.participantes]);
  const lista = useMemo(
    () =>
      parts.filter(
        (p) =>
          (filtro === "todos" || (filtro === "pendientes" ? p.semaforo !== "verde" : p.semaforo === "rojo")) &&
          p.nombre.toLowerCase().includes(buscar.toLowerCase())
      ),
    [parts, filtro, buscar]
  );
  const listos = parts.filter((p) => p.semaforo === "verde").length;
  const salud = (Array.isArray(d.salud) ? d.salud : []) as { id: string; nombre: string; alergias: string | null; medicacion: string | null; dieta: string | null }[];

  return (
    <>
      <Seccion
        titulo={t("participantes")}
        extra={
          <a href="/api/grupos/csv" className="btn btn-ghost !py-1.5 text-sm">
            {t("exportar")}
          </a>
        }
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {([
            [t("participantes"), parts.length, "border-[var(--color-line)]"],
            [t("estado_verde"), listos, "border-emerald-200"],
            [t("estado_ambar"), parts.filter((p) => p.semaforo === "ambar").length, "border-amber-200"],
            [t("estado_rojo"), parts.filter((p) => p.semaforo === "rojo").length, "border-brand bg-brand text-white"],
          ] as const).map(([k, n, c]) => (
            <div key={k} className={`rounded-2xl border p-4 ${c}`}>
              <div className="font-display text-5xl leading-none">{n}</div>
              <div className="mt-1 text-sm opacity-80">{k}</div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-sm text-ink-soft">{t("resumen", { listos, total: parts.length })}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder={t("buscar")} className="min-w-[14rem] flex-1 rounded-xl border border-[var(--color-line)] bg-white p-2 text-sm" />
          {(["todos", "pendientes", "vencidos"] as const).map((f) => (
            <button key={f} onClick={() => setFiltro(f)} className={`chip cursor-pointer ${filtro === f ? "!border-brand text-brand" : ""}`}>
              {t(f === "todos" ? "todos" : f === "pendientes" ? "con_pendientes" : "vencidos")}
            </button>
          ))}
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-ink-soft">
              <tr>
                <th className="py-2 pr-3">{t("participantes")}</th>
                <th className="py-2 pr-3">{t("documentos")}</th>
                <th className="py-2 pr-3">{t("pagos")}</th>
                <th className="py-2 pr-3">{t("salud")}</th>
                <th className="py-2 pr-3" />
              </tr>
            </thead>
            <tbody>
              {lista.map((p) => (
                <tr key={p.id} className="border-t border-[var(--color-line)]">
                  <td className="py-2 pr-3">
                    <span className={`mr-2 inline-block rounded-full px-2 py-0.5 text-xs ${COLOR[p.semaforo]}`}>{t(`estado_${p.semaforo}` as ClaveGrupo)}</span>
                    {p.nombre}
                  </td>
                  <td className="py-2 pr-3">{p.docs.validados}/{p.docs.obligatorios}</td>
                  <td className="py-2 pr-3">
                    {p.pagos.pagado.toFixed(0)} / {p.pagos.total.toFixed(0)} €{p.pagos.vencido > 0 ? <span className="text-red-700"> · {p.pagos.vencido.toFixed(0)} €</span> : null}
                  </td>
                  <td className="py-2 pr-3">{p.salud.completa ? "✓" : "—"}</td>
                  <td className="py-2 pr-3 text-right">
                    {d.puede_editar && d.programa?.altas_abiertas && <Baja id={p.id} nombre={p.nombre} t={t} recargar={recargar!} />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Seccion>

      {salud.length > 0 && (
        <Seccion titulo={t("salud_grupo")}>
          <ul className="space-y-2 text-sm">
            {salud.map((s) => (
              <li key={s.id}>
                <b>{s.nombre}</b>: {[s.alergias && `${t("alergias")}: ${s.alergias}`, s.medicacion && `${t("medicacion")}: ${s.medicacion}`, s.dieta && `${t("dieta")}: ${s.dieta}`].filter(Boolean).join(" · ")}
              </li>
            ))}
          </ul>
        </Seccion>
      )}

      {d.puede_editar && (
        <div className="grid gap-6 md:grid-cols-2">
          <NuevoAviso t={t} recargar={recargar!} />
          {d.programa?.altas_abiertas ? (
            <AltaProfesor t={t} recargar={recargar!} />
          ) : (
            <Seccion titulo={t("alta")}>
              <p className="text-sm text-ink-soft">{t("altas_cerradas", { fecha: fechaCorta(lang, d.programa?.cierre_altas) })}</p>
            </Seccion>
          )}
        </div>
      )}
    </>
  );
}

function Baja({ id, nombre, t, recargar }: { id: string; nombre: string; t: P["t"]; recargar: () => Promise<void> }) {
  return (
    <button
      className="text-xs text-ink-soft underline"
      onClick={async () => {
        if (!confirm(t("confirmar_baja", { nombre }))) return;
        await fetch("/api/grupos/profesor", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accion: "baja", persona: id }) });
        await recargar();
      }}
    >
      {t("baja")}
    </button>
  );
}

function NuevoAviso({ t, recargar }: { t: P["t"]; recargar: () => Promise<void> }) {
  const [texto, setTexto] = useState("");
  return (
    <Seccion titulo={t("nuevo_aviso")}>
      <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={3} className="w-full rounded-xl border border-[var(--color-line)] bg-white p-2 text-sm" />
      <button
        className="btn btn-primary mt-2 text-sm"
        disabled={!texto.trim()}
        onClick={async () => {
          await fetch("/api/grupos/profesor", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accion: "aviso", texto }) });
          setTexto("");
          await recargar();
        }}
      >
        {t("publicar")}
      </button>
    </Seccion>
  );
}

function AltaProfesor({ t, recargar }: { t: P["t"]; recargar: () => Promise<void> }) {
  const [f, setF] = useState({ nombre: "", email: "", menor: true });
  const [enlaces, setEnlaces] = useState<{ nombre: string; rol: string; url: string }[]>([]);
  const [error, setError] = useState(false);
  return (
    <Seccion titulo={t("alta")}>
      <div className="space-y-2 text-sm">
        <input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} placeholder={t("nombre")} className="w-full rounded-xl border border-[var(--color-line)] bg-white p-2" />
        <input value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder={t("email")} className="w-full rounded-xl border border-[var(--color-line)] bg-white p-2" />
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={f.menor} onChange={(e) => setF({ ...f, menor: e.target.checked })} /> {t("es_menor")}
        </label>
        <button
          className="btn btn-primary text-sm"
          disabled={!f.nombre.trim()}
          onClick={async () => {
            setError(false);
            const r = await fetch("/api/grupos/profesor", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accion: "alta", ...f }) });
            const j = await r.json();
            if (!r.ok) return setError(true);
            setEnlaces(j.enlaces);
            setF({ nombre: "", email: "", menor: true });
            await recargar();
          }}
        >
          {t("anadir")}
        </button>
        {error && <p className="text-brand">{t("error")}</p>}
        <Enlaces enlaces={enlaces} aviso={t("enlaces_nuevos")} copiar={t("copiar")} />
      </div>
    </Seccion>
  );
}

// Días que faltan para la salida; no se muestra si no hay fecha o el viaje ya empezó.
function CuentaAtras({ inicio, t }: { inicio?: string | null; t: P["t"] }) {
  const [dias, setDias] = useState<number | null>(null);
  useEffect(() => {
    if (!inicio) return;
    const n = Math.ceil((new Date(`${String(inicio).slice(0, 10)}T00:00:00`).getTime() - Date.now()) / 86400000);
    queueMicrotask(() => setDias(n));
  }, [inicio]);
  if (dias == null || dias < 0) return null;
  return (
    <div className="rounded-2xl border border-white/25 bg-white/10 px-5 py-3 text-center">
      <div className="font-display text-5xl leading-none">{dias}</div>
      <div className="text-xs uppercase tracking-[.16em] text-white/80">{t("faltan_dias")}</div>
    </div>
  );
}

function Anillo({ hechos, total }: { hechos: number; total: number }) {
  const pct = total ? Math.round((hechos / total) * 100) : 100;
  return (
    <div aria-hidden className="grid h-20 w-20 shrink-0 place-items-center rounded-full" style={{ background: `conic-gradient(var(--color-brand) ${pct}%, var(--color-bone-2) 0)` }}>
      <div className="grid h-[62px] w-[62px] place-items-center rounded-full bg-white font-display text-2xl">
        {hechos}/{total}
      </div>
    </div>
  );
}

// ---------------- Participante y familia ----------------

function PanelParticipante({ d, t, lang, recargar }: P) {
  const e = d.estado!;
  const reqs = d.requisitos ?? [];
  const docs = d.documentos ?? [];
  const pend = e.pendientes.map((p) => (p === "salud" ? t("salud") : p.replace(/^doc:/, "").replace(/^pago:/, "")));
  // Lo que cuenta para estar listo: documentos obligatorios, plazos de pago y la ficha de salud.
  const total = Math.max(pend.length, reqs.filter((r) => r.obligatorio).length + (d.plazos ?? []).length + 1);

  return (
    <>
      <Seccion titulo={t("pendientes")}>
        <div className="flex items-center gap-4">
          <Anillo hechos={Math.max(0, total - pend.length)} total={total} />
          <div>
            <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs ${COLOR[e.semaforo]}`}>{t(`estado_${e.semaforo}` as ClaveGrupo)}</span>
            <p className="mt-1 text-sm text-ink-soft">{t("hecho", { hechos: Math.max(0, total - pend.length), total })}</p>
          </div>
        </div>
        {pend.length ? (
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
            {pend.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm">{t("todo_listo")}</p>
        )}
      </Seccion>

      <Seccion titulo={t("documentos")}>
        <p className="mb-3 text-xs text-ink-soft">{t("formatos")}</p>
        <ul className="divide-y divide-[var(--color-line)]">
          {reqs.map((r) => {
            const doc = docs.find((x) => x.requisito_id === r.id);
            return <FilaDoc key={r.id} r={r} doc={doc} t={t} lang={lang} recargar={recargar!} />;
          })}
        </ul>
      </Seccion>

      {(d.plazos ?? []).length > 0 && (
        <Seccion titulo={t("pagos")}>
          {!d.pago_online && <p className="mb-2 text-xs text-ink-soft">{t("pago_offline")}</p>}
          <ul className="divide-y divide-[var(--color-line)]">
            {(d.plazos ?? []).map((p) => {
              const falta = Number(p.importe) - (p.pagado ?? 0);
              return (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                  <div>
                    <p className="font-medium">{p.concepto}</p>
                    <p className="text-xs text-ink-soft">
                      {Number(p.importe).toFixed(2)} €{p.vence ? ` · ${t("vence", { fecha: fechaCorta(lang, p.vence) })}` : ""}
                    </p>
                  </div>
                  {falta <= 0 ? (
                    <span className="chip !border-emerald-600 text-emerald-800">{t("pagado")}</span>
                  ) : d.pago_online ? (
                    <BotonPago plazo={p.id} falta={falta} t={t} lang={lang} />
                  ) : (
                    <span className="text-xs">{t("falta")}: {falta.toFixed(2)} €</span>
                  )}
                </li>
              );
            })}
          </ul>
        </Seccion>
      )}

      <Salud d={d} t={t} lang={lang} recargar={recargar} />
    </>
  );
}

function FilaDoc({ r, doc, t, lang, recargar }: { r: Requisito; doc?: Doc; t: P["t"]; lang: string; recargar: () => Promise<void> }) {
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState(false);
  const est = doc?.estado ?? "pendiente";
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
      <div className="min-w-0">
        <p className="font-medium">
          {r.nombre} <span className="text-xs text-ink-soft">· {r.obligatorio ? t("obligatorio") : t("opcional")}</span>
        </p>
        {r.descripcion && <p className="text-xs text-ink-soft">{r.descripcion}</p>}
        {r.fecha_limite && <p className="text-xs text-ink-soft">{t("hasta", { fecha: fechaCorta(lang, r.fecha_limite) })}</p>}
        {doc?.estado === "rechazado" && doc.nota && <p className="text-xs text-red-700">{doc.nota}</p>}
      </div>
      <div className="flex items-center gap-2">
        <span className={`rounded-full px-2 py-0.5 text-xs ${est === "validado" ? COLOR.verde : est === "rechazado" ? COLOR.rojo : COLOR.ambar}`}>
          {t(`doc_${est}` as ClaveGrupo)}
        </span>
        {doc && (
          <a href={`/api/grupos/documento/${doc.id}`} target="_blank" rel="noopener" className="text-xs underline">
            {t("ver")}
          </a>
        )}
        <label className="btn btn-ghost cursor-pointer !py-1.5 text-xs">
          {subiendo ? t("subiendo") : t("subir")}
          <input
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
            className="hidden"
            disabled={subiendo}
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              setSubiendo(true);
              setError(false);
              const fd = new FormData();
              fd.append("requisito", String(r.id));
              fd.append("fichero", f);
              const res = await fetch("/api/grupos/documento", { method: "POST", body: fd });
              setSubiendo(false);
              if (!res.ok) setError(true);
              await recargar();
            }}
          />
        </label>
      </div>
      {error && <p className="w-full text-xs text-brand">{t("error")} {t("formatos")}</p>}
    </li>
  );
}

function BotonPago({ plazo, falta, t, lang }: { plazo: number; falta: number; t: P["t"]; lang: string }) {
  const [cargando, setCargando] = useState(false);
  return (
    <button
      className="btn btn-primary !py-1.5 text-sm"
      disabled={cargando}
      onClick={async () => {
        setCargando(true);
        const r = await fetch("/api/grupos/pago", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ plazo, lang }) });
        const j = await r.json().catch(() => ({}));
        if (j.url) window.location.href = j.url;
        else setCargando(false);
      }}
    >
      {t("pagar")} · {falta.toFixed(2)} €
    </button>
  );
}

function Salud({ d, t, recargar }: P) {
  const s = (d.salud && !Array.isArray(d.salud) ? d.salud : {}) as Record<string, string | null>;
  const [f, setF] = useState({ alergias: s.alergias ?? "", medicacion: s.medicacion ?? "", dieta: s.dieta ?? "", observaciones: s.observaciones ?? "" });
  const [ok, setOk] = useState(false);
  const [tutor, setTutor] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const menor = d.participante?.menor;
  if (!d.salud_editable)
    return (
      <Seccion titulo={t("salud")}>
        <p className="text-sm text-ink-soft">{t("salud_menor")}</p>
      </Seccion>
    );
  return (
    <Seccion titulo={t("salud")}>
      <div className="grid gap-2 text-sm sm:grid-cols-2">
        {(["alergias", "medicacion", "dieta", "observaciones"] as const).map((k) => (
          <label key={k} className="block">
            <span className="text-xs text-ink-soft">{t(k)}</span>
            <textarea value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} rows={2} className="mt-1 w-full rounded-xl border border-[var(--color-line)] bg-white p-2" />
          </label>
        ))}
      </div>
      <label className="mt-3 flex items-start gap-2 text-xs">
        <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} className="mt-0.5" />
        <span>{t("consentimiento")}</span>
      </label>
      {menor && (
        <label className="mt-2 flex items-start gap-2 text-xs">
          <input type="checkbox" checked={tutor} onChange={(e) => setTutor(e.target.checked)} className="mt-0.5" />
          <span>{t("consentimiento_menor")}</span>
        </label>
      )}
      <button
        className="btn btn-primary mt-3 text-sm"
        disabled={!ok || (menor && !tutor)}
        onClick={async () => {
          const r = await fetch("/api/grupos/salud", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, consentimiento: true }) });
          setMsg(r.ok ? t("guardado") : t("error"));
          await recargar?.();
        }}
      >
        {t("guardar")}
      </button>
      {msg && <p className="mt-2 text-xs">{msg}</p>}
    </Seccion>
  );
}

// ---------------- Común ----------------

function Agenda({ d, t, lang }: P) {
  const a = d.agenda ?? [];
  return (
    <section className="card p-5">
      <h2 className="mb-3 text-lg font-medium">{t("agenda")}</h2>
      {a.length ? (
        <ul className="space-y-2 text-sm">
          {a.map((x) => (
            <li key={x.id}>
              <p className="text-xs text-ink-soft">
                {fechaCorta(lang, x.fecha)}
                {x.hora ? ` · ${x.hora}` : ""}
              </p>
              <p className="font-medium">{x.titulo}</p>
              {x.detalle && <p className="text-ink-soft">{x.detalle}</p>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-soft">{t("sin_agenda")}</p>
      )}
    </section>
  );
}

function Avisos({ d, t, lang }: P) {
  const a = d.avisos ?? [];
  return (
    <section className="card p-5">
      <h2 className="mb-3 text-lg font-medium">{t("avisos")}</h2>
      {a.length ? (
        <ul className="space-y-3 text-sm">
          {a.map((x) => (
            <li key={x.id}>
              <p className="text-xs text-ink-soft">
                {x.autor} · {fechaCorta(lang, x.created_at)}
              </p>
              <p className="whitespace-pre-wrap">{x.texto}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-soft">{t("sin_avisos")}</p>
      )}
    </section>
  );
}

function InfoPrograma({ d, t }: Omit<P, "lang">) {
  const p = d.programa;
  if (!p || (!p.descripcion && !p.recomendaciones && !p.alojamiento)) return null;
  return (
    <section className="card mt-6 space-y-4 p-5 text-sm">
      {p.descripcion && (
        <div>
          <h2 className="mb-1 text-lg font-medium">{t("programa")}</h2>
          <p className="whitespace-pre-wrap">{p.descripcion}</p>
        </div>
      )}
      {p.alojamiento && (
        <div>
          <h3 className="mb-1 font-medium">{t("alojamiento")}</h3>
          <p className="whitespace-pre-wrap">{p.alojamiento}</p>
        </div>
      )}
      {p.recomendaciones && (
        <div>
          <h3 className="mb-1 font-medium">{t("recomendaciones")}</h3>
          <p className="whitespace-pre-wrap">{p.recomendaciones}</p>
        </div>
      )}
    </section>
  );
}
