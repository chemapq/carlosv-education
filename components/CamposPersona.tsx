"use client";

import { useMemo } from "react";
import { useI18n } from "@/lib/i18n";
import { paises, SEXOS } from "@/lib/paises";
import { useDelNavegador } from "@/lib/navegador";

const CLASE = "w-full rounded-xl border border-[var(--color-line)] bg-white px-3 py-2 outline-none focus:border-brand";

/** Desplegable de países: guarda el nombre en español y lo muestra en el idioma de la página. */
export function SelectPais({ value, onChange, label, className = CLASE }: { value: string; onChange: (v: string) => void; label: string; className?: string }) {
  const { lang } = useI18n();
  // Los nombres y el orden de los países dependen de los datos de idioma de cada entorno (Node no da los mismos que el
  // navegador, p. ej. «RAE de Hong Kong (China)» frente a «Hong Kong»): la lista se pinta solo en el navegador, que es
  // de donde sale el valor que se guarda. Así el HTML del servidor coincide al hidratar (error #418 de React).
  const enNavegador = useDelNavegador(() => true, false);
  const lista = useMemo(() => (enNavegador ? paises(lang) : []), [enNavegador, lang]);
  return (
    <select required aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={className}>
      <option value="">{label}</option>
      {lista.map((p) => (
        <option key={p.valor} value={p.valor}>
          {p.etiqueta}
        </option>
      ))}
    </select>
  );
}

export function SelectSexo({ value, onChange, label, className = CLASE }: { value: string; onChange: (v: string) => void; label: string; className?: string }) {
  const { t } = useI18n();
  return (
    <select required aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={className}>
      <option value="">{label}</option>
      {SEXOS.map((s) => (
        <option key={s} value={s}>
          {t(`sex.${s}`)}
        </option>
      ))}
    </select>
  );
}
