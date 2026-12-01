"use client";

// Gestor de grupos — CVE: programas (viajes de colegios). Solo cuentas admin o superadmin.
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { useAuth } from "@/lib/useAuth";

type Prog = { id: string; codigo: string; nombre: string; colegio: string; destino: string; fecha_inicio: string | null; fecha_fin: string | null; estado: string; participantes: number };

export default function AdminGruposPage() {
  const { user, loading } = useAuth();
  const permitido = !!user && ["admin", "superadmin"].includes(user.role);
  const [lista, setLista] = useState<Prog[] | null>(null);
  const [off, setOff] = useState(false);
  const [f, setF] = useState({ nombre: "", colegio: "", destino: "España", fecha_inicio: "", fecha_fin: "", cierre_altas: "" });
  const [error, setError] = useState("");

  const cargar = useCallback(async () => {
    const r = await fetch("/api/admin/grupos", { cache: "no-store" });
    if (r.status === 404) return setOff(true);
    if (r.ok) setLista((await r.json()).programas);
  }, []);

  useEffect(() => {
    if (permitido) void Promise.resolve().then(cargar);
  }, [permitido, cargar]);

  async function crear() {
    setError("");
    const r = await fetch("/api/admin/grupos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
    const j = await r.json();
    if (!r.ok) return setError("Faltan el nombre del programa o el colegio.");
    window.location.href = `/admin/grupos/${j.programa.id}`;
  }

  if (loading) return null;
  return (
    <div>
      <SiteHeader />
      <div className="container-cve max-w-5xl py-8">
        <p className="eyebrow text-brand">Carlos V · Gestor de grupos</p>
        <h1 className="display-lg mt-1">Programas</h1>
        {!permitido ? (
          <div className="card mt-6 p-6 text-sm">
            <p>Esta página es para el equipo de Carlos V. Entra con una cuenta de administración.</p>
            <Link href="/acceder" className="btn btn-primary mt-4 inline-flex">Entrar</Link>
          </div>
        ) : off ? (
          <div className="card mt-6 p-6 text-sm">El gestor de grupos no está activado en este entorno.</div>
        ) : (
          <>
            <section className="card mt-6 p-5">
              <h2 className="text-lg font-medium">Nuevo programa</h2>
              <div className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
                <Campo label="Nombre del programa" v={f.nombre} on={(v) => setF({ ...f, nombre: v })} />
                <Campo label="Colegio o institución" v={f.colegio} on={(v) => setF({ ...f, colegio: v })} />
                <Campo label="Destino" v={f.destino} on={(v) => setF({ ...f, destino: v })} />
                <Campo label="Inicio" tipo="date" v={f.fecha_inicio} on={(v) => setF({ ...f, fecha_inicio: v })} />
                <Campo label="Fin" tipo="date" v={f.fecha_fin} on={(v) => setF({ ...f, fecha_fin: v })} />
                <Campo label="Cierre de altas y bajas" tipo="date" v={f.cierre_altas} on={(v) => setF({ ...f, cierre_altas: v })} />
              </div>
              <button className="btn btn-primary mt-3 text-sm" onClick={crear} disabled={!f.nombre.trim() || !f.colegio.trim()}>
                Crear programa
              </button>
              {error && <p className="mt-2 text-sm text-brand">{error}</p>}
            </section>

            <section className="card mt-6 p-5">
              <h2 className="mb-3 text-lg font-medium">Programas</h2>
              {!lista?.length ? (
                <p className="text-sm text-ink-soft">Todavía no hay programas.</p>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead className="text-xs text-ink-soft">
                    <tr>
                      <th className="py-2">Programa</th>
                      <th className="py-2">Colegio</th>
                      <th className="py-2">Fechas</th>
                      <th className="py-2">Participantes</th>
                      <th className="py-2">Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lista.map((p) => (
                      <tr key={p.id} className="border-t border-[var(--color-line)]">
                        <td className="py-2">
                          <Link href={`/admin/grupos/${p.id}`} className="font-medium text-brand underline">{p.nombre}</Link>
                        </td>
                        <td className="py-2">{p.colegio}</td>
                        <td className="py-2">{p.fecha_inicio ? `${p.fecha_inicio} → ${p.fecha_fin ?? ""}` : "—"}</td>
                        <td className="py-2">{p.participantes}</td>
                        <td className="py-2">{p.estado}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}

function Campo({ label, v, on, tipo = "text" }: { label: string; v: string; on: (v: string) => void; tipo?: string }) {
  return (
    <label className="block">
      <span className="text-xs text-ink-soft">{label}</span>
      <input type={tipo} value={v} onChange={(e) => on(e.target.value)} className="mt-1 w-full rounded-xl border border-[var(--color-line)] bg-white p-2" />
    </label>
  );
}
