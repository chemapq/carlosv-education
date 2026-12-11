"use client";

// Gestor de grupos — registro de alumno (mayor de edad) o familia con la clave de inscripción del programa.
// Profesores y directivos no se registran aquí: los da de alta Carlos V. Reglas en lib/grupos/cuentas.ts.
import { useCallback, useState, type ReactNode } from "react";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/useAuth";
import { tg, type ClaveGrupo } from "@/lib/grupos/textos";
import { useDelNavegador } from "@/lib/navegador";

const campo = "w-full rounded-xl border border-[var(--color-line)] bg-white px-3 py-2.5 outline-none focus:border-brand";

export default function RegistroGrupoPage() {
  const { lang } = useI18n();
  const t = useCallback((k: ClaveGrupo, v?: Record<string, string | number>) => tg(lang, k, v), [lang]);
  const { user, loading } = useAuth();
  const conSesion = user?.role === "grupo";
  const [eleccion, setTipo] = useState<"alumno" | "familia">("alumno");
  const tipo = conSesion ? "familia" : eleccion; // con cuenta, esta página sirve para añadir otro hijo
  const [f, setF] = useState({ clave: "", nombre: user?.name ?? "", email: "", password: "", nacimiento: "", consentimiento: false });
  const [h, setH] = useState({ nombre: "", nacimiento: "", email: "", password: "" });
  const [err, setErr] = useState("");
  const [enviando, setEnviando] = useState(false);
  // Enlace de inscripción del programa (/grupos/registro?clave=ABCD-2345): la clave ya viene escrita.
  const claveEnlace = useDelNavegador(() => (new URLSearchParams(window.location.search).get("clave") ?? "").slice(0, 20), "");
  const [claveAplicada, setClaveAplicada] = useState("");
  if (claveEnlace && claveEnlace !== claveAplicada) {
    setClaveAplicada(claveEnlace);
    setF((x) => ({ ...x, clave: claveEnlace }));
  }

  if (loading) return <SiteHeader />;

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setEnviando(true);
    const r = await fetch("/api/grupos/registro", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...f, nombre: f.nombre || user?.name, tipo, hijo: tipo === "familia" ? h : undefined }),
    });
    const j = await r.json().catch(() => ({}));
    setEnviando(false);
    if (r.ok) return void (window.location.href = "/grupos");
    setErr(tg(lang, `err_${j.error}` as ClaveGrupo) || t("err_generico"));
  }

  return (
    <div>
      <SiteHeader />
      <div className="container-cve max-w-lg py-10">
        <form onSubmit={enviar} className="card grid gap-3 p-6 sm:p-8">
          <h1 className="display-lg">{t("reg_titulo")}</h1>
          <p className="text-sm text-ink-soft">{t("reg_intro")}</p>
          {conSesion && <p className="rounded-xl bg-[var(--color-bone)] p-3 text-sm">{t("reg_con_sesion", { email: user!.email })}</p>}

          <Etiqueta texto={t("reg_clave")}>
            <input required value={f.clave} onChange={(e) => setF({ ...f, clave: e.target.value })} placeholder="ABCD-2345" autoCapitalize="characters" className={campo} />
          </Etiqueta>

          {!conSesion && (
            <fieldset className="grid gap-2 text-sm">
              {(["alumno", "familia"] as const).map((x) => (
                <label key={x} className="flex items-center gap-2">
                  <input type="radio" name="tipo" checked={tipo === x} onChange={() => setTipo(x)} /> {t(x === "alumno" ? "reg_soy_alumno" : "reg_soy_familia")}
                </label>
              ))}
            </fieldset>
          )}

          {!conSesion && (
            <>
              <Etiqueta texto={t("reg_tu_nombre")}>
                <input required autoComplete="name" value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} className={campo} />
              </Etiqueta>
              <Etiqueta texto={t("reg_tu_email")}>
                <input required type="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} className={campo} />
              </Etiqueta>
              <Etiqueta texto={t("reg_contrasena")}>
                <input required type="password" minLength={10} autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} className={campo} />
              </Etiqueta>
            </>
          )}

          {tipo === "alumno" ? (
            <Etiqueta texto={t("reg_nacimiento")}>
              <input required type="date" value={f.nacimiento} onChange={(e) => setF({ ...f, nacimiento: e.target.value })} className={campo} />
            </Etiqueta>
          ) : (
            <fieldset className="mt-2 grid gap-3 rounded-xl border border-[var(--color-line)] p-4">
              <legend className="px-1 text-sm font-semibold">{t("reg_hijo")}</legend>
              <Etiqueta texto={t("reg_hijo_nombre")}>
                <input required value={h.nombre} onChange={(e) => setH({ ...h, nombre: e.target.value })} className={campo} />
              </Etiqueta>
              <Etiqueta texto={t("reg_hijo_nacimiento")}>
                <input required type="date" value={h.nacimiento} onChange={(e) => setH({ ...h, nacimiento: e.target.value })} className={campo} />
              </Etiqueta>
              <p className="text-sm text-ink-soft">{t("reg_hijo_cuenta")}</p>
              <Etiqueta texto={t("reg_hijo_email")}>
                <input type="email" value={h.email} onChange={(e) => setH({ ...h, email: e.target.value })} className={campo} />
              </Etiqueta>
              {h.email && (
                <Etiqueta texto={t("reg_hijo_contrasena")}>
                  <input required type="password" minLength={10} autoComplete="new-password" value={h.password} onChange={(e) => setH({ ...h, password: e.target.value })} className={campo} />
                </Etiqueta>
              )}
            </fieldset>
          )}

          <label className="mt-2 flex items-start gap-2 text-sm">
            <input type="checkbox" required checked={f.consentimiento} onChange={(e) => setF({ ...f, consentimiento: e.target.checked })} className="mt-0.5" />
            <span>
              <Link href="/privacidad" target="_blank" className="underline">{t("reg_consent")}</Link>
            </span>
          </label>

          {err && <p className="text-sm text-brand" role="alert">{err}</p>}
          <button type="submit" disabled={enviando} className="btn btn-primary mt-2 w-full">
            {enviando ? "…" : t(conSesion ? "reg_enviar_hijo" : "reg_enviar")}
          </button>
          {!conSesion && (
            <p className="text-center text-sm text-ink-soft">
              <Link href="/acceder" className="underline hover:text-ink">{t("reg_ya_cuenta")}</Link>
            </p>
          )}
        </form>
      </div>
    </div>
  );
}

function Etiqueta({ texto, children }: { texto: string; children: ReactNode }) {
  return (
    <label className="grid gap-1 text-sm">
      <span className="font-medium">{texto}</span>
      {children}
    </label>
  );
}
