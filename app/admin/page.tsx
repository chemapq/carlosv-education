"use client";

import { useState, useEffect, useCallback } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/useAuth";
import { QrPanel, SoportePanel } from "@/components/AdminExtra";
import { EnlaceGrupos } from "@/components/grupos/EnlaceAdmin";

type AdminUser = { id: string; email: string; name?: string; role: string; createdAt: string; result?: { level?: string } };
type ServiceItem = { id: string; name: string; price: number; active: boolean };
type Config = { currency: string; certificatePrice: number; services: ServiceItem[]; params: Record<string, number | string | boolean> };

export default function AdminPage() {
  const { t, dir } = useI18n();
  const { user, loading, login, logout } = useAuth();
  const isStaff = !!user && (user.role === "admin" || user.role === "superadmin");
  const isSuper = user?.role === "superadmin";

  const [tab, setTab] = useState<"users" | "pricing" | "qr" | "soporte">("users");
  const [creds, setCreds] = useState({ email: "", password: "" });
  const [loginErr, setLoginErr] = useState<string | null>(null);

  const doLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginErr(null);
    const r = await login(creds.email, creds.password);
    if (!r.ok) setLoginErr(t("auth.errCreds"));
  };

  if (loading) return <Shell dir={dir}><div className="py-20 text-center text-ink-soft">…</div></Shell>;

  if (!isStaff) {
    return (
      <Shell dir={dir}>
        <form onSubmit={doLogin} className="card mx-auto mt-10 max-w-md p-8">
          <h1 className="display-lg">{t("admin.staffAccess")}</h1>
          <div className="mt-6 grid gap-3">
            <input required type="email" placeholder={t("test.field.email")} value={creds.email} onChange={(e) => setCreds({ ...creds, email: e.target.value })} className="rounded-xl border border-[var(--color-line)] px-3 py-2.5 outline-none focus:border-brand" />
            <input required type="password" placeholder={t("auth.password")} value={creds.password} onChange={(e) => setCreds({ ...creds, password: e.target.value })} className="rounded-xl border border-[var(--color-line)] px-3 py-2.5 outline-none focus:border-brand" />
          </div>
          {loginErr && <p className="mt-3 text-sm text-brand">⚠️ {loginErr}</p>}
          <button className="btn btn-primary mt-5 w-full">{t("auth.access")}</button>
          {user && <p className="mt-3 text-center text-xs text-ink-soft">{user.email} · {user.role}</p>}
        </form>
      </Shell>
    );
  }

  return (
    <Shell dir={dir}>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <p className="eyebrow text-brand">{t("admin.title")}</p>
          <h1 className="display-lg mt-1">{t("admin.title")}</h1>
        </div>
        <div className="text-end text-sm text-ink-soft">
          {user!.email} · <span className="text-brand">{user!.role}</span>
          <button onClick={logout} className="ms-3 underline hover:text-ink">{t("auth.logout")}</button>
        </div>
      </div>

      <div className="mb-6 inline-flex rounded-full border border-[var(--color-line)] bg-white p-1 text-sm">
        {(["users", "pricing", "qr", "soporte"] as const).map((k) => (
          <button key={k} onClick={() => setTab(k)} className={`rounded-full px-4 py-1.5 transition ${tab === k ? "bg-ink text-white" : "text-ink-soft"}`}>
            {k === "users" ? t("admin.users") : k === "pricing" ? t("admin.pricing") : k === "qr" ? "QR del aula" : "Soporte"}
          </button>
        ))}
      </div>
      <EnlaceGrupos />

      {tab === "users" ? <UsersPanel isSuper={isSuper} /> : tab === "pricing" ? <PricingPanel /> : tab === "qr" ? <QrPanel /> : <SoportePanel />}
    </Shell>
  );
}

function Shell({ children, dir }: { children: React.ReactNode; dir: "ltr" | "rtl" }) {
  return (
    <div dir={dir}>
      <SiteHeader />
      <div className="container-cve max-w-5xl py-10">{children}</div>
    </div>
  );
}

// ---------------- Usuarios ----------------
function UsersPanel({ isSuper }: { isSuper: boolean }) {
  const { t } = useI18n();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [temp, setTemp] = useState<Record<string, string>>({});
  const [newAdmin, setNewAdmin] = useState({ email: "", password: "", name: "", role: "admin" });
  const [msg, setMsg] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const filtered = users.filter((u) => {
    const s = q.trim().toLowerCase();
    return !s || u.email.toLowerCase().includes(s) || (u.name || "").toLowerCase().includes(s);
  });

  const refresh = useCallback(async () => {
    const r = await fetch("/api/admin/users").then((x) => x.json());
    setUsers(r.users ?? []);
  }, []);
  useEffect(() => {
    fetch("/api/admin/users").then((x) => x.json()).then((r) => setUsers(r.users ?? []), () => {});
  }, []);

  const resetPw = async (id: string) => {
    const r = await fetch("/api/admin/reset-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId: id }) }).then((x) => x.json());
    if (r.tempPassword) setTemp((p) => ({ ...p, [id]: r.tempPassword }));
  };
  const del = async (id: string) => {
    if (!confirm(t("admin.confirmDelete"))) return;
    await fetch("/api/admin/delete-user", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId: id }) });
    refresh();
  };
  const createAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const r = await fetch("/api/admin/create-admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(newAdmin) }).then((x) => x.json());
    if (r.user) { setNewAdmin({ email: "", password: "", name: "", role: "admin" }); refresh(); setMsg("✓ " + r.user.email); }
    else setMsg("⚠️ " + (r.error || "error"));
  };

  return (
    <div className="space-y-6">
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t("admin.searchUser")}
        className="w-full rounded-xl border border-[var(--color-line)] bg-white px-4 py-2.5 text-sm outline-none focus:border-brand"
      />
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-[var(--color-line)] text-start text-xs uppercase tracking-wider text-ink-soft">
              <th className="p-3 text-start">Email</th>
              <th className="p-3 text-start">{t("admin.role")}</th>
              <th className="p-3 text-start">{t("res.level")}</th>
              <th className="p-3 text-end">{t("admin.actions")}</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((u) => (
              <tr key={u.id} className="border-b border-[var(--color-line)] last:border-0">
                <td className="p-3">{u.email}<div className="text-xs text-ink-soft">{u.name}</div></td>
                <td className="p-3"><span className={`chip !py-0.5 !text-[10px] ${u.role !== "student" ? "!border-brand text-brand" : ""}`}>{u.role}</span></td>
                <td className="p-3">{u.result?.level || "—"}</td>
                <td className="p-3">
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {temp[u.id] && <code className="rounded bg-[var(--color-brand-50)] px-2 py-0.5 text-xs text-brand">{t("admin.tempPw")}: {temp[u.id]}</code>}
                    <button onClick={() => window.open(`/api/quote?userId=${u.id}`, "_blank")} className="rounded-full border border-[var(--color-line)] px-3 py-1 text-xs hover:border-brand">📄 {t("admin.quote")}</button>
                    <button onClick={() => resetPw(u.id)} className="rounded-full border border-[var(--color-line)] px-3 py-1 text-xs hover:border-ink">{t("admin.resetPw")}</button>
                    {isSuper && u.role !== "superadmin" && <button onClick={() => del(u.id)} className="rounded-full border border-[var(--color-line)] px-3 py-1 text-xs text-brand hover:border-brand">{t("admin.delete")}</button>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {isSuper && (
        <form onSubmit={createAdmin} className="card p-6">
          <h3 className="mb-3 font-medium">{t("admin.createAdmin")}</h3>
          <div className="flex flex-wrap gap-2">
            <input required type="email" placeholder={t("test.field.email")} value={newAdmin.email} onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })} className="flex-1 rounded-xl border border-[var(--color-line)] px-3 py-2 outline-none focus:border-brand" />
            <input placeholder={t("test.field.name")} value={newAdmin.name} onChange={(e) => setNewAdmin({ ...newAdmin, name: e.target.value })} className="rounded-xl border border-[var(--color-line)] px-3 py-2 outline-none focus:border-brand" />
            <input required type="password" placeholder={t("auth.password")} value={newAdmin.password} onChange={(e) => setNewAdmin({ ...newAdmin, password: e.target.value })} className="rounded-xl border border-[var(--color-line)] px-3 py-2 outline-none focus:border-brand" />
            <select value={newAdmin.role} onChange={(e) => setNewAdmin({ ...newAdmin, role: e.target.value })} aria-label="Rol" className="rounded-xl border border-[var(--color-line)] bg-white px-3 py-2 outline-none focus:border-brand">
              <option value="admin">admin</option>
              <option value="docente">docente (valida la expresión)</option>
            </select>
            <button className="btn btn-dark !py-2 text-sm">{t("admin.createAdmin")}</button>
          </div>
          {msg && <p className="mt-2 text-sm text-ink-soft">{msg}</p>}
        </form>
      )}
    </div>
  );
}

// ---------------- Precios y servicios ----------------
function PricingPanel() {
  const { t } = useI18n();
  const [config, setConfig] = useState<Config | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch("/api/admin/config").then((r) => r.json()).then((d) => setConfig(d.config));
  }, []);

  if (!config) return <div className="text-ink-soft">…</div>;

  const setSvc = (i: number, patch: Partial<ServiceItem>) => {
    const services = config.services.map((s, k) => (k === i ? { ...s, ...patch } : s));
    setConfig({ ...config, services });
    setSaved(false);
  };
  const addSvc = () => setConfig({ ...config, services: [...config.services, { id: "svc-" + Date.now(), name: "", price: 0, active: true }] });
  const save = async () => {
    const r = await fetch("/api/admin/config", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ config }) }).then((x) => x.json());
    if (r.config) { setConfig(r.config); setSaved(true); }
  };

  return (
    <div className="space-y-5">
      <div className="card p-6">
        <div className="mb-3 flex items-center gap-4">
          <label className="text-sm text-ink-soft">{t("pay.title")} (€)</label>
          <input type="number" step="0.01" value={config.certificatePrice} onChange={(e) => { setConfig({ ...config, certificatePrice: parseFloat(e.target.value) || 0 }); setSaved(false); }} className="w-28 rounded-xl border border-[var(--color-line)] px-3 py-2 outline-none focus:border-brand" />
        </div>
        <div className="hairline my-4" />
        <div className="space-y-2">
          {config.services.map((s, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <input value={s.name} onChange={(e) => setSvc(i, { name: e.target.value })} placeholder={t("admin.service")} className="min-w-[220px] flex-1 rounded-xl border border-[var(--color-line)] px-3 py-2 text-sm outline-none focus:border-brand" />
              <input type="number" step="0.01" value={s.price} onChange={(e) => setSvc(i, { price: parseFloat(e.target.value) || 0 })} className="w-24 rounded-xl border border-[var(--color-line)] px-3 py-2 text-sm outline-none focus:border-brand" />
              <label className="flex items-center gap-1.5 text-xs text-ink-soft">
                <input type="checkbox" checked={s.active} onChange={(e) => setSvc(i, { active: e.target.checked })} className="accent-[var(--color-brand)]" /> {t("admin.active")}
              </label>
            </div>
          ))}
        </div>
        <button onClick={addSvc} className="mt-3 text-sm text-brand underline">+ {t("admin.addService")}</button>
      </div>

      <div className="card p-6">
        <h3 className="mb-3 font-medium">{t("admin.params")}</h3>
        <div className="flex flex-wrap gap-4">
          {["ivaPct", "validezDias", "matricula"].map((k) => (
            <label key={k} className="text-sm">
              <span className="mb-1 block text-ink-soft">{k}</span>
              <input type="number" value={Number(config.params[k] ?? 0)} onChange={(e) => { setConfig({ ...config, params: { ...config.params, [k]: parseFloat(e.target.value) || 0 } }); setSaved(false); }} className="w-28 rounded-xl border border-[var(--color-line)] px-3 py-2 outline-none focus:border-brand" />
            </label>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button onClick={save} className="btn btn-primary">{t("admin.save")}</button>
        {saved && <span className="text-sm text-brand">{t("admin.saved")}</span>}
      </div>
    </div>
  );
}
