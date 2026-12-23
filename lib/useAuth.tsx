"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";

export type Role = "student" | "docente" | "admin" | "superadmin" | "grupo";
export type AuthUser = {
  id: string;
  email: string;
  name?: string;
  phone?: string;
  lang?: string;
  role: Role;
  consent: boolean;
  profile?: {
    objective?: string;
    depth?: string;
    sector?: string;
    text?: string;
    idVerification?: { doc?: string | null; photo?: string | null; name?: string; at?: string };
    lastName?: string;
    country?: string;
    birthDate?: string;
    fromAgency?: boolean;
    groupReason?: string;
    arrivalPlanned?: boolean | null;
    arrivalDate?: string;
    fase2At?: string; // última vez que entregó la escrita y la oral
  };
  result?: TestResultLite;
  results?: TestResultLite[];
};

export type TestResultLite = {
  level?: string;
  grammarPercent?: number;
  pronunciation?: number | null;
  type?: "adaptive" | "cert";
  proctor?: { verified?: boolean; name?: string; photo?: string | null; doc?: string | null; checks?: number; biometric?: boolean; matches?: number; mismatches?: number; similarity?: number | null };
  at?: string;
};

type RegisterPayload = {
  email: string;
  password: string;
  name?: string;
  lastName?: string;
  phone?: string;
  country?: string;
  birthDate?: string;
  lang?: string;
  consent: boolean;
  profile?: AuthUser["profile"];
  grupo?: string; // enlace del grupo con el que entró (código o ID del presupuesto), si lo hay
};

type Ctx = {
  user: AuthUser | null;
  loading: boolean;
  refresh: () => Promise<void>;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  register: (p: RegisterPayload) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
};

const AuthCtx = createContext<Ctx | null>(null);

async function post(url: string, body: unknown) {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  return { ok: r.ok, data };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const r = await fetch("/api/auth/me");
      const data = await r.json();
      setUser(data.user ?? null);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data) => setUser(data.user ?? null), () => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const { ok, data } = await post("/api/auth/login", { email, password });
    if (ok && data.user) {
      setUser(data.user);
      return { ok: true };
    }
    return { ok: false, error: data.error || "error" };
  }, []);

  const register = useCallback(async (p: RegisterPayload) => {
    const { ok, data } = await post("/api/auth/register", p);
    if (ok && data.user) {
      setUser(data.user);
      return { ok: true };
    }
    return { ok: false, error: data.error || "error" };
  }, []);

  const logout = useCallback(async () => {
    await post("/api/auth/logout", {});
    setUser(null);
  }, []);

  return <AuthCtx.Provider value={{ user, loading, refresh, login, register, logout }}>{children}</AuthCtx.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
