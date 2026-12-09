"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/useAuth";
import { BCP47, useSTT, useTTS } from "@/lib/speech";
import { alternarLectura, SelectorVoz } from "@/components/test/VoiceControls";
import { recommendCourse, getCourse, type Cefr as CefrCurso } from "@/lib/courses";
import type { Cefr } from "@/lib/questions";
import { et, PASOS, PERFILES, NECESIDADES, moverNivel, duracion, SEDE_DE, type Paso, type Respuestas } from "@/lib/entrevista";

const ICONO_PERFIL: Record<(typeof PERFILES)[number], string> = { estudiante: "🎒", profesional: "💼", universitario: "🎓", senior: "🌿", erasmus: "🇪🇺" };
const ICONO_NECESIDAD: Record<(typeof NECESIDADES)[number], string> = { mejorar: "🗣️", cert_prof: "📜", nacionalidad: "🛂", pce: "🏛️" };
const WHATSAPP = "34639282140";
const VELOCIDAD = { normal: 0.88, lenta: 0.7 };
const NIVELES: Cefr[] = ["A1", "A2", "B1", "B2", "C1", "C2"];
const CIUDAD: Record<string, string> = { madrid: "Madrid", sevilla: "Sevilla", malaga: "Málaga" };

type Etapa = "intro" | "entrevista" | "resumen" | "plan";
type STT = ReturnType<typeof useSTT>;

/**
 * Orientación como una entrevista de asesoría para recomendar el curso: se presenta,
 * pregunta de una en una (en el idioma del alumno, con voz lenta y sin prisa), resume
 * para confirmar y cierra con el curso y la reserva. El guion es fijo (lib/entrevista).
 */
export function Orientacion({ embedded = false }: { embedded?: boolean }) {
  const { lang, dir, t } = useI18n();
  const { user } = useAuth();
  const [practica, setPractica] = useState(false); // la misma entrevista en español
  const il = practica ? "es" : lang; // idioma de la entrevista
  const bcp = BCP47[il as keyof typeof BCP47] ?? "es-ES";
  const [etapa, setEtapa] = useState<Etapa>("intro");
  const [r, setR] = useState<Respuestas>({});
  const [i, setI] = useState(0);
  const [texto, setTexto] = useState("");
  const [voz, setVoz] = useState(true);
  const [nivelTest, setNivelTest] = useState<Cefr | null>(null);
  const tts = useTTS();
  const stt = useSTT();
  const base = useRef("");

  // Nivel del test, si lo hizo (cuenta o navegador).
  useEffect(() => {
    const raw = (user?.result?.level as string | undefined) || (typeof window !== "undefined" ? localStorage.getItem("cve_level") : null);
    const l = NIVELES.includes(raw as Cefr) ? (raw as Cefr) : null;
    void Promise.resolve().then(() => setNivelTest(l));
  }, [user]);

  const pasos: readonly Paso[] = PASOS;
  const paso: Paso | undefined = pasos[i];

  const pregunta = useMemo(() => {
    if (etapa !== "entrevista" || !paso) return "";
    if (paso === "level") return nivelTest ? et(il, "q_level_known", { level: nivelTest }) : et(il, "q_level_unknown");
    return et(il, `q_${paso}`);
  }, [etapa, paso, il, nivelTest]);

  const leer = (txt: string, lento = false) => {
    if (!txt) return;
    stt.stop();
    tts.speak(txt, bcp, lento ? VELOCIDAD.lenta : VELOCIDAD.normal);
  };

  // Cada pregunta nueva se lee una vez (si la voz está activada); nunca se escucha mientras se habla.
  useEffect(() => {
    if (voz && pregunta) leer(pregunta);
    return () => tts.stop();
  }, [pregunta]); // eslint-disable-line react-hooks/exhaustive-deps

  // Dictado: lo que se oye se añade a lo que ya había escrito.
  useEffect(() => {
    if (stt.transcript) setTexto((base.current ? base.current + " " : "") + stt.transcript);
  }, [stt.transcript]);

  const hablar = () => {
    tts.stop();
    base.current = texto.trim();
    stt.reset();
    stt.start(bcp, true);
  };

  function guardar(cambio: Partial<Respuestas>) {
    stt.stop();
    const nr = { ...r, ...cambio };
    setR(nr);
    setTexto("");
    base.current = "";
    const idx = pasos.indexOf(paso!);
    if (idx + 1 < pasos.length) setI(idx + 1);
    else setEtapa("resumen");
  }

  function atras() {
    stt.stop();
    setTexto("");
    if (i > 0) setI(i - 1);
    else setEtapa("intro");
  }

  function reiniciar(enEspanol: boolean) {
    setPractica(enEspanol);
    setR({});
    setI(0);
    setEtapa("intro");
  }

  // Al llegar al plan se guarda el resultado (con cuenta → perfil; siempre → navegador).
  useEffect(() => {
    if (etapa !== "plan" || !r.goal) return;
    const orientacion = { ...r, at: new Date().toISOString() };
    try {
      localStorage.setItem("cve_objective", r.goal);
      localStorage.setItem("cve_orientacion", JSON.stringify(orientacion));
    } catch {}
    if (user)
      fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: { objective: r.goal, perfil: r.perfil, orientacion } }),
      }).catch(() => {});
  }, [etapa]); // eslint-disable-line react-hooks/exhaustive-deps

  const nivel: Cefr | null = r.level ?? nivelTest;
  const libre = paso === "more";

  return (
    <div dir={dir} className={embedded ? "" : "card p-6 sm:p-9"}>
      <div className="mb-5">
        <p className="eyebrow text-brand">{et(il, "title")}</p>
        <Pasos etapa={etapa} il={il} />
      </div>

      {etapa === "intro" && (
        <div>
          <Burbuja>{et(il, "intro")}</Burbuja>
          <p className="mt-3 text-sm text-ink-soft">{et(il, "lead")}</p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button className="btn btn-primary" onClick={() => setEtapa("entrevista")}>
              {et(il, "start")} →
            </button>
            {tts.supported && (
              <button className="btn btn-ghost" onClick={() => alternarLectura(tts, () => leer(et(il, "intro")))}>
                {tts.speaking && !tts.paused ? `⏸️ ${t("test.pauseAudio")}` : tts.paused ? `▶️ ${t("test.resumeAudio")}` : `🔊 ${et(il, "ctl_voice")}`}
              </button>
            )}
            {tts.supported && (
              <label className="flex items-center gap-2 text-sm text-ink-soft">
                <input type="checkbox" checked={voz} onChange={(e) => setVoz(e.target.checked)} /> {et(il, "ctl_auto")}
              </label>
            )}
            {tts.supported && <SelectorVoz />}
          </div>
        </div>
      )}

      {etapa === "entrevista" && paso && (
        <div>
          <p className="text-xs text-ink-soft">{et(il, "progress", { n: i + 1, total: pasos.length })}</p>
          <div className="mt-2">
            <Burbuja>{pregunta}</Burbuja>
          </div>
          {tts.supported && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {tts.speaking && (
                <button className="chip cursor-pointer" onClick={() => (tts.paused ? tts.resume() : tts.pause())}>
                  {tts.paused ? `▶️ ${t("test.resumeAudio")}` : `⏸️ ${t("test.pauseAudio")}`}
                </button>
              )}
              <button className="chip cursor-pointer" onClick={() => leer(pregunta)}>
                🔁 {et(il, "ctl_repeat")}
              </button>
              <button className="chip cursor-pointer" onClick={() => leer(pregunta, true)}>
                🐢 {et(il, "ctl_slower")}
              </button>
              <SelectorVoz className="ms-auto" />
            </div>
          )}

          <div className="mt-5">
            {paso === "perfil" && (
              <>
                <div className="grid gap-2 sm:grid-cols-2">
                  {PERFILES.map((id) => (
                    <Opcion key={id} activa={r.perfil === id} onClick={() => guardar({ perfil: id })}>
                      <span className="text-xl">{ICONO_PERFIL[id]}</span> {et(il, `p_${id}`)}
                    </Opcion>
                  ))}
                </div>
                <Navegacion il={il} atras={atras} />
              </>
            )}

            {paso === "goal" && (
              <>
                <div className="grid gap-2 sm:grid-cols-2">
                  {NECESIDADES.map((id) => (
                    <Opcion key={id} activa={r.goal === id} onClick={() => setR({ ...r, goal: id })}>
                      <span className="text-xl">{ICONO_NECESIDAD[id]}</span> {et(il, `g_${id}`)}
                    </Opcion>
                  ))}
                </div>
                <Libre il={il} texto={texto} setTexto={setTexto} stt={stt} hablar={hablar} placeholder={et(il, "q_goal_more")} />
                <Navegacion il={il} atras={atras} siguiente={r.goal ? () => guardar({ goalMore: texto.trim() || r.goalMore }) : undefined} />
              </>
            )}

            {libre && (
              <>
                <Libre il={il} texto={texto} setTexto={setTexto} stt={stt} hablar={hablar} placeholder={r[paso] || et(il, "placeholder")} />
                <Navegacion
                  il={il}
                  atras={atras}
                  siguiente={texto.trim() || r[paso] ? () => guardar({ [paso]: texto.trim() || r[paso] }) : undefined}
                  saltar={() => guardar({ [paso]: "" })}
                  saltarTexto={paso === "more" ? et(il, "nothing_more") : et(il, "ctl_skip")}
                />
              </>
            )}

            {paso === "when" && (
              <Opciones
                il={il}
                atras={atras}
                valor={r.when}
                opciones={[["asap", "a_when_asap"], ["3m", "a_when_3m"], ["later", "a_when_later"], ["unknown", "a_when_unknown"]]}
                elegir={(v) => guardar({ when: v as Respuestas["when"] })}
              />
            )}

            {paso === "length" && (
              <Opciones
                il={il}
                atras={atras}
                valor={r.length}
                opciones={[["2w", "a_len_2w"], ["4w", "a_len_4w"], ["3m", "a_len_3m"], ["6m", "a_len_6m"]]}
                elegir={(v) => guardar({ length: v as Respuestas["length"] })}
              />
            )}

            {paso === "level" &&
              (nivelTest ? (
                <Opciones
                  il={il}
                  atras={atras}
                  opciones={[["0", "a_lvl_yes"], ["1", "a_lvl_higher"], ["-1", "a_lvl_lower"]]}
                  elegir={(v) => guardar({ level: moverNivel(nivelTest, Number(v) as -1 | 0 | 1), levelFromTest: true })}
                />
              ) : (
                <Opciones
                  il={il}
                  atras={atras}
                  valor={r.level}
                  opciones={[["A1", "a_lvl_none"], ["A2", "a_lvl_little"], ["B1", "a_lvl_some"], ["B2", "a_lvl_lots"]]}
                  elegir={(v) => guardar({ level: v as Cefr, levelFromTest: false })}
                />
              ))}

            {paso === "place" && (
              <Opciones
                il={il}
                atras={atras}
                valor={r.place}
                opciones={[["madrid", "Madrid"], ["sevilla", "Sevilla"], ["malaga", "Málaga"], ["unknown", "a_when_unknown"]]}
                elegir={(v) => guardar({ place: v as Respuestas["place"] })}
              />
            )}
          </div>
        </div>
      )}

      {etapa === "resumen" && (
        <div>
          <Burbuja>{et(il, "summary_intro")}</Burbuja>
          <dl className="mt-4 divide-y divide-[var(--color-line)] rounded-2xl border border-[var(--color-line)] bg-white">
            <Fila k={et(il, "lbl_perfil")} v={r.perfil ? et(il, `p_${r.perfil}`) : ""} />
            <Fila k={et(il, "lbl_goal")} v={r.goal ? et(il, `g_${r.goal}`) + (r.goalMore ? ` · ${r.goalMore}` : "") : ""} />
            <Fila k={et(il, "lbl_when")} v={r.when ? et(il, `a_when_${r.when}`) : ""} />
            <Fila k={et(il, "lbl_length")} v={r.length ? et(il, `a_len_${r.length}`) : ""} />
            <Fila k={et(il, "lbl_level")} v={nivel ? `${nivel}${r.levelFromTest ? "" : ` (${et(il, "estimated")})`}` : ""} />
            <Fila k={et(il, "lbl_place")} v={CIUDAD[r.place ?? ""] ?? et(il, "a_when_unknown")} />
            {r.more ? <Fila k={et(il, "lbl_more")} v={r.more} /> : null}
          </dl>
          <p className="mt-4 font-medium">{et(il, "confirm_q")}</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button className="btn btn-primary" onClick={() => setEtapa("plan")}>
              ✓ {et(il, "yes_ok")}
            </button>
            <button
              className="btn btn-ghost"
              onClick={() => {
                setI(0);
                setEtapa("entrevista");
              }}
            >
              {et(il, "change")}
            </button>
          </div>
        </div>
      )}

      {etapa === "plan" && r.goal && (
        <Plan r={r} lang={lang} nivel={nivel} testHecho={!!nivelTest} practica={practica} practicar={() => reiniciar(true)} repetir={() => reiniciar(false)} />
      )}
    </div>
  );
}

function Plan({
  r,
  lang,
  nivel,
  testHecho,
  practica,
  practicar,
  repetir,
}: {
  r: Respuestas;
  lang: string;
  nivel: Cefr | null;
  testHecho: boolean;
  practica: boolean;
  practicar: () => void;
  repetir: () => void;
}) {
  const { t } = useI18n();
  const nivelCurso = (nivel === "C2" ? "C1" : nivel ?? "A1") as CefrCurso;
  const { sub, weeks } = duracion(r.length);
  const reco = recommendCourse({ level: nivelCurso, objective: r.goal!, sub, weeksIfShort: weeks });
  const curso = getCourse(reco.courseId);
  const qs = new URLSearchParams({ objetivo: r.goal!, sub, semanas: String(weeks), sede: SEDE_DE[r.place ?? "unknown"], ...(nivel ? { nivel } : {}) });
  // Por qué este curso: el mismo texto que /recomendacion, con nivel, curso y semanas.
  const razon = t(reco.reasonKey)
    .replace("{level}", reco.level)
    .replace("{toLevel}", reco.toLevel ?? "")
    .replace("{course}", reco.courseName)
    .replace("{weeks}", String(reco.weeks ?? ""))
    .replace("{ww}", reco.weeks ? t(reco.weeks === 1 ? "common.week" : "common.weeks") : "");

  return (
    <div>
      <h3 className="display-lg">{et(lang, "plan_title")}</h3>

      <div className="mt-5 rounded-2xl border-2 border-brand bg-white p-5">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-brand">{et(lang, "plan_course")}</p>
        <p className="mt-1 text-xl font-medium">{curso?.name ?? reco.courseName}</p>
        {nivel && (
          <p className="mt-1 text-sm text-ink-soft">
            {nivel}
            {reco.toLevel ? ` → ${reco.toLevel}` : ""}
          </p>
        )}
        {razon && <p className="mt-3 text-sm text-ink">{razon}</p>}
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href={`/recomendacion?${qs}`} className="btn btn-primary">
            {et(lang, "plan_book")} →
          </Link>
          <a href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noopener" className="btn btn-ghost">
            {et(lang, "plan_person")}
          </a>
        </div>
      </div>

      {!testHecho && (
        <div className="mt-4 rounded-2xl bg-[var(--color-bone)] p-4 text-sm">
          {et(lang, "plan_no_test")}{" "}
          <Link href="/test-adaptativo" className="font-medium text-brand underline">
            {et(lang, "plan_test")} →
          </Link>
        </div>
      )}


      <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[var(--color-line)] pt-5">
        {!practica && lang !== "es" && (
          <>
            <span className="text-sm text-ink-soft">{et(lang, "plan_practice")}</span>
            <button className="btn btn-ghost" onClick={practicar}>
              🇪🇸 {et(lang, "practice_btn")}
            </button>
          </>
        )}
        <button className="btn btn-ghost" onClick={repetir}>
          {et(lang, "plan_restart")}
        </button>
      </div>
    </div>
  );
}

function Pasos({ etapa, il }: { etapa: Etapa; il: string }) {
  const orden: [Etapa[], string][] = [
    [["intro", "entrevista"], "step_interview"],
    [["resumen"], "step_summary"],
    [["plan"], "step_plan"],
  ];
  return (
    <ol className="mt-2 flex flex-wrap gap-2 text-xs">
      {orden.map(([es, k], n) => (
        <li key={k} className={`chip ${es.includes(etapa) ? "!border-brand text-brand" : "text-ink-soft"}`}>
          {n + 1}. {et(il, k)}
        </li>
      ))}
    </ol>
  );
}

function Libre({ il, texto, setTexto, stt, hablar, placeholder }: { il: string; texto: string; setTexto: (s: string) => void; stt: STT; hablar: () => void; placeholder: string }) {
  return (
    <div className="mt-4">
      <textarea
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        rows={3}
        placeholder={placeholder}
        className="w-full resize-none rounded-2xl border border-[var(--color-line)] bg-white p-3 outline-none focus:border-brand"
      />
      {stt.supported && (
        <div className="mt-2 flex flex-wrap items-center gap-3">
          {stt.listening ? (
            <>
              <button className="btn btn-primary rec-pulse" onClick={stt.stop}>
                ⏹ {et(il, "ctl_done")}
              </button>
              <span className="text-sm text-ink-soft">{et(il, "ctl_listening")}</span>
            </>
          ) : (
            <button className="btn btn-ghost" onClick={hablar}>
              🎙️ {et(il, "ctl_speak")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function Opciones({ il, opciones, valor, elegir, atras }: { il: string; opciones: [string, string][]; valor?: string; elegir: (v: string) => void; atras: () => void }) {
  return (
    <>
      <div className="grid gap-2 sm:grid-cols-2">
        {opciones.map(([v, k]) => (
          <Opcion key={v} activa={valor === v} onClick={() => elegir(v)}>
            {k.startsWith("a_") ? et(il, k) : k}
          </Opcion>
        ))}
      </div>
      <Navegacion il={il} atras={atras} />
    </>
  );
}

function Navegacion({ il, atras, siguiente, saltar, saltarTexto }: { il: string; atras: () => void; siguiente?: () => void; saltar?: () => void; saltarTexto?: string }) {
  return (
    <div className="mt-5 flex flex-wrap items-center gap-3">
      <button className="btn btn-ghost" onClick={atras}>
        ← {et(il, "ctl_back")}
      </button>
      {saltar && (
        <button className="btn btn-ghost" onClick={saltar}>
          {saltarTexto}
        </button>
      )}
      {siguiente && (
        <button className="btn btn-primary" onClick={siguiente}>
          {et(il, "ctl_next")} →
        </button>
      )}
    </div>
  );
}

function Opcion({ activa, onClick, children }: { activa?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-3 rounded-xl border p-3.5 text-start text-sm font-medium transition ${
        activa ? "border-brand bg-brand/5 text-brand" : "border-[var(--color-line)] bg-white hover:border-ink"
      }`}
    >
      {children}
    </button>
  );
}

function Burbuja({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border border-[var(--color-line)] bg-white px-4 py-3 text-[15px] leading-relaxed text-ink">{children}</div>;
}

function Fila({ k, v }: { k: string; v: string }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-3 px-4 py-2.5 text-sm">
      <dt className="text-ink-soft">{k}</dt>
      <dd className="text-ink">{v || "—"}</dd>
    </div>
  );
}
