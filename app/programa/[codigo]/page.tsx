"use client";

// Gestor de grupos — landing pública de un programa: lo general del viaje, sin datos personales.
// Alojamiento y agenda van en la zona privada (/grupos), a la que se entra con el enlace personal.
import { use, useEffect, useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { useI18n } from "@/lib/i18n";
import { tg, fechaCorta } from "@/lib/grupos/textos";

type Prog = { nombre: string; colegio: string; destino: string; fecha_inicio: string | null; fecha_fin: string | null; descripcion: string | null; recomendaciones: string | null };

export default function ProgramaPage({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = use(params);
  const { lang } = useI18n();
  const [p, setP] = useState<Prog | null | false>(null);

  useEffect(() => {
    fetch(`/api/grupos/publico/${encodeURIComponent(codigo)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => setP(j?.programa ?? false))
      .catch(() => setP(false));
  }, [codigo]);

  return (
    <div>
      <SiteHeader />
      <div className="container-cve max-w-3xl py-10">
        {p === false ? (
          <div className="card p-6 text-sm">{lang === "es" ? "Este programa no está publicado." : "This programme is not published."}</div>
        ) : !p ? null : (
          <>
            <p className="eyebrow text-brand">{p.colegio}</p>
            <h1 className="display-lg mt-1">{p.nombre}</h1>
            <dl className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="card p-4">
                <dt className="text-xs text-ink-soft">{tg(lang, "destino")}</dt>
                <dd className="mt-1 font-medium">{p.destino}</dd>
              </div>
              {p.fecha_inicio && (
                <div className="card p-4">
                  <dt className="text-xs text-ink-soft">{tg(lang, "fechas")}</dt>
                  <dd className="mt-1 font-medium">
                    {fechaCorta(lang, p.fecha_inicio)} – {fechaCorta(lang, p.fecha_fin)}
                  </dd>
                </div>
              )}
            </dl>
            {p.descripcion && (
              <section className="mt-6">
                <h2 className="mb-2 text-lg font-medium">{tg(lang, "programa")}</h2>
                <p className="whitespace-pre-wrap text-ink">{p.descripcion}</p>
              </section>
            )}
            {p.recomendaciones && (
              <section className="mt-6">
                <h2 className="mb-2 text-lg font-medium">{tg(lang, "recomendaciones")}</h2>
                <p className="whitespace-pre-wrap text-ink">{p.recomendaciones}</p>
              </section>
            )}
            <div className="card mt-8 p-5 text-sm">
              <p>{tg(lang, "sin_enlace")}</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
