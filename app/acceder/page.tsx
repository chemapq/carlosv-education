"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/useAuth";

export default function AccederPage() {
  const { t, dir } = useI18n();
  const { login } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({ email: "", password: "" });
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setLoading(true);
    const res = await login(form.email, form.password);
    setLoading(false);
    if (!res.ok) return setErr(t("auth.errCreds"));
    // Redirige según rol: el /panel decide; admin va a /admin
    const me = await fetch("/api/auth/me").then((r) => r.json());
    const rol = me.user?.role;
    router.push(rol === "admin" || rol === "superadmin" ? "/admin" : rol === "grupo" ? "/grupos" : "/panel");
  };

  return (
    <div dir={dir}>
      <SiteHeader />
      <div className="container-cve max-w-md py-14 md:py-20">
        <form onSubmit={submit} className="card p-6 sm:p-8">
          <h1 className="display-lg">{t("auth.access")}</h1>
          <div className="mt-6 grid gap-3">
            <input required type="email" placeholder={t("test.field.email")} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-xl border border-[var(--color-line)] px-3 py-2.5 outline-none focus:border-brand" />
            <input required type="password" placeholder={t("auth.password")} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full rounded-xl border border-[var(--color-line)] px-3 py-2.5 outline-none focus:border-brand" />
          </div>
          {err && <p className="mt-3 text-sm text-brand">⚠️ {err}</p>}
          <button type="submit" disabled={loading} className="btn btn-primary mt-5 w-full">
            {loading ? "…" : t("auth.access")}
          </button>
          <p className="mt-3 text-center text-sm text-ink-soft">
            <Link href="/empezar" className="hover:text-ink underline">{t("auth.noAccount")}</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
