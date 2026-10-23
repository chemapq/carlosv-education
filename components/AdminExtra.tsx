"use client";

// Paneles internos de /admin (personal de Carlos V, en español): QR para el aula e incidencias de soporte.
import { useEffect, useState } from "react";
import QRCode from "qrcode";

// QR con utm_* para hacer el test en el aula (informe del 23/10, 2.1.E). El origen llega a Zoho en `origen`.
export function QrPanel() {
  const [aula, setAula] = useState("");
  const [qr, setQr] = useState({ url: "", png: "" });
  const slug = aula.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const url = slug ? `${window.location.origin}/test-adaptativo?utm_source=qr&utm_medium=aula&utm_campaign=${slug}` : "";
  useEffect(() => {
    if (url) QRCode.toDataURL(url, { width: 512, margin: 2 }).then((png) => setQr({ url, png })).catch(() => {});
  }, [url]);
  const png = qr.url === url ? qr.png : "";
  return (
    <div className="card p-6">
      <h2 className="text-lg font-medium">QR para hacer el test en el aula</h2>
      <p className="mt-1 text-sm text-ink-soft">Escribe el aula o la campaña. Quien entre con este QR queda marcado con ese origen en Zoho.</p>
      <input value={aula} onChange={(e) => setAula(e.target.value)} placeholder="Ej.: Aula 3 Salamanca" aria-label="Aula o campaña" className="mt-4 w-full rounded-xl border border-[var(--color-line)] bg-white px-3 py-2 outline-none focus:border-brand" />
      {url && (
        <div className="mt-5 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- data: URL generado en el navegador */}
          {png && <img src={png} alt={`QR de ${aula}`} width={192} height={192} className="rounded-xl border border-[var(--color-line)]" />}
          <div className="min-w-0 text-sm">
            <p className="break-all text-ink-soft">{url}</p>
            {png && <a href={png} download={`qr-${slug}.png`} className="btn btn-primary mt-3 inline-flex">Descargar PNG</a>}
          </div>
        </div>
      )}
    </div>
  );
}

type Incidencia = { id: number; email: string | null; id_zoho: string | null; mensaje: string; pagina: string | null; navegador: string | null; created_at: string };
export function SoportePanel() {
  const [items, setItems] = useState<Incidencia[] | null>(null);
  useEffect(() => {
    fetch("/api/admin/soporte").then((r) => r.json()).then((d) => setItems(d.incidencias ?? [])).catch(() => setItems([]));
  }, []);
  if (!items) return <p className="text-sm text-ink-soft">Cargando…</p>;
  if (!items.length) return <p className="card p-6 text-sm text-ink-soft">No hay incidencias.</p>;
  return (
    <div className="card divide-y divide-[var(--color-line)]">
      {items.map((x) => (
        <div key={x.id} className="p-5 text-sm">
          <div className="flex flex-wrap justify-between gap-2 text-xs text-ink-soft">
            <span>{new Date(x.created_at).toLocaleString("es-ES")} · {x.pagina}</span>
            <span>{x.email || (x.id_zoho ? `ID Zoho ${x.id_zoho}` : "sin email")}</span>
          </div>
          <p className="mt-2 whitespace-pre-wrap">{x.mensaje}</p>
          <p className="mt-1 truncate text-xs text-ink-soft" title={x.navegador ?? ""}>{x.navegador}</p>
        </div>
      ))}
    </div>
  );
}
