"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { Prospeccion } from "@/components/Prospeccion";
import { useI18n } from "@/lib/i18n";
import { SelectPais, SelectSexo } from "@/components/CamposPersona";
import { esMenor } from "@/lib/edad";
import { telefonoInternacional } from "@/lib/telefono";
import { useAuth } from "@/lib/useAuth";
import type { Depth } from "@/lib/adaptive";
import { useDelNavegador } from "@/lib/navegador";
import { grupoGuardado } from "@/lib/viaGrupo";

export default function EmpezarPage() {
  const { t, lang, dir } = useI18n();
  const { user, register } = useAuth();
  const router = useRouter();

  const [step, setStep] = useState<"prospect" | "register">("prospect");
  const [profile, setProfile] = useState<{ objective: string; depth: Depth; text: string } | null>(null);
  const [form, setForm] = useState({ name: "", lastName: "", email: "", phone: "", country: "", originCountry: "", sex: "", birthDate: "", password: "" });
  const [consent, setConsent] = useState(false);
  // Al principio, como pidió CV: ¿grupo o agencia? (B2B no recibe cursos ni pago) y, si sí, para qué.
  const [fromAgency, setFromAgency] = useState<boolean | null>(null);
  const [groupReason, setGroupReason] = useState("");
  // Entró con el enlace de un grupo: ya se sabe que viene con un grupo y no se pregunta (Carlos V, 16/12/2026).
  const conGrupo = useDelNavegador(() => !!grupoGuardado(), false);
  const [llegada, setLlegada] = useState<boolean | null>(null); // «¿Llegada prevista a España?» (informe 23/10)
  const [fechaLlegada, setFechaLlegada] = useState("");
  const req = (label: string) => `${label} (${t("form.required")})`;
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onProspectDone = (p: { objective: string; depth: Depth; text: string }) => {
    setProfile(p);
    if (typeof window !== "undefined") {
      localStorage.setItem("cve_depth", p.depth);
      localStorage.setItem("cve_objective", p.objective);
    }
    if (user) {
      fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: p }),
      }).finally(() => router.push("/test-adaptativo"));
    } else {
      setStep("register");
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!conGrupo && fromAgency === null) return setErr(t("reco.agencyQ"));
    if (!conGrupo && fromAgency && !groupReason) return setErr(t("reg.groupWhy"));
    if (llegada === null) return setErr(t("reg.arrivalQ"));
    if (llegada && !fechaLlegada) return setErr(t("reg.arrivalDate"));
    if (!consent) return setErr(t("auth.errConsent"));
    if (!telefonoInternacional(form.phone, form.country)) return setErr(t("form.phoneIntl"));
    if (esMenor(form.birthDate)) return setErr(t("form.minor14"));
    setLoading(true);
    const res = await register({ ...form, lang, consent, grupo: conGrupo ? grupoGuardado() ?? undefined : undefined, profile: { ...profile, fromAgency: conGrupo || !!fromAgency, groupReason: !conGrupo && fromAgency ? groupReason || undefined : undefined, arrivalPlanned: llegada, arrivalDate: llegada ? fechaLlegada : undefined } });
    setLoading(false);
    if (res.ok) return router.push("/test-adaptativo");
    setErr(res.error === "email_exists" ? t("auth.haveAccount") : res.error === "menor" ? t("form.minor14") : t("auth.errGeneric"));
  };

  return (
    <div dir={dir}>
      <SiteHeader />
      <div className="container-cve max-w-2xl py-10 md:py-14">
        {step === "prospect" ? (
          <>
            <Prospeccion onDone={onProspectDone} />
          </>
        ) : (
          <form onSubmit={submit} className="card p-6 sm:p-9">
            <p className="eyebrow text-brand">{t("test.identify")}</p>
            <h1 className="display-lg mt-1">{t("auth.createAccount")}</h1>
            <p className="mt-2 text-ink-soft">{t("auth.accountLead")}</p>

            <div className="mt-6 grid gap-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <input required placeholder={req(t("test.field.name"))} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-xl border border-[var(--color-line)] px-3 py-2.5 outline-none focus:border-brand" />
                <input required placeholder={req(t("test.field.lastName"))} value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} className="w-full rounded-xl border border-[var(--color-line)] px-3 py-2.5 outline-none focus:border-brand" />
              </div>
              <input required type="email" placeholder={req(t("test.field.email"))} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-xl border border-[var(--color-line)] px-3 py-2.5 outline-none focus:border-brand" />
              <input required type="tel" placeholder={req(t("test.field.phone"))} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-xl border border-[var(--color-line)] px-3 py-2.5 outline-none focus:border-brand" />
              <div className="grid gap-3 sm:grid-cols-2">
                <SelectPais label={req(t("test.field.country"))} value={form.country} onChange={(v) => setForm({ ...form, country: v })} className="w-full rounded-xl border border-[var(--color-line)] bg-white px-3 py-2.5 outline-none focus:border-brand" />
                <SelectPais label={req(t("test.field.originCountry"))} value={form.originCountry} onChange={(v) => setForm({ ...form, originCountry: v })} className="w-full rounded-xl border border-[var(--color-line)] bg-white px-3 py-2.5 outline-none focus:border-brand" />
                <SelectSexo label={req(t("test.field.sex"))} value={form.sex} onChange={(v) => setForm({ ...form, sex: v })} className="w-full rounded-xl border border-[var(--color-line)] bg-white px-3 py-2.5 outline-none focus:border-brand" />
                <label className="block text-sm">
                  <span className="mb-1 block text-ink-soft">{req(t("test.field.birthDate"))}</span>
                  <input required type="date" max={new Date().toISOString().slice(0, 10)} value={form.birthDate} onChange={(e) => setForm({ ...form, birthDate: e.target.value })} className="w-full rounded-xl border border-[var(--color-line)] px-3 py-2.5 outline-none focus:border-brand" />
                </label>
              </div>
              <input required type="password" minLength={6} placeholder={req(t("auth.password"))} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full rounded-xl border border-[var(--color-line)] px-3 py-2.5 outline-none focus:border-brand" />
            </div>

            {!conGrupo && (
            <fieldset className="mt-5">
              <legend className="text-sm font-medium">{req(t("reco.agencyQ"))}</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {([[false, t("reco.agencyNo")], [true, t("reco.agencyYes")]] as const).map(([v, label]) => (
                  <button
                    key={String(v)}
                    type="button"
                    aria-pressed={fromAgency === v}
                    onClick={() => setFromAgency(v)}
                    className={`rounded-xl border px-4 py-2 text-sm transition ${fromAgency === v ? "border-brand bg-[var(--color-brand-50)] text-brand" : "border-[var(--color-line)] hover:border-brand"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {fromAgency && (
                <select
                  required
                  value={groupReason}
                  onChange={(e) => setGroupReason(e.target.value)}
                  aria-label={t("reg.groupWhy")}
                  className="mt-3 w-full rounded-xl border border-[var(--color-line)] bg-white px-3 py-2.5 outline-none focus:border-brand"
                >
                  <option value="">{t("reg.groupWhy")}</option>
                  {(["summer", "school", "uni", "erasmus", "other"] as const).map((k) => (
                    <option key={k} value={k}>{t(`reg.why.${k}`)}</option>
                  ))}
                </select>
              )}
            </fieldset>
            )}

            <fieldset className="mt-4">
              <legend className="text-sm text-ink-soft">{req(t("reg.arrivalQ"))}</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {([[true, t("reg.yes")], [false, t("reg.no")]] as const).map(([v, label]) => (
                  <button
                    key={String(v)}
                    type="button"
                    aria-pressed={llegada === v}
                    onClick={() => setLlegada(v)}
                    className={`rounded-xl border px-4 py-2 text-sm transition ${llegada === v ? "border-brand bg-[var(--color-brand-50)] text-brand" : "border-[var(--color-line)] hover:border-brand"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {llegada && (
                <label className="mt-3 block text-sm">
                  <span className="mb-1 block text-ink-soft">{req(t("reg.arrivalDate"))}</span>
                  <input required type="date" min={new Date().toISOString().slice(0, 10)} value={fechaLlegada} onChange={(e) => setFechaLlegada(e.target.value)} className="w-full rounded-xl border border-[var(--color-line)] px-3 py-2.5 outline-none focus:border-brand" />
                </label>
              )}
            </fieldset>

            <label className="mt-4 flex items-start gap-2.5 text-sm text-ink-soft">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 accent-[var(--color-brand)]" />
              <span>
                {t("auth.consent")}{" "}
                <Link href="/privacidad" target="_blank" className="text-brand underline underline-offset-2">{t("auth.privacy")}</Link>
              </span>
            </label>

            {err && <p className="mt-3 text-sm text-brand">⚠️ {err}</p>}

            <button type="submit" disabled={loading} className="btn btn-primary mt-5 w-full">
              {loading ? "…" : `${t("auth.createAccount")} →`}
            </button>
            <p className="mt-3 text-center text-sm text-ink-soft">
              <Link href="/acceder" className="hover:text-ink underline">{t("auth.haveAccount")}</Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
