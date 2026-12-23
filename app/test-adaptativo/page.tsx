"use client";

// ============================================================
// Test de nivel por fases (correo de Carlos V, 26/10): gramática progresiva, comprensión lectora y
// auditiva por bloques (2 de 3 para pasar) y nivel provisional. Motor en lib/testEscalonado.
// La ruta sigue siendo /test-adaptativo: es la que enlaza Zoho. Localizado a 13 idiomas (lib/adaptiveI18n).
// ============================================================

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { Lion } from "@/components/Logo";
import { useI18n } from "@/lib/i18n";
import { SelectPais, SelectSexo } from "@/components/CamposPersona";
import { esMenor } from "@/lib/edad";
import { telefonoInternacional } from "@/lib/telefono";
import { useAuth } from "@/lib/useAuth";
import { useTTS } from "@/lib/speech";
import { alternarLectura, SelectorVoz } from "@/components/test/VoiceControls";
import { tr } from "@/lib/adaptiveI18n";
import { iniciar, actual, responder, terminado, nivelProvisional, resumen, tramoDePaso, NIVELES, PARTES, type Estado } from "@/lib/testEscalonado";
import type { CVItem } from "@/lib/bancoCV";
import { grupoGuardado, guardarGrupo, guardarAgencia } from "@/lib/viaGrupo";

type Phase = "perfil" | "run" | "result";

// Objetivo declarado → pondera destrezas (los id coinciden con PRIORITY del motor
// y con las claves obj_<id> del diccionario).
const OBJECTIVES: { id: string; icon: string }[] = [
  { id: "turista", icon: "🧳" },
  { id: "vivir_trabajar", icon: "🏙️" },
  { id: "negocios", icon: "💼" },
  { id: "nacionalidad", icon: "🛂" },
  { id: "pce", icon: "🎓" },
  { id: "cert_prof", icon: "📜" },
  { id: "cultura", icon: "🎭" },
];


export default function TestAdaptativoPage() {
  const { user } = useAuth();
  const { lang, dir, t } = useI18n();
  // Acta 20/10. Entrada A: llega desde Zoho con ?id=<ID de su ficha> → no se le piden datos.
  // Entrada B: llega navegando → nombre, apellidos, email, teléfono, país, fecha de nacimiento y grupo/agencia, todo obligatorio.
  const [idZoho, setIdZoho] = useState<string | null>(null);
  // Origen del test (QR en el aula, campaña…): utm_* del enlace, acompaña al resultado hasta Zoho.
  const utm = useRef<Record<string, string>>({});
  useEffect(() => {
    const qs = new URLSearchParams(window.location.search);
    for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_content"]) {
      const v = qs.get(k);
      if (v) utm.current[k] = v.slice(0, 80);
    }
    const id = qs.get("id");
    const valido = id && /^[A-Za-z0-9_.-]{1,64}$/.test(id) ? id : null;
    try {
      if (valido) localStorage.setItem("cve_zoho_id", valido);
      else localStorage.removeItem("cve_zoho_id"); // la fase 2 solo lo usa si este intento vino del enlace
    } catch {}
    queueMicrotask(() => setIdZoho(valido));
    // Enlace del grupo (?grupo=<código del programa o ID del presupuesto>): si el grupo existe, ya no se pregunta
    // si viene con un grupo. Se recuerda en el navegador: si vuelve al test sin el enlace, sigue en su grupo.
    // Enlace roto (o de un grupo archivado) y ya tenía uno guardado: sigue con el guardado (16/12/2026).
    if (!valido) {
      const candidatos = [...new Set([qs.get("grupo"), grupoGuardado()])].filter((g): g is string => !!g && /^[a-z0-9-]{3,60}$/.test(g));
      (async () => {
        for (const g of candidatos) {
          const r = await fetch(`/api/grupos/enlace/${encodeURIComponent(g)}`).catch(() => null);
          if (!r) return; // sin red: no se toca lo guardado
          const j = r.ok ? await r.json().catch(() => null) : null;
          if (j?.grupo) {
            guardarGrupo(g);
            setGrupo(j.grupo);
            setFromAgency(true);
            return;
          }
          if (r.status === 404 && g === grupoGuardado()) guardarGrupo(null); // el guardado ya no existe o se archivó
          if (r.status !== 404) return; // error del servidor: no se descarta nada
        }
      })();
    }
  }, []);
  const [grupo, setGrupo] = useState<{ codigo: string; nombre: string; colegio: string } | null>(null);
  const [person, setPerson] = useState({ name: "", lastName: "", email: "", phone: "", country: "", originCountry: "", sex: "", birthDate: "" });
  const [fromAgency, setFromAgency] = useState<boolean | null>(null);
  const [groupReason, setGroupReason] = useState("");
  const [consent, setConsent] = useState(false);
  // Informe del 23/10: ¿llegada prevista a España? y, si sí, la fecha estimada (planificar grupos presenciales).
  const [llegada, setLlegada] = useState<boolean | null>(null);
  const [fechaLlegada, setFechaLlegada] = useState("");
  // Consentimiento de voz e IA, obligatorio para todos antes de empezar (informe 23/10, 2.4.A).
  const [consentVoz, setConsentVoz] = useState(false);
  // Menor de 14 por libre. Con el enlace de su grupo sigue el camino normal: el colegio tiene el consentimiento (23/12/2026).
  const menor = esMenor(person.birthDate) && !grupo;
  const telefonoOk = !!telefonoInternacional(person.phone, person.country);
  // Con el enlace de un grupo ya se sabe que viene con un grupo; si no, la pregunta (y el motivo si dice que sí).
  const agenciaOk = !!grupo || (fromAgency !== null && (!fromAgency || !!groupReason));
  // Menor de 14 sin enlace de su colegio (p. ej. en la feria): test sin datos personales ni grabación de voz;
  // el resultado solo se ve en pantalla. La expresión la hará con el enlace de su colegio o agencia.
  const [anonimoMenor, setAnonimoMenor] = useState(false);
  const datosOk =
    (["name", "lastName", "phone", "country", "originCountry", "sex", "birthDate"] as const).every((k) => person[k].trim()) &&
    telefonoOk &&
    /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(person.email.trim()) &&
    agenciaOk &&
    llegada !== null &&
    (!llegada || !!fechaLlegada) &&
    !menor &&
    consent;
  const anonOk = (menor && anonimoMenor) || ((!!user || !!idZoho || datosOk) && consentVoz);
  const llegadaDatos = { arrivalPlanned: llegada, arrivalDate: llegada ? fechaLlegada : undefined };
  const router = useRouter();

  const [phase, setPhase] = useState<Phase>("perfil");
  const [objective, setObjective] = useState<string>("");
  // Qué falta para empezar, en el orden de la pantalla: al pulsar el botón se marca en rojo y se lleva la vista al
  // primero, en vez de dejar el botón apagado sin decir por qué.
  const sinDatos = menor && anonimoMenor;
  const formulario = !user && !idZoho;
  const faltan = [
    !objective && "objetivo",
    ...(formulario
      ? [
          ...(["name", "lastName", "email", "phone", "country", "originCountry", "sex", "birthDate"] as const).filter((k) =>
            k === "email" ? !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(person.email.trim()) : k === "phone" ? !telefonoOk : !person[k].trim(),
          ),
          menor && !anonimoMenor && "menor",
          ...(sinDatos
            ? []
            : [
                !agenciaOk && "agencia",
                (llegada === null || (llegada && !fechaLlegada)) && "llegada",
                !consent && "consent",
              ]),
        ]
      : []),
    !sinDatos && !consentVoz && "voz",
  ].filter(Boolean) as string[];
  const [intentado, setIntentado] = useState(false);
  const marca = (k: string) => (intentado && faltan.includes(k) ? " rounded-xl outline outline-2 outline-offset-4 outline-red-600" : "");

  // El objetivo ya dado en la orientación (/empezar) no se vuelve a pedir: se preselecciona.
  useEffect(() => {
    const o = user?.profile?.objective || (typeof window !== "undefined" ? localStorage.getItem("cve_objective") : null);
    if (o && OBJECTIVES.some((x) => x.id === o)) queueMicrotask(() => setObjective((cur) => cur || o));
  }, [user]);

  const [state, setState] = useState<Estado | null>(null);
  const current = state ? actual(state) : null;
  const [chosen, setChosen] = useState<number | string | null>(null); // índice de la opción o texto de la abierta
  const [velocidad, setVelocidad] = useState(1); // comprensión auditiva: 0,85x – 1,1x (informe del 23/10)
  // Comprensión auditiva: no se puede responder sin haber puesto el audio (Carlos V, 23/12/2026). Se apunta por audio, no
  // por pregunta: el mismo sirve para todo un bloque.
  const [oidos, setOidos] = useState<string[]>([]);
  const idAudio = current?.audio ? (current.audio.src ?? current.audio.guion) : null;
  const faltaOir = !!idAudio && !oidos.includes(idAudio);
  const respondida = !faltaOir && chosen != null && (typeof chosen === "number" || chosen.trim() !== "");
  const [resultado, setResultado] = useState<{ nivel: string; partes: ReturnType<typeof resumen> } | null>(null);
  const loggedRef = useRef(false);

  async function start() {
    if (!objective || !anonOk) {
      setIntentado(true);
      document.getElementById(`campo-${faltan[0]}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    try {
      if (sinDatos) localStorage.setItem("cve_menor", "1");
      else localStorage.removeItem("cve_menor");
    } catch {}
    // La recomendación no vuelve a preguntar si viene con agencia o grupo (petición de Carlos V, 16/12).
    if (!user && !idZoho) guardarAgencia(grupo ? true : fromAgency);
    if (!user && !idZoho && !sinDatos) {
      fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...person, ...llegadaDatos, fromAgency, groupReason: fromAgency ? groupReason : undefined, grupo: grupo?.codigo, lang, stage: "start", utm: utm.current }),
      }).catch(() => {});
      // La fase 2 (expresión) guarda el nivel final con estos datos sin volver a pedirlos.
      try {
        localStorage.setItem("cve_person", JSON.stringify(person));
      } catch {}
    }
    // Preguntas de gramática aprobadas por Desarrollo Académico en la bandeja de revisión (/docente).
    const extra = await fetch("/api/banco")
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d) => d.items ?? [])
      .catch(() => []);
    loggedRef.current = false;
    setOidos([]);
    setState(iniciar(extra));
    setChosen(null);
    setPhase("run");
  }

  const submitRef = useRef(() => {});
  useEffect(() => {
    submitRef.current = submit;
  });
  function submit() {
    if (!respondida || chosen == null || !state) return;
    const s2 = responder(state, chosen);
    setState(s2);
    setChosen(null);
    if (terminado(s2)) {
      const nivel = nivelProvisional(s2);
      setResultado({ nivel, partes: resumen(s2) });
      logRun(s2, nivel);
      setPhase("result");
    }
  }

  function logRun(s: Estado, nivel: string) {
    if (loggedRef.current) return;
    loggedRef.current = true;
    const partes = resumen(s);
    try {
      localStorage.setItem("cve_adaptive_result", JSON.stringify({ global: nivel, partes, objective }));
      localStorage.setItem("cve_level", nivel); // nivel provisional: lo usan /recomendacion y la fase 2 (/produccion)
      localStorage.setItem("cve_objective", objective);
      localStorage.setItem("cve_consent_voz", new Date().toISOString());
      localStorage.setItem("cve_utm", JSON.stringify(utm.current));
    } catch {}
    const detalle = {
      objetivo: objective,
      modelo: "escalonado", // gramática progresiva + lectura y audición por bloques (26/10)
      consentimiento_voz: true,
      utm: Object.keys(utm.current).length ? utm.current : undefined,
      nivel_provisional: nivel,
      habilidades: partes,
      respuestas: s.respuestas,
    };
    // Sin sesión, el resultado va a Zoho por la API: por el ID de su ficha (entrada A) o como lead (entrada B).
    // Con sesión lo registra /api/adaptive-log en el perfil.
    if (!user && !(menor && anonimoMenor) && (idZoho || person.email.trim())) { // menor sin datos: nada sale de la pantalla
      fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          idZoho
            ? { idZoho, lang, stage: "result", level: nivel, tipo: "adaptativo", detalle }
            : { ...person, ...llegadaDatos, fromAgency, groupReason: fromAgency ? groupReason : undefined, grupo: grupo?.codigo, lang, stage: "result", level: nivel, tipo: "adaptativo", detalle, utm: utm.current }
        ),
      }).catch(() => {});
    }
    fetch("/api/adaptive-log", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: user?.email,
        idZoho,
        respuestas: s.respuestas,
        objective,
        global: nivel,
        skills: partes.map((x) => ({ skill: x.destreza, level: x.nivel, count: x.preguntas, correct: x.aciertos })),
      }),
    }).catch(() => {});
  }

  function goReco() {
    try {
      localStorage.setItem("cve_reco_level", resultado?.nivel ?? "");
    } catch {}
    router.push("/recomendacion");
  }

  // Avance aproximado dentro de la parte en curso (nivel o bloque); la barra va por destreza.
  const pasoPct = useMemo(() => {
    if (!state) return 0;
    const pasos = state.parte === "gramatica" ? NIVELES.length : 3;
    return Math.min(95, Math.round((state.paso / pasos) * 100));
  }, [state]);

  // Guion de la comprensión auditiva sin grabación de Carlos V: voz de Cristina (o la del navegador si no hay).
  const tts = useTTS();
  // Respuestas con el teclado: A, B, C… eligen opción; Intro pasa a la siguiente.
  useEffect(() => {
    if (phase !== "run" || !current) return;
    const n = current.accept ? 0 : (current.options ?? []).length;
    function tecla(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement).tagName;
      if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(tag)) return;
      const i = "abcdef".indexOf(e.key.toLowerCase());
      if (i > -1 && i < n) setChosen(i);
      else if (e.key === "Enter" && tag !== "BUTTON") submitRef.current();
    }
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [phase, current]);

  function speak(text: string) {
    tts.speak(text, "es-ES", 0.95 * velocidad);
  }

  return (
    <div dir={dir}>
      <SiteHeader />
      <div className={`container-cve py-8 md:py-12 ${phase === "perfil" ? "" : "max-w-3xl"}`}>
        {phase === "perfil" && (
          <div>
            <section className="grid items-center gap-8 md:grid-cols-[1.1fr_.9fr]">
              <div className="rise relative">
                <span className="eyebrow text-brand">{tr(lang, "title")}</span>
                <h1 className="display-xl mt-3">{tr(lang, "eyebrow")}</h1>
                <span className="trazo" aria-hidden />
                <p className="text-lg text-ink-soft">{tr(lang, "intro")}</p>
                <ol className="mt-6 grid gap-3 sm:grid-cols-3">
                  {PARTES.map((p, i) => (
                    <li key={p} className="border-t-[3px] border-brand pt-2 font-display text-2xl leading-none">
                      {i + 1} · {tr(lang, `skill_${p}`)}
                    </li>
                  ))}
                </ol>
              </div>
              {/* Ilustración de la marca, recortada para dejar fuera el texto del cartel. */}
              <div aria-hidden className="rise-2 hidden min-h-[440px] rounded-[1.6rem] bg-[url('/brand/hero-espanol.png')] bg-[length:178%_auto] bg-[position:right_62%] bg-no-repeat md:block" />
            </section>

            <div className="mx-auto mt-10 max-w-3xl">

            <div id="campo-objetivo" className={`card mt-7 p-6${marca("objetivo")}`}>
              <h2 className="text-lg font-medium">{tr(lang, "q1title")}</h2>
              <p className="mt-1 text-sm text-ink-soft">{tr(lang, "q1sub")}</p>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {OBJECTIVES.map((o) => (
                  <button
                    key={o.id}
                    onClick={() => setObjective(o.id)}
                    className={`flex items-center gap-3 rounded-xl border p-3 text-start transition ${
                      objective === o.id ? "border-brand bg-brand/5 text-brand" : "border-[var(--color-line)] hover:border-ink"
                    }`}
                  >
                    <span className="text-2xl">{o.icon}</span>
                    <span className="text-sm font-medium">{tr(lang, `obj_${o.id}`)}</span>
                  </button>
                ))}
              </div>
            </div>

            {!user && idZoho && <p className="card mt-5 p-5 text-sm text-ink-soft">{t("test.zohoLink")}</p>}

            {!user && !idZoho && (
              <div className="card mt-5 p-6">
                <h2 className="text-lg font-medium">{t("test.identify")}</h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {([
                    ["name", t("test.field.name"), "text", true],
                    ["lastName", t("test.field.lastName"), "text", true],
                    ["email", t("test.field.email"), "email", true],
                    ["phone", t("test.field.phone"), "tel", true],
                    ["country", t("test.field.country"), "pais", true],
                    ["originCountry", t("test.field.originCountry"), "pais", true],
                    ["sex", t("test.field.sex"), "sexo", true],
                    ["birthDate", t("test.field.birthDate"), "date", true],
                  ] as const).map(([k, label, type, req]) => (
                    <label key={k} id={`campo-${k}`} className={`text-sm${marca(k)}`}>
                      <span className="mb-1 block text-ink-soft">{req ? `${label} (${t("form.required")})` : label}</span>
                      {type === "pais" ? (
                        <SelectPais label={label} value={person[k]} onChange={(v) => setPerson((p) => ({ ...p, [k]: v }))} />
                      ) : type === "sexo" ? (
                        <SelectSexo label={label} value={person[k]} onChange={(v) => setPerson((p) => ({ ...p, [k]: v }))} />
                      ) : (
                        <input
                          type={type}
                          value={person[k]}
                          onChange={(e) => setPerson((p) => ({ ...p, [k]: e.target.value }))}
                          className="w-full rounded-xl border border-[var(--color-line)] bg-white px-3 py-2 outline-none focus:border-brand"
                        />
                      )}
                      {k === "phone" && person.phone.trim() && !telefonoOk && <span className="mt-1 block text-xs text-ink-soft">{t("form.phoneIntl")}</span>}
                    </label>
                  ))}
                </div>
                {menor && (
                  <div id="campo-menor" className={`mt-3 rounded-xl border border-brand bg-brand/5 p-3 text-sm text-brand${marca("menor")}`}>
                    <p>{t("form.minor14")}</p>
                    <label className="mt-2 flex items-start gap-2 text-ink">
                      <input type="checkbox" checked={anonimoMenor} onChange={(e) => setAnonimoMenor(e.target.checked)} className="mt-1 accent-[var(--color-brand)]" />
                      <span>{t("form.minorAnon")}</span>
                    </label>
                  </div>
                )}
                {grupo && (
                  <p className="mt-4 rounded-xl bg-brand/5 p-3 text-sm text-brand">
                    {/* Presupuesto sin empresa: la app toma el asunto como colegio y no se repite entre paréntesis. */}
                    {grupo.colegio.trim() === grupo.nombre.trim()
                      ? t("test.grupoLink").replace("{grupo}", grupo.nombre).replace(/\s*[(（]\{colegio\}[)）]/, "")
                      : t("test.grupoLink").replace("{grupo}", grupo.nombre).replace("{colegio}", grupo.colegio)}
                  </p>
                )}
                {!grupo && (
                <fieldset id="campo-agencia" className={`mt-4${marca("agencia")}`}>
                  <legend className="text-sm text-ink-soft">{`${t("reco.agencyQ")} (${t("form.required")})`}</legend>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {([[false, t("reco.agencyNo")], [true, t("reco.agencyYes")]] as const).map(([v, label]) => (
                      <button
                        key={String(v)}
                        type="button"
                        aria-pressed={fromAgency === v}
                        onClick={() => setFromAgency(v)}
                        className={`rounded-xl border px-4 py-2 text-sm transition ${fromAgency === v ? "border-brand bg-brand/5 text-brand" : "border-[var(--color-line)] hover:border-ink"}`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  {fromAgency && (
                    <select
                      value={groupReason}
                      onChange={(e) => setGroupReason(e.target.value)}
                      aria-label={t("reg.groupWhy")}
                      className="mt-3 w-full rounded-xl border border-[var(--color-line)] bg-white px-3 py-2 outline-none focus:border-brand"
                    >
                      <option value="">{t("reg.groupWhy")}</option>
                      {(["summer", "school", "uni", "erasmus", "other"] as const).map((k) => (
                        <option key={k} value={k}>{t(`reg.why.${k}`)}</option>
                      ))}
                    </select>
                  )}
                </fieldset>
                )}
                <fieldset id="campo-llegada" className={`mt-4${marca("llegada")}`}>
                  <legend className="text-sm text-ink-soft">{`${t("reg.arrivalQ")} (${t("form.required")})`}</legend>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {([[true, t("reg.yes")], [false, t("reg.no")]] as const).map(([v, label]) => (
                      <button
                        key={String(v)}
                        type="button"
                        aria-pressed={llegada === v}
                        onClick={() => setLlegada(v)}
                        className={`rounded-xl border px-4 py-2 text-sm transition ${llegada === v ? "border-brand bg-brand/5 text-brand" : "border-[var(--color-line)] hover:border-ink"}`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  {llegada && (
                    <label className="mt-3 block text-sm">
                      <span className="mb-1 block text-ink-soft">{`${t("reg.arrivalDate")} (${t("form.required")})`}</span>
                      <input
                        type="date"
                        value={fechaLlegada}
                        min={new Date().toISOString().slice(0, 10)}
                        onChange={(e) => setFechaLlegada(e.target.value)}
                        className="w-full rounded-xl border border-[var(--color-line)] bg-white px-3 py-2 outline-none focus:border-brand"
                      />
                    </label>
                  )}
                </fieldset>
                <label id="campo-consent" className={`mt-4 flex items-start gap-2.5 text-sm text-ink-soft${marca("consent")}`}>
                  <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 accent-[var(--color-brand)]" />
                  <span>
                    {t("auth.consent")}{" "}
                    <Link href="/privacidad" target="_blank" className="text-brand underline underline-offset-2">{t("auth.privacy")}</Link>
                  </span>
                </label>
              </div>
            )}

            {!(menor && anonimoMenor) && (
            <label id="campo-voz" className={`card mt-5 flex items-start gap-2.5 p-5 text-sm text-ink-soft${marca("voz")}`}>
              <input type="checkbox" checked={consentVoz} onChange={(e) => setConsentVoz(e.target.checked)} className="mt-1 accent-[var(--color-brand)]" />
              <span>
                {`${t("consent.voz")} (${t("form.required")})`}{" "}
                <Link href="/privacidad" target="_blank" className="text-brand underline underline-offset-2">{t("auth.privacy")}</Link>
              </span>
            </label>
            )}

            <button onClick={start} aria-describedby="faltan" className={`btn btn-primary mt-7 w-full text-base${!objective || !anonOk ? " opacity-60" : ""}`}>
              {tr(lang, "start")} →
            </button>
            <p id="faltan" role="alert" className="mt-3 text-center text-sm text-red-700">
              {intentado && (!objective || !anonOk) ? tr(lang, "faltan") : ""}
            </p>
            </div>
          </div>
        )}

        {phase === "run" && current && state && (
          <div>
            <div className="mb-6">
              <div className="grid grid-cols-3 gap-2">
                {PARTES.map((p, i) => {
                  const enCurso = PARTES.indexOf(state.parte);
                  const pct = i < enCurso ? 100 : i > enCurso ? 0 : pasoPct;
                  return (
                    <div key={p} className={`text-xs ${i === enCurso ? "text-ink" : "text-ink-soft"}`}>
                      {tr(lang, `skill_${p}`)}
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--color-line)]">
                        <div className={`h-full rounded-full transition-all ${i < enCurso ? "bg-ink" : "bg-brand"}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-2 flex items-center justify-between text-xs text-ink-soft">
                <span>{tramoDePaso(state.parte, state.paso)}</span>
                <span>{tr(lang, "qWord", { n: state.respuestas.length + 1 })}</span>
              </div>
            </div>

            <div className="card p-6 md:p-8">
              <p className="mb-4">
                <span className="chip !border-brand text-brand">{tr(lang, "nivelPregunta", { level: current.level })}</span>
              </p>
              <CVView key={current.id} q={current} onSpeak={speak} tts={tts} lang={lang} velocidad={velocidad} setVelocidad={setVelocidad} onOido={() => idAudio && setOidos((o) => (o.includes(idAudio) ? o : [...o, idAudio]))} />

              {current.accept ? (
                <input
                  type="text"
                  autoFocus
                  value={typeof chosen === "string" ? chosen : ""}
                  onChange={(e) => setChosen(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && submit()}
                  placeholder={tr(lang, "respuestaAbierta")}
                  aria-label={tr(lang, "respuestaAbierta")}
                  className="mt-6 w-full rounded-xl border border-[var(--color-line)] bg-white p-3.5 outline-none focus:border-brand"
                />
              ) : (
              <div role="radiogroup" className="mt-6 space-y-2">
                {(current.options ?? []).map((opt, i) => (
                  <button key={i} type="button" role="radio" aria-checked={chosen === i} onClick={() => setChosen(i)} className="opcion">
                    <kbd>{"ABCDEF"[i]}</kbd>
                    {opt}
                  </button>
                ))}
              </div>
              )}
            </div>

            <button onClick={submit} disabled={!respondida} className="btn btn-primary mt-6 w-full text-base disabled:opacity-40">
              {tr(lang, "next")} →
            </button>
            <p className="mt-3 text-center text-xs text-ink-soft">{tr(lang, faltaOir ? "oyePrimero" : "runHint")}</p>
          </div>
        )}

        {phase === "result" && resultado && (
          <div>
            <div className="card overflow-hidden md:grid md:grid-cols-[minmax(0,300px)_1fr]">
              <div className="relative overflow-hidden bg-brand p-7 text-white">
                <span className="eyebrow opacity-85">{tr(lang, "resultEyebrow")}</span>
                {/* Distintivo del nivel provisional (informe del 23/10, 2.1.C). */}
                <div role="img" aria-label={`${tr(lang, "globalLabel")}: ${resultado.nivel}`} className="sello mt-5">
                  <div>
                    <div className="text-[9px] uppercase leading-tight tracking-[.16em] opacity-85">Carlos V<br />Education</div>
                    <div className="font-display text-7xl leading-none">{resultado.nivel}</div>
                    <div className="text-xs opacity-85">MCER</div>
                  </div>
                </div>
                <Lion size={260} className="pointer-events-none absolute -bottom-16 -right-16 opacity-10 brightness-0 invert" />
              </div>
              <div className="min-w-0 p-6 md:p-7">
                <div className="text-sm text-ink-soft">{tr(lang, "globalLabel")}</div>
                <div aria-hidden className="mt-3">
                  <div className="grid grid-cols-6 gap-1">
                    {NIVELES.map((n, i) => (
                      <div key={n} className={`h-3 rounded-sm ${i <= NIVELES.indexOf(resultado.nivel as (typeof NIVELES)[number]) ? "bg-brand" : "bg-[var(--color-bone-2)]"}`} />
                    ))}
                  </div>
                  <div className="mt-1 grid grid-cols-6 font-display text-xl">
                    {NIVELES.map((n) => (
                      <span key={n} className={n === resultado.nivel ? "text-brand" : "text-ink-soft"}>{n}</span>
                    ))}
                  </div>
                </div>
                <p className="mt-4 text-sm text-ink-soft">{tr(lang, "resultLead")}</p>
                <div className="mt-4 grid gap-2">
                  {resultado.partes.map((x) => (
                    <div key={x.destreza} className="rounded-2xl border border-[var(--color-line)] p-4">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-sm">{tr(lang, `skill_${x.destreza}`)}</span>
                        <span className="font-display text-3xl leading-none text-brand">{x.nivel}</span>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-line)]">
                        <div className="h-full rounded-full bg-brand" style={{ width: `${Math.round(((NIVELES.indexOf((x.nivel ?? "A1") as (typeof NIVELES)[number]) + 1) / NIVELES.length) * 100)}%` }} />
                      </div>
                      <div className="mt-1 text-xs text-ink-soft">{tr(lang, "hits", { c: x.aciertos, n: x.preguntas })}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div role="note" className="mt-5 rounded-2xl border-2 border-brand bg-brand/5 p-4 text-sm font-medium text-ink">
              ⚠️ {tr(lang, "avisoLegal")}
            </div>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              {/* Fase 2: expresión escrita y oral al nivel medido (no recalcula el nivel). Menor sin datos: no hay fase 2. */}
              {!(menor && anonimoMenor) && (
              <button onClick={() => router.push("/produccion")} className="btn btn-primary flex-1 text-base">
                ✍️ {tr(lang, "ctaProduccion")}
              </button>
              )}
              <button onClick={goReco} className="btn btn-ghost flex-1 text-base">
                🎯 {tr(lang, "ctaReco")}
              </button>
              <button
                onClick={() => {
                  setPhase("perfil");
                  setState(null);
                  setResultado(null);
                  setChosen(null);
                }}
                className="btn btn-ghost flex-1"
              >
                {tr(lang, "retry")}
              </button>
            </div>
          </div>
        )}
      </div>
      <SiteFooter />
    </div>
  );
}

const VELOCIDADES = [0.85, 1, 1.1];
function Velocidad({ value, onChange, lang }: { value: number; onChange: (v: number) => void; lang: string }) {
  return (
    <div className="mt-3 flex items-center justify-center gap-2 text-sm text-ink-soft">
      <span>{tr(lang, "velocidad")}</span>
      {VELOCIDADES.map((v) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)} className={`chip cursor-pointer ${value === v ? "!border-brand text-brand" : "hover:border-ink"}`}>
          {String(v).replace(".", ",")}x
        </button>
      ))}
    </div>
  );
}

// Pregunta del test de Carlos V: instrucción, texto o audio, enunciado. La respuesta (opción o texto) va debajo.
function CVView({ q, onSpeak, tts, lang, velocidad, setVelocidad, onOido }: { q: CVItem; onSpeak: (t: string) => void; tts: ReturnType<typeof useTTS>; lang: string; velocidad: number; setVelocidad: (v: number) => void; onOido: () => void }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [falla, setFalla] = useState(false); // el fichero no carga: se lee el guion con la voz de la web
  const src = falla ? null : q.audio?.src;
  const { t } = useI18n();
  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = velocidad;
  }, [velocidad]);
  return (
    <div>
      <p className="mb-3 text-sm text-ink-soft">{q.instr}</p>
      {q.text && <blockquote className="mb-4 rounded-2xl border border-[var(--color-line)] bg-[var(--color-bone)] p-4 text-[15px] leading-relaxed">{q.text}</blockquote>}
      {q.audio && (
        <div className="mb-5 text-center">
          {src ? (
            <audio ref={audioRef} src={src} controls preload="auto" className="w-full" onPlaying={onOido} onError={() => setFalla(true)} onLoadedMetadata={(e) => (e.currentTarget.playbackRate = velocidad)} />
          ) : (
            <button onClick={() => { onOido(); alternarLectura(tts, () => onSpeak(q.audio!.guion)); }} className="btn btn-dark">
              {tts.speaking && !tts.paused ? `⏸️ ${t("test.pauseAudio")}` : tts.paused ? `▶️ ${t("test.resumeAudio")}` : `🔊 ${tr(lang, "listenBtn")}`}
            </button>
          )}
          <Velocidad value={velocidad} onChange={setVelocidad} lang={lang} />
          {!src && <SelectorVoz className="mt-3" />}
        </div>
      )}
      {q.context && <p className="mb-2 text-sm text-ink-soft">{q.context}</p>}
      <p className="text-xl font-medium">{q.prompt}</p>
    </div>
  );
}
