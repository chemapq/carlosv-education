"use client";

import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { useI18n } from "@/lib/i18n";

type ML = { es: string; en: string };
const WHATSAPP = "34639282140";

// Contenido informativo sobre certificación de nivel de español (DELE/CCSE).
// Descripciones en es/en con fallback; el chrome está en los 13 idiomas.
const LEAD: ML = {
  es: "Los diplomas DELE son títulos oficiales del grado de dominio del español expedidos en nombre del Ministerio de Educación de España. Tienen validez oficial, vigencia indefinida y reconocimiento internacional.",
  en: "The DELE diplomas are official qualifications certifying your command of Spanish, issued on behalf of Spain's Ministry of Education. They carry official validity, lifetime duration and international recognition.",
};
const BADGES: ML[] = [
  { es: "Validez oficial", en: "Official validity" },
  { es: "Vigencia indefinida", en: "Lifetime validity" },
  { es: "Reconocimiento internacional", en: "International recognition" },
];
const LEVELS: { code: string; name: ML; desc: ML }[] = [
  { code: "A1", name: { es: "Acceso", en: "Breakthrough" }, desc: { es: "Comprende y usa expresiones cotidianas y frases muy sencillas.", en: "Understands and uses everyday expressions and very basic phrases." } },
  { code: "A2", name: { es: "Plataforma", en: "Waystage" }, desc: { es: "Se comunica en tareas simples sobre temas cotidianos. Nivel exigido para la nacionalidad española.", en: "Communicates in simple tasks on everyday topics. Level required for Spanish citizenship." } },
  { code: "B1", name: { es: "Umbral", en: "Threshold" }, desc: { es: "Se desenvuelve en la mayoría de situaciones de viaje y describe experiencias.", en: "Copes with most travel situations and describes experiences." } },
  { code: "B2", name: { es: "Avanzado", en: "Vantage" }, desc: { es: "Interactúa con fluidez y naturalidad; comprende textos complejos.", en: "Interacts fluently and naturally; understands complex texts." } },
  { code: "C1", name: { es: "Dominio operativo eficaz", en: "Effective operational proficiency" }, desc: { es: "Se expresa con fluidez sin esfuerzo aparente; uso flexible del idioma. Requerido para plazas sanitarias MIR/FIR.", en: "Expresses ideas fluently and spontaneously; flexible language use. Required for medical MIR/FIR positions." } },
  { code: "C2", name: { es: "Maestría", en: "Mastery" }, desc: { es: "Comprende con facilidad prácticamente todo y capta matices sutiles. El C2 exime de la prueba lingüística en la homologación de títulos.", en: "Understands virtually everything with ease and grasps subtle nuances. C2 exempts you from the language test when recognising foreign degrees." } },
];
const PRUEBAS: { icon: string; label: ML }[] = [
  { icon: "📖", label: { es: "Comprensión de lectura", en: "Reading comprehension" } },
  { icon: "🎧", label: { es: "Comprensión auditiva", en: "Listening comprehension" } },
  { icon: "✍️", label: { es: "Expresión e interacción escritas", en: "Written expression and interaction" } },
  { icon: "🗣️", label: { es: "Expresión e interacción orales", en: "Oral expression and interaction" } },
];
const USES: { icon: string; text: ML }[] = [
  { icon: "🛂", text: { es: "Nacionalidad española: DELE A2 o superior (Ministerio de Justicia).", en: "Spanish citizenship: DELE A2 or higher (Ministry of Justice)." } },
  { icon: "🎓", text: { es: "Acceso y admisión a la universidad española.", en: "Access and admission to Spanish universities." } },
  { icon: "⚕️", text: { es: "Sanidad: DELE C1/C2 para plazas MIR/FIR.", en: "Healthcare: DELE C1/C2 for MIR/FIR positions." } },
  { icon: "⚖️", text: { es: "Homologación de títulos: el C2 exime de la prueba de competencia lingüística.", en: "Degree recognition: C2 exempts you from the language competency test." } },
  { icon: "💼", text: { es: "Empleo: acredita tu nivel ante empresas e instituciones.", en: "Employment: proves your level to companies and institutions." } },
];
const STEPS: { icon: string; title: ML; desc: ML }[] = [
  { icon: "📝", title: { es: "1. Evalúa tu nivel", en: "1. Assess your level" }, desc: { es: "Haz nuestra evaluación en modo certificación y conoce tu nivel MCER de partida.", en: "Take our assessment in certification mode and find your starting CEFR level." } },
  { icon: "📚", title: { es: "2. Prepárate", en: "2. Prepare" }, desc: { es: "Curso de preparación DELE por niveles, con profesores nativos y las cuatro pruebas.", en: "DELE preparation course by level, with native teachers and all four exam parts." } },
  { icon: "🏅", title: { es: "3. Examínate y acredita", en: "3. Take the exam & get accredited" }, desc: { es: "Preséntate al examen oficial en un centro acreditado y obtén tu diploma.", en: "Sit the official exam at an accredited centre and get your diploma." } },
];

export default function AcreditacionPage() {
  const { t, lang, dir } = useI18n();
  const L2 = (m: ML) => (m as Record<string, string>)[lang] ?? m.es;
  const waHref = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(
    "Hola, quiero información para preparar y acreditar mi nivel de español (DELE) con Carlos V Education."
  )}`;

  return (
    <div dir={dir}>
      <SiteHeader />

      {/* HERO */}
      <section className="border-b border-[var(--color-line)] bg-[var(--color-bone)]">
        <div className="container-cve grid gap-8 py-14 md:grid-cols-[1.3fr_.7fr] md:py-20">
          <div>
            <span className="eyebrow text-brand">{t("acred.eyebrow")}</span>
            <h1 className="display-xl mt-3">{t("acred.title")}</h1>
            <p className="mt-5 max-w-2xl text-lg text-ink-soft">{L2(LEAD)}</p>
            <div className="mt-6 flex flex-wrap gap-2">
              {BADGES.map((b, i) => (
                <span key={i} className="chip !border-brand !normal-case !tracking-normal text-brand">
                  ✓ {L2(b)}
                </span>
              ))}
            </div>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/evaluacion" className="btn btn-primary text-base">
                {t("acred.evalBtn")} →
              </Link>
              <a href={waHref} target="_blank" rel="noopener" className="btn btn-ghost text-base">
                {t("acred.prepBtn")}
              </a>
            </div>
          </div>
          <div className="flex items-center justify-center">
          </div>
        </div>
      </section>

      {/* NIVELES */}
      <section className="container-cve py-14 md:py-18">
        <h2 className="display-lg">{t("acred.levelsTitle")}</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {LEVELS.map((lv) => (
            <div key={lv.code} className="card p-6">
              <div className="flex items-baseline gap-3">
                <span className="font-display text-3xl text-brand">{lv.code}</span>
                <span className="text-sm font-medium">{L2(lv.name)}</span>
              </div>
              <p className="mt-3 text-sm text-ink-soft">{L2(lv.desc)}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ESTRUCTURA DEL EXAMEN */}
      <section className="bg-[var(--color-bone)] py-14 md:py-18">
        <div className="container-cve">
          <h2 className="display-lg">{t("acred.examTitle")}</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PRUEBAS.map((p, i) => (
              <div key={i} className="card flex flex-col gap-3 p-6">
                <span className="text-3xl">{p.icon}</span>
                <span className="font-medium">{L2(p.label)}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PARA QUÉ SIRVE */}
      <section className="container-cve py-14 md:py-18">
        <h2 className="display-lg">{t("acred.usesTitle")}</h2>
        <div className="mt-8 grid gap-3 md:grid-cols-2">
          {USES.map((u, i) => (
            <div key={i} className="flex items-start gap-3 rounded-2xl border border-[var(--color-line)] bg-white p-4">
              <span className="text-2xl">{u.icon}</span>
              <span className="text-sm text-ink">{L2(u.text)}</span>
            </div>
          ))}
        </div>
      </section>

      {/* CÓMO TE ACREDITAS */}
      <section className="bg-[var(--color-bone)] py-14 md:py-20">
        <div className="container-cve">
          <h2 className="display-lg">{t("acred.howTitle")}</h2>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <div key={i} className="card p-7">
                <span className="text-3xl">{s.icon}</span>
                <h3 className="mt-4 text-lg font-medium">{L2(s.title)}</h3>
                <p className="mt-2 text-sm text-ink-soft">{L2(s.desc)}</p>
              </div>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/evaluacion" className="btn btn-primary">
              {t("acred.evalBtn")} →
            </Link>
            <a href={waHref} target="_blank" rel="noopener" className="btn btn-dark">
              {t("acred.prepBtn")}
            </a>
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
