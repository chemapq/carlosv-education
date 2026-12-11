"use client";

// Gestor de grupos — CVE: gestión de un programa (datos, personas y enlaces, documentos, pagos, agenda, avisos).
import { use, useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { useAuth } from "@/lib/useAuth";
import { Enlaces } from "@/components/grupos/Enlaces";
import { useDelNavegador } from "@/lib/navegador";

type Estado = {
  id: string; nombre: string; email: string | null; menor: boolean; semaforo: "verde" | "ambar" | "rojo"; pendientes: string[];
  docs: { obligatorios: number; validados: number; subidos: number }; pagos: { total: number; pagado: number; vencido: number }; salud: { completa: boolean };
};
type Datos = {
  programa: Record<string, string | boolean | null> & { id: string; codigo: string; nombre: string; estado: string };
  requisitos: { id: number; nombre: string; descripcion: string | null; obligatorio: boolean; fecha_limite: string | null }[];
  plazos: { id: number; concepto: string; importe: string; vence: string | null }[];
  personas: { id: string; rol: string; nombre: string; email: string | null; menor: boolean; participante_id: string | null; activo: boolean; ultimo_acceso: string | null; con_cuenta: boolean; id_zoho?: string | null }[];
  zoho?: { activo: boolean; pendientes?: number; fallidos?: number; ultimo_error?: string | null };
  estado: Estado[];
  documentos: { id: string; participante_id: string; requisito_id: number; estado: string; nota: string | null; nombre_original: string; created_at: string }[];
  salud: { id: string; nombre: string; alergias: string | null; medicacion: string | null; dieta: string | null }[];
  agenda: { id: number; fecha: string; hora: string | null; titulo: string; detalle: string | null; publicado: boolean }[];
  avisos: { id: number; autor: string; para: string; texto: string; created_at: string }[];
};
type EnlaceNuevo = { nombre: string; rol: string; url: string };
const COLOR = { verde: "bg-emerald-100 text-emerald-900", ambar: "bg-amber-100 text-amber-900", rojo: "bg-red-100 text-red-900" };
const dia = (f: string | null) => (f ? String(f).slice(0, 10) : "");

export default function AdminProgramaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user, loading } = useAuth();
  const permitido = !!user && ["admin", "superadmin"].includes(user.role);
  const [d, setD] = useState<Datos | null>(null);
  const [enlaces, setEnlaces] = useState<EnlaceNuevo[]>([]);
  const [msg, setMsg] = useState("");

  const cargar = useCallback(async () => {
    const r = await fetch(`/api/admin/grupos/${id}`, { cache: "no-store" });
    if (r.ok) setD(await r.json());
  }, [id]);

  useEffect(() => {
    if (permitido) void Promise.resolve().then(cargar);
  }, [permitido, cargar]);

  const accion = useCallback(
    async (cuerpo: Record<string, unknown>) => {
      setMsg("");
      const r = await fetch(`/api/admin/grupos/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) setMsg(`No se ha podido hacer (${j.error ?? r.status}).`);
      if (j.enlaces) setEnlaces(j.enlaces);
      if (j.url) setEnlaces([{ nombre: "Enlace nuevo", rol: "", url: j.url }]);
      await cargar();
      return r.ok;
    },
    [id, cargar]
  );

  if (loading) return null;
  if (!permitido)
    return (
      <div>
        <SiteHeader />
        <div className="container-cve max-w-3xl py-8">
          <div className="card p-6 text-sm">
            <p>Esta página es para el equipo de Carlos V.</p>
            <Link href="/acceder" className="btn btn-primary mt-4 inline-flex">Entrar</Link>
          </div>
        </div>
      </div>
    );
  if (!d) return <SiteHeader />;
  const p = d.programa;
  const nombreDe = (pid: string) => d.personas.find((x) => x.id === pid)?.nombre ?? "";
  const reqDe = (rid: number) => d.requisitos.find((x) => x.id === rid)?.nombre ?? "";

  return (
    <div>
      <SiteHeader />
      <div className="container-cve max-w-6xl py-8">
        <Link href="/admin/grupos" className="text-sm text-ink-soft underline">← Programas</Link>
        <h1 className="display-lg mt-2">{p.nombre}</h1>
        <p className="mt-1 text-sm text-ink-soft">
          {String(p.colegio)} · estado: <b>{p.estado}</b>
          {p.landing_publica ? (
            <>
              {" · "}
              <a href={`/programa/${p.codigo}`} target="_blank" rel="noopener" className="underline">landing pública</a>
            </>
          ) : null}
          {" · "}
          <a href={`/api/grupos/csv?programa=${p.id}`} className="underline">CSV</a>
        </p>
        {msg && <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{msg}</p>}
        <Enlaces enlaces={enlaces} aviso="Enlaces personales para compartir. Solo se muestran ahora; si se pierden, genera uno nuevo." copiar="Copiar" />
        <div className="mt-4 rounded-xl border border-[var(--color-line)] p-4 text-sm">
          <b>Clave de inscripción</b> para alumnos y familias:{" "}
          {p.clave_alta ? <code className="rounded bg-[var(--color-bone)] px-2 py-0.5 text-base tracking-wider">{String(p.clave_alta)}</code> : <span className="text-ink-soft">sin clave</span>}{" "}
          <button className="ml-2 text-xs underline" onClick={async () => (!p.clave_alta || confirm("La clave actual dejará de valer. ¿Generar otra?")) && (await accion({ accion: "clave_alta" }))}>
            {p.clave_alta ? "Generar otra" : "Generar"}
          </button>
          {p.clave_alta && <EnlaceCopiable texto="Enlace de inscripción (con la clave ya puesta)" ruta={`/grupos/registro?clave=${encodeURIComponent(String(p.clave_alta))}`} />}
          <p className="mt-1 text-xs text-ink-soft">
            Se registran en <code>/grupos/registro</code> con esta clave mientras el programa no esté en borrador y las altas sigan abiertas. Profesores y directivos no se registran: se dan de alta abajo, en «Personas».
          </p>
        </div>

        <div className="mt-4 rounded-xl border border-[var(--color-line)] p-4 text-sm">
          <b>Enlace del test de nivel</b> para este grupo:
          <EnlaceCopiable texto="" ruta={`/test-adaptativo?grupo=${p.codigo}`} />
          <p className="mt-1 text-xs text-ink-soft">
            Quien haga el test con este enlace no tiene que decir si viene con un grupo: el lead llega a Zoho con Canal B2B y
            este grupo{p.zoho_presupuesto ? ` (presupuesto nº ${p.zoho_presupuesto})` : ""} en la descripción, y la web no le ofrece
            cursos ni pago. Solo funciona con el programa abierto o cerrado (no en borrador ni archivado).
          </p>
        </div>

        <DatosPrograma p={p} id={id} recargar={cargar} />
        {d.zoho?.activo && (
          <p className="mt-2 text-xs text-ink-soft">
            Zoho: {p.zoho_presupuesto ? `presupuesto nº ${p.zoho_presupuesto} vinculado` : p.id_zoho ? "comprobando el presupuesto…" : "sin presupuesto vinculado (no se envía nada)"}
            {d.zoho.pendientes ? ` · ${d.zoho.pendientes} envíos pendientes` : ""}
            {d.zoho.fallidos ? <span className="text-red-700"> · {d.zoho.fallidos} envíos fallidos: {d.zoho.ultimo_error}</span> : null}
          </p>
        )}

        <Bloque titulo="Participantes y estado">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-ink-soft">
                <tr>
                  <th className="py-2 pr-3">Participante</th>
                  <th className="py-2 pr-3">Documentos</th>
                  <th className="py-2 pr-3">Pagos</th>
                  <th className="py-2 pr-3">Salud</th>
                  <th className="py-2 pr-3">Pendiente</th>
                </tr>
              </thead>
              <tbody>
                {d.estado.map((e) => (
                  <tr key={e.id} className="border-t border-[var(--color-line)] align-top">
                    <td className="py-2 pr-3">
                      <span className={`mr-2 inline-block rounded-full px-2 py-0.5 text-xs ${COLOR[e.semaforo]}`}>{e.semaforo}</span>
                      {e.nombre}
                      {e.menor ? <span className="text-xs text-ink-soft"> · menor</span> : null}
                    </td>
                    <td className="py-2 pr-3">{e.docs.validados}/{e.docs.obligatorios}{e.docs.subidos ? ` · ${e.docs.subidos} por revisar` : ""}</td>
                    <td className="py-2 pr-3">{e.pagos.pagado.toFixed(2)} / {e.pagos.total.toFixed(2)} €</td>
                    <td className="py-2 pr-3">{e.salud.completa ? "sí" : "—"}</td>
                    <td className="py-2 pr-3 text-xs text-ink-soft">{e.pendientes.join(" · ").replace(/doc:|pago:/g, "")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PagoManual d={d} accion={accion} />
        </Bloque>

        <Bloque titulo="Documentos por revisar">
          {d.documentos.filter((x) => x.estado === "subido").length === 0 ? (
            <p className="text-sm text-ink-soft">No hay documentos pendientes de revisión.</p>
          ) : (
            <ul className="divide-y divide-[var(--color-line)] text-sm">
              {d.documentos
                .filter((x) => x.estado === "subido")
                .map((doc) => (
                  <RevisarDoc key={doc.id} doc={doc} nombre={nombreDe(doc.participante_id)} requisito={reqDe(doc.requisito_id)} accion={accion} />
                ))}
            </ul>
          )}
        </Bloque>

        <div className="grid gap-6 lg:grid-cols-2">
          <Personas d={d} accion={accion} />
          <AltaMasiva accion={accion} />
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Lista
            titulo="Documentos que se piden"
            items={d.requisitos.map((r) => ({ id: r.id, texto: `${r.nombre}${r.obligatorio ? "" : " (opcional)"}${r.fecha_limite ? ` · hasta ${dia(r.fecha_limite)}` : ""}` }))}
            borrar={(x) => accion({ accion: "borrar", tipo: "requisito", id: x })}
            campos={[
              { k: "nombre", label: "Documento (p. ej. Pasaporte)" },
              { k: "descripcion", label: "Indicaciones" },
              { k: "fecha_limite", label: "Fecha límite", tipo: "date" },
              { k: "obligatorio", label: "Obligatorio", tipo: "checkbox" },
            ]}
            anadir={(v) => accion({ accion: "requisito", ...v })}
          />
          <Lista
            titulo="Plazos de pago (por participante)"
            items={d.plazos.map((x) => ({ id: x.id, texto: `${x.concepto} · ${Number(x.importe).toFixed(2)} €${x.vence ? ` · vence ${dia(x.vence)}` : ""}` }))}
            borrar={(x) => accion({ accion: "borrar", tipo: "plazo", id: x })}
            campos={[
              { k: "concepto", label: "Concepto (p. ej. Reserva)" },
              { k: "importe", label: "Importe en euros", tipo: "number" },
              { k: "vence", label: "Vence", tipo: "date" },
            ]}
            anadir={(v) => accion({ accion: "plazo", ...v })}
          />
          <Lista
            titulo="Agenda del viaje"
            items={d.agenda.map((x) => ({ id: x.id, texto: `${dia(x.fecha)}${x.hora ? ` ${x.hora}` : ""} · ${x.titulo}${x.publicado ? "" : " (oculto)"}` }))}
            borrar={(x) => accion({ accion: "borrar", tipo: "agenda", id: x })}
            campos={[
              { k: "fecha", label: "Fecha", tipo: "date" },
              { k: "hora", label: "Hora" },
              { k: "titulo", label: "Actividad" },
              { k: "detalle", label: "Detalle" },
              { k: "publicado", label: "Visible", tipo: "checkbox" },
            ]}
            anadir={(v) => accion({ accion: "agenda", ...v })}
          />
          <Lista
            titulo="Avisos (registro de comunicaciones)"
            items={d.avisos.map((x) => ({ id: x.id, texto: `${dia(x.created_at)} · ${x.autor} → ${x.para}: ${x.texto}` }))}
            borrar={(x) => accion({ accion: "borrar", tipo: "aviso", id: x })}
            campos={[
              { k: "texto", label: "Aviso" },
              { k: "para", label: "Para", tipo: "select", opciones: ["todos", "profesores", "participantes"] },
            ]}
            anadir={(v) => accion({ accion: "aviso", ...v })}
          />
        </div>

        {d.salud.length > 0 && (
          <Bloque titulo="Salud del grupo (solo lo consentido)">
            <ul className="space-y-1 text-sm">
              {d.salud.map((s) => (
                <li key={s.id}>
                  <b>{s.nombre}</b>: {[s.alergias && `alergias: ${s.alergias}`, s.medicacion && `medicación: ${s.medicacion}`, s.dieta && `dieta: ${s.dieta}`].filter(Boolean).join(" · ")}
                </li>
              ))}
            </ul>
          </Bloque>
        )}

        <Bloque titulo="Cierre del programa">
          <p className="text-sm text-ink-soft">
            Al archivar, nadie más entra con su enlace. La purga (solo en programas archivados) borra documentos y datos de salud, y deja los pagos y los nombres.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn btn-ghost text-sm" onClick={async () => confirm("¿Archivar el programa? Se cortan los accesos.") && (await guardarPrograma(id, { estado: "archivado" }), await cargar())}>
              Archivar
            </button>
            <button
              className="btn btn-ghost text-sm"
              disabled={p.estado !== "archivado"}
              onClick={async () => confirm("¿Purgar? Se borran documentos y datos de salud. No se puede deshacer.") && (await accion({ accion: "purgar" }))}
            >
              Purgar documentos y salud
            </button>
          </div>
        </Bloque>
      </div>
    </div>
  );
}

async function guardarPrograma(id: string, cambios: Record<string, unknown>) {
  return fetch(`/api/admin/grupos/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cambios) });
}

function Bloque({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="card mt-6 p-5">
      <h2 className="mb-3 text-lg font-medium">{titulo}</h2>
      {children}
    </section>
  );
}

function DatosPrograma({ p, id, recargar }: { p: Datos["programa"]; id: string; recargar: () => Promise<void> }) {
  const [f, setF] = useState(() => ({
    nombre: String(p.nombre ?? ""), colegio: String(p.colegio ?? ""), destino: String(p.destino ?? ""), fecha_inicio: dia(p.fecha_inicio as string), fecha_fin: dia(p.fecha_fin as string),
    cierre_altas: dia(p.cierre_altas as string), descripcion: String(p.descripcion ?? ""), recomendaciones: String(p.recomendaciones ?? ""), alojamiento: String(p.alojamiento ?? ""),
    info_publicada: !!p.info_publicada, landing_publica: !!p.landing_publica, estado: String(p.estado), id_zoho: String(p.id_zoho ?? ""),
  }));
  const [ok, setOk] = useState(false);
  const campo = (k: keyof typeof f, label: string, tipo = "text") => (
    <label className="block">
      <span className="text-xs text-ink-soft">{label}</span>
      {tipo === "area" ? (
        <textarea value={String(f[k])} onChange={(e) => setF({ ...f, [k]: e.target.value })} rows={3} className="mt-1 w-full rounded-xl border border-[var(--color-line)] bg-white p-2" />
      ) : (
        <input type={tipo} value={String(f[k])} onChange={(e) => setF({ ...f, [k]: e.target.value })} className="mt-1 w-full rounded-xl border border-[var(--color-line)] bg-white p-2" />
      )}
    </label>
  );
  return (
    <Bloque titulo="Datos del programa">
      <div className="grid gap-2 text-sm sm:grid-cols-3">
        {campo("nombre", "Nombre")}
        {campo("colegio", "Colegio")}
        {campo("destino", "Destino")}
        {campo("fecha_inicio", "Inicio", "date")}
        {campo("fecha_fin", "Fin", "date")}
        {campo("cierre_altas", "Cierre de altas y bajas", "date")}
      </div>
      <div className="mt-2 grid gap-2 text-sm sm:grid-cols-3">
        {campo("descripcion", "Descripción (pública)", "area")}
        {campo("recomendaciones", "Recomendaciones (públicas)", "area")}
        {campo("alojamiento", "Alojamiento y transporte (zona privada)", "area")}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={f.landing_publica} onChange={(e) => setF({ ...f, landing_publica: e.target.checked })} /> Landing pública visible
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={f.info_publicada} onChange={(e) => setF({ ...f, info_publicada: e.target.checked })} /> Alojamiento visible en la zona privada
        </label>
        <label className="flex items-center gap-2">
          Estado
          <select value={f.estado} onChange={(e) => setF({ ...f, estado: e.target.value })} className="rounded-lg border border-[var(--color-line)] bg-white p-1">
            {["borrador", "abierto", "cerrado", "archivado"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2" title="ID del presupuesto de grupo en Zoho (el número largo del registro o su «ID presupuesto»)">
          Presupuesto de Zoho
          <input value={f.id_zoho} onChange={(e) => setF({ ...f, id_zoho: e.target.value })} className="w-40 rounded-lg border border-[var(--color-line)] bg-white p-1" />
        </label>
        <button
          className="btn btn-primary text-sm"
          onClick={async () => {
            const r = await guardarPrograma(id, f);
            setOk(r.ok);
            await recargar();
          }}
        >
          Guardar
        </button>
        {ok && <span className="text-xs text-ink-soft">Guardado.</span>}
      </div>
    </Bloque>
  );
}

function Personas({ d, accion }: { d: Datos; accion: (c: Record<string, unknown>) => Promise<boolean> }) {
  const [f, setF] = useState({ rol: "profesor", nombre: "", email: "" });
  const [c, setC] = useState({ rol: "profesor", nombre: "", email: "", password: "" });
  const activas = d.personas.filter((x) => x.activo);
  return (
    <Bloque titulo="Personas y enlaces">
      <p className="text-sm font-semibold">Profesor o directivo con cuenta</p>
      <p className="mb-2 text-xs text-ink-soft">Entra en /acceder con su email y esta contraseña provisional (mínimo 10 caracteres), que luego cambia en su panel. Si ya tiene cuenta del gestor, se le añade este viaje y sigue con su contraseña.</p>
      <form
        className="mb-6 flex flex-wrap gap-2 text-sm"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await accion({ accion: "cuenta", ...c })) setC({ ...c, nombre: "", email: "", password: "" });
        }}
      >
        <select value={c.rol} onChange={(e) => setC({ ...c, rol: e.target.value })} className="rounded-xl border border-[var(--color-line)] bg-white p-2">
          <option value="profesor">Profesor responsable</option>
          <option value="directivo">Equipo directivo</option>
        </select>
        <input required value={c.nombre} onChange={(e) => setC({ ...c, nombre: e.target.value })} placeholder="Nombre" className="min-w-[10rem] flex-1 rounded-xl border border-[var(--color-line)] bg-white p-2" />
        <input required type="email" value={c.email} onChange={(e) => setC({ ...c, email: e.target.value })} placeholder="Email" className="min-w-[10rem] flex-1 rounded-xl border border-[var(--color-line)] bg-white p-2" />
        <input type="password" autoComplete="new-password" value={c.password} onChange={(e) => setC({ ...c, password: e.target.value })} placeholder="Contraseña provisional" className="min-w-[10rem] flex-1 rounded-xl border border-[var(--color-line)] bg-white p-2" />
        <button className="btn btn-primary text-sm">Crear cuenta</button>
      </form>
      <p className="text-sm font-semibold">Con enlace personal (sin cuenta)</p>
      <div className="flex flex-wrap gap-2 text-sm">
        <select value={f.rol} onChange={(e) => setF({ ...f, rol: e.target.value })} className="rounded-xl border border-[var(--color-line)] bg-white p-2">
          <option value="profesor">Profesor responsable</option>
          <option value="directivo">Equipo directivo</option>
          <option value="participante">Participante adulto</option>
        </select>
        <input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} placeholder="Nombre" className="min-w-[10rem] flex-1 rounded-xl border border-[var(--color-line)] bg-white p-2" />
        <input value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="Email (opcional)" className="min-w-[10rem] flex-1 rounded-xl border border-[var(--color-line)] bg-white p-2" />
        <button className="btn btn-primary text-sm" disabled={!f.nombre.trim()} onClick={async () => (await accion({ accion: "persona", ...f })) && setF({ ...f, nombre: "", email: "" })}>
          Añadir
        </button>
      </div>
      <ul className="mt-4 divide-y divide-[var(--color-line)] text-sm">
        {activas.map((x) => (
          <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span>
              <b>{x.nombre}</b> <span className="text-xs text-ink-soft">· {x.rol}{x.email ? ` · ${x.email}` : ""}{x.con_cuenta ? " · con cuenta" : x.ultimo_acceso ? ` · último acceso ${dia(x.ultimo_acceso)}` : " · sin entrar"}{x.id_zoho ? " · en Zoho" : ""}</span>
            </span>
            <span className="flex gap-2">
              <button className="text-xs underline" onClick={() => accion({ accion: "enlace", persona: x.id })}>Nuevo enlace</button>
              <button className="text-xs text-ink-soft underline" onClick={async () => confirm(`¿Dar de baja a ${x.nombre}?`) && (await accion({ accion: "baja", persona: x.id }))}>Baja</button>
            </span>
          </li>
        ))}
      </ul>
    </Bloque>
  );
}

function AltaMasiva({ accion }: { accion: (c: Record<string, unknown>) => Promise<boolean> }) {
  const [texto, setTexto] = useState("");
  return (
    <Bloque titulo="Alta de participantes">
      <p className="text-xs text-ink-soft">
        Una línea por participante: <code>Nombre Apellidos; email; menor</code>. El email es opcional; en «menor» pon «sí» y se crea también el acceso de su familia.
      </p>
      <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={6} placeholder={"Ana García; ana@ejemplo.com; sí\nLuis Pérez; ; sí"} className="mt-2 w-full rounded-xl border border-[var(--color-line)] bg-white p-2 text-sm" />
      <button className="btn btn-primary mt-2 text-sm" disabled={!texto.trim()} onClick={async () => (await accion({ accion: "alta_masiva", texto })) && setTexto("")}>
        Dar de alta y generar enlaces
      </button>
    </Bloque>
  );
}

function RevisarDoc({ doc, nombre, requisito, accion }: { doc: Datos["documentos"][number]; nombre: string; requisito: string; accion: (c: Record<string, unknown>) => Promise<boolean> }) {
  const [nota, setNota] = useState("");
  return (
    <li className="flex flex-wrap items-center gap-2 py-2">
      <span className="min-w-0 flex-1">
        <b>{nombre}</b> · {requisito} ·{" "}
        <a href={`/api/grupos/documento/${doc.id}`} target="_blank" rel="noopener" className="underline">
          {doc.nombre_original}
        </a>
      </span>
      <input value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Motivo si lo rechazas" className="w-56 rounded-lg border border-[var(--color-line)] bg-white p-1 text-xs" />
      <button className="chip cursor-pointer" onClick={() => accion({ accion: "documento", documento: doc.id, estado: "validado" })}>Validar</button>
      <button className="chip cursor-pointer" onClick={() => accion({ accion: "documento", documento: doc.id, estado: "rechazado", nota })}>Rechazar</button>
    </li>
  );
}

function PagoManual({ d, accion }: { d: Datos; accion: (c: Record<string, unknown>) => Promise<boolean> }) {
  const [f, setF] = useState({ participante: "", plazo: "", importe: "", nota: "" });
  if (!d.plazos.length || !d.estado.length) return null;
  return (
    <div className="mt-4 rounded-xl bg-[var(--color-bone)] p-3 text-sm">
      <p className="mb-2 text-xs text-ink-soft">Apuntar un cobro hecho fuera de la web (transferencia, Flywire…):</p>
      <div className="flex flex-wrap gap-2">
        <select value={f.participante} onChange={(e) => setF({ ...f, participante: e.target.value })} className="rounded-lg border border-[var(--color-line)] bg-white p-1">
          <option value="">Participante</option>
          {d.estado.map((e) => (
            <option key={e.id} value={e.id}>{e.nombre}</option>
          ))}
        </select>
        <select
          value={f.plazo}
          onChange={(e) => setF({ ...f, plazo: e.target.value, importe: d.plazos.find((x) => String(x.id) === e.target.value)?.importe ?? "" })}
          className="rounded-lg border border-[var(--color-line)] bg-white p-1"
        >
          <option value="">Plazo</option>
          {d.plazos.map((x) => (
            <option key={x.id} value={x.id}>{x.concepto}</option>
          ))}
        </select>
        <input value={f.importe} onChange={(e) => setF({ ...f, importe: e.target.value })} placeholder="Importe" className="w-24 rounded-lg border border-[var(--color-line)] bg-white p-1" />
        <input value={f.nota} onChange={(e) => setF({ ...f, nota: e.target.value })} placeholder="Nota" className="w-48 rounded-lg border border-[var(--color-line)] bg-white p-1" />
        <button
          className="btn btn-ghost !py-1 text-xs"
          disabled={!f.participante || !f.plazo || !(Number(f.importe) > 0)}
          onClick={async () => (await accion({ accion: "pago_manual", ...f })) && setF({ participante: "", plazo: "", importe: "", nota: "" })}
        >
          Apuntar cobro
        </button>
      </div>
    </div>
  );
}

type CampoDef = { k: string; label: string; tipo?: "text" | "date" | "number" | "checkbox" | "select"; opciones?: string[] };
function Lista({ titulo, items, borrar, campos, anadir }: { titulo: string; items: { id: number; texto: string }[]; borrar: (id: number) => void; campos: CampoDef[]; anadir: (v: Record<string, unknown>) => Promise<boolean> }) {
  const inicial = () => Object.fromEntries(campos.map((c) => [c.k, c.tipo === "checkbox" ? true : c.tipo === "select" ? c.opciones![0] : ""]));
  const [v, setV] = useState<Record<string, string | boolean>>(inicial);
  return (
    <Bloque titulo={titulo}>
      <ul className="divide-y divide-[var(--color-line)] text-sm">
        {items.map((x) => (
          <li key={x.id} className="flex items-center justify-between gap-2 py-1.5">
            <span className="min-w-0">{x.texto}</span>
            <button className="text-xs text-ink-soft underline" onClick={() => confirm("¿Borrar?") && borrar(x.id)}>Borrar</button>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap items-end gap-2 text-sm">
        {campos.map((c) =>
          c.tipo === "checkbox" ? (
            <label key={c.k} className="flex items-center gap-1 text-xs">
              <input type="checkbox" checked={!!v[c.k]} onChange={(e) => setV({ ...v, [c.k]: e.target.checked })} /> {c.label}
            </label>
          ) : c.tipo === "select" ? (
            <select key={c.k} value={String(v[c.k])} onChange={(e) => setV({ ...v, [c.k]: e.target.value })} className="rounded-lg border border-[var(--color-line)] bg-white p-1.5">
              {c.opciones!.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          ) : (
            <input key={c.k} type={c.tipo ?? "text"} value={String(v[c.k])} onChange={(e) => setV({ ...v, [c.k]: e.target.value })} placeholder={c.label} title={c.label} className="min-w-[8rem] flex-1 rounded-lg border border-[var(--color-line)] bg-white p-1.5" />
          )
        )}
        <button className="btn btn-ghost !py-1 text-xs" onClick={async () => (await anadir(v)) && setV(inicial())}>
          Añadir
        </button>
      </div>
    </Bloque>
  );
}

/** Enlace completo (con el dominio de esta web) y botón para copiarlo. */
function EnlaceCopiable({ texto, ruta }: { texto: string; ruta: string }) {
  const [copiado, setCopiado] = useState(false);
  const url = useDelNavegador(() => window.location.origin, "") + ruta;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      {texto && <span className="text-ink-soft">{texto}:</span>}
      <code className="break-all rounded bg-[var(--color-bone)] px-2 py-0.5">{url}</code>
      <button
        type="button"
        className="text-xs underline"
        onClick={() => void navigator.clipboard.writeText(url).then(() => setCopiado(true), () => {})}
      >
        {copiado ? "Copiado" : "Copiar"}
      </button>
    </div>
  );
}
